import type { Job, Vehicle } from '@/data/types'
import { DEPOTS } from '@/data/catalog'
import { NOW, dayOffset, daysUntil } from './time'

/** Telematics reading for a vehicle. Deterministic from the record so the demo always tells the same story. */
export function telematics(v: Vehicle): { place: string; since?: string; km: number; inDepot: boolean; text: string } {
  const site = DEPOTS[v.depot].site
  if (v.status === 'Available' || v.status === 'Awaiting collection') {
    const since = v.idleSince ?? dayOffset(-2)
    return { place: `${site} yard`, since, km: 0, inDepot: true, text: `Parked inside the ${site} geofence since ${since}, ignition off, 0 km since` }
  }
  if (v.status === 'In workshop') return { place: `${site} workshop`, km: 0, inDepot: true, text: `Inside the ${site} geofence, in the workshop bays` }
  if (v.status === 'VOR' && v.vor) return { place: v.vor.location, since: v.vor.since.slice(0, 10), km: 0, inDepot: v.vor.location.includes('workshop'), text: `Stationary at ${v.vor.location} since ${v.vor.since.slice(0, 10)}` }
  return { place: v.site ?? 'On the road', km: 120 + (v.idx % 260), inDepot: false, text: `Moving today near ${v.site ?? 'the customer site'}` }
}

/** Last day of each month between two dates: when Keyloop raises rental invoices */
export function invoiceRuns(from: string): { billed: string[]; next: string } {
  const runs: string[] = []
  const d = new Date(from + 'T12:00:00')
  d.setDate(1)
  for (;;) {
    const end = new Date(d.getFullYear(), d.getMonth() + 1, 0, 12)
    if (end.getTime() > NOW.getTime()) {
      return { billed: runs, next: end.toISOString().slice(0, 10) }
    }
    if (end.getTime() >= new Date(from + 'T00:00:00').getTime()) runs.push(end.toISOString().slice(0, 10))
    d.setMonth(d.getMonth() + 1)
  }
}

export type OffCode = 'Awaiting parts' | 'Mechanical' | 'Accident and bodywork' | 'Tyres' | 'At dealer' | 'Breakdown' | 'Servicing'
export function offRoadCode(v: Vehicle, job?: Job): OffCode {
  if (job?.stage === 'Awaiting parts') return 'Awaiting parts'
  const r = v.vor?.reason.toLowerCase() ?? ''
  if (/accident|bodyshop|assessor/.test(r)) return 'Accident and bodywork'
  if (/tyre/.test(r)) return 'Tyres'
  if (v.vor?.location.startsWith('Dealer')) return 'At dealer'
  if (v.status === 'VOR') return 'Mechanical'
  return 'Servicing'
}

/** When the vehicle should be back: parts ETA, then the labour left, then half a day for QC. Working days, 7.5 hours each. */
export function etaBack(v: Vehicle, job?: Job): { date: string; basis: string } | undefined {
  const labour = job?.labourHrs ?? 0
  if (job?.parts) {
    const d = new Date(job.parts.eta)
    d.setDate(d.getDate() + Math.ceil(labour / 7.5))
    d.setHours(labour > 4 ? 16 : 12, 0, 0, 0)
    return { date: d.toISOString(), basis: `${job.parts.item} due, then ${labour} h labour and QC` }
  }
  if (job && (job.stage === 'In bay' || job.stage === 'QC')) {
    const d = new Date(NOW)
    d.setHours(d.getHours() + Math.max(2, labour * 1.3))
    return { date: d.toISOString(), basis: `${labour} h labour left on the job card` }
  }
  if (v.vor?.eta) return { date: v.vor.eta, basis: v.vor.location.includes('workshop') ? 'Workshop estimate' : job ? `${v.vor.location.split(',')[0]} estimate on job card ${job.id}` : `${v.vor.location.split(',')[0]} estimate, not on a job card` }
  return undefined
}

export type IdleClass = 'Ready to rent' | 'Valet' | 'PDI after service' | 'Damage repair' | 'Defleet review' | 'Booked'
export function idleClass(v: Vehicle): IdleClass {
  if (v.nextBooking && daysUntil(v.nextBooking.from) <= 7) return 'Booked'
  return v.prep ?? 'Ready to rent'
}

export const WORKDAY_HOURS = 7.5
/** productive share of a technician's day after admin, road tests and parts runs */
export const PRODUCTIVE = 0.85
