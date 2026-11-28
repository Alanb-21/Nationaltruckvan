import { useMemo } from 'react'
import { customersById, keyloopRental, useDemo, useVehicles, type ExceptionKind, type KeyloopView } from './index'
import type { Owner, Resolution, Vehicle } from '@/data/types'
import { DEPOTS } from '@/data/catalog'
import { invoiceRuns, telematics } from '@/lib/fleetLogic'
import { daysUntil, fmtDate, fmtDay, fmtDayLong } from '@/lib/time'
import { fmtNum } from '@/lib/format'

const dayCount = (n: number | undefined) => `${n ?? 0} day${n === 1 ? '' : 's'}`

export interface Evidence {
  source: 'Keyloop Rental' | 'Keyloop Workshop' | 'Keyloop Lease' | 'Telematics' | 'Yard check'
  text: string
  supports: boolean
}

export interface ExceptionRow {
  key: string
  kind: ExceptionKind
  vehicle: Vehicle
  rec: KeyloopView
  /** days the problem has been running, where known */
  days?: number
  owner: Owner
  evidence: Evidence[]
  impact?: string
  /** what a person does in Keyloop today (nightly export) */
  steps: string[]
  /** what happens on its own once the API is connected */
  automatic: string
  resolution?: Resolution
}

export const EXCEPTION_META: Record<ExceptionKind, { title: string; why: string; action: string; tone: 'bad' | 'warn' | 'neutral' }> = {
  billing: {
    title: 'On rent in Keyloop, but not with the customer',
    why: 'Back in the yard or in the workshop while the agreement keeps running. These are the invoices that get disputed months later.',
    action: 'Stop billing',
    tone: 'bad',
  },
  nojob: {
    title: 'Off road with no job card',
    why: 'Nothing in Keyloop Workshop, so nothing moves the rental agreement and nobody owns the repair.',
    action: 'Open job card',
    tone: 'bad',
  },
  closedStillMaint: {
    title: 'Job card closed, still on a maintenance agreement',
    why: 'Fixed and back in the yard, but Keyloop Rental will not offer it to the hire desk.',
    action: 'Release',
    tone: 'warn',
  },
  serviceOnRent: {
    title: 'Service overdue, out on rent',
    why: 'Past the service date in the Lease schedule while working for a customer.',
    action: 'Book service',
    tone: 'warn',
  },
  idleService: {
    title: 'Idle in the yard with a service due',
    why: 'Due within 3 weeks and doing nothing today. Service it now, not when it is booked out.',
    action: 'Book while idle',
    tone: 'neutral',
  },
}
export const EXCEPTION_ORDER: ExceptionKind[] = ['billing', 'nojob', 'closedStillMaint', 'serviceOnRent', 'idleService']

const yardChecker = (v: Vehicle) => (v.depot === 'Dublin' ? 'Ronan Healy' : 'Maeve Desmond')
const workshopOwner = (v: Vehicle): Owner => (v.depot === 'Dublin' ? 'Workshop Dublin' : 'Workshop Cork')

function describe(kind: ExceptionKind, v: Vehicle, rec: KeyloopView, days: number | undefined): Omit<ExceptionRow, 'key' | 'kind' | 'vehicle' | 'rec' | 'days' | 'resolution'> {
  const cust = rec.customerId ? customersById[rec.customerId] : undefined
  const tele = telematics(v)
  const site = DEPOTS[v.depot].site
  const ref = rec.ref ?? 'the agreement'
  if (kind === 'billing') {
    const inWorkshop = v.status === 'In workshop' || v.status === 'VOR'
    const from = rec.physicalSince ?? (rec.jobCard ? rec.jobCard.at.slice(0, 10) : v.idleSince) ?? undefined
    const runs = from ? invoiceRuns(from) : undefined
    const sinceRuns = runs?.billed.length ? `Billed through ${runs.billed.length} invoice run${runs.billed.length > 1 ? 's' : ''} (${runs.billed.map((r) => fmtDay(r)).join(', ')}). ` : ''
    const evidence: Evidence[] = [
      { source: 'Keyloop Rental', text: `${ref} still open${cust ? ` for ${cust.name}` : ''}${rec.since ? ` since ${fmtDate(rec.since.slice(0, 10))}` : ''}. ${inWorkshop ? 'No maintenance agreement.' : 'No check-in recorded.'}`, supports: true },
      inWorkshop
        ? { source: 'Keyloop Workshop', text: rec.jobCard ? `Job card ${rec.jobCard.ref} open since ${fmtDayLong(rec.jobCard.at)}.` : 'No job card.', supports: !!rec.jobCard }
        : { source: 'Keyloop Workshop', text: 'No open job card.', supports: false },
      { source: 'Telematics', text: tele.text.replace(/\d{4}-\d{2}-\d{2}/, (d) => fmtDate(d)) + '.', supports: true },
    ]
    if (!inWorkshop && from && -daysUntil(from) >= 3) evidence.push({ source: 'Yard check', text: `Seen in the ${site} yard check on ${fmtDayLong(new Date(Date.now() - 3 * 86400000).toISOString())} by ${yardChecker(v)}.`, supports: true })
    return {
      owner: 'Hire desk',
      evidence,
      impact: from ? `${sinceRuns}${dayCount(days).replace('day', 'chargeable day')} since it ${inWorkshop ? 'went into the workshop' : 'came back'}. Next invoice run ${fmtDayLong(runs!.next)} adds ${Math.max(0, daysUntil(runs!.next))} more ${Math.max(0, daysUntil(runs!.next)) === 1 ? 'day' : 'days'} unless it is fixed.` : undefined,
      steps: inWorkshop
        ? [`Keyloop Rental: open ${ref} for ${v.reg}.`, `Change it to a maintenance agreement dated ${from ? fmtDate(from) : 'today'}, the day job card ${rec.jobCard?.ref ?? ''} opened.`, `Credit ${dayCount(days)} to ${cust?.name ?? 'the customer'} on the next invoice run.`, 'Tick done here. Tomorrow’s import confirms it in Keyloop.']
        : [`Keyloop Rental: open ${ref} for ${v.reg}.`, `Check the vehicle in dated ${from ? fmtDate(from) : 'today'}, mileage ${fmtNum(v.odometer)} km from telematics.`, 'Close the agreement.', `Credit ${dayCount(days)} to ${cust?.name ?? 'the customer'} and note the reason.`, 'Tick done here. Tomorrow’s import confirms it in Keyloop.'],
      automatic: inWorkshop
        ? `The agreement moves to a maintenance agreement the moment the job card opens. Accounts gets the credit note to approve.`
        : `${ref} is closed with the telematics date and mileage. Accounts gets the credit note to approve.`,
    }
  }
  if (kind === 'nojob') {
    const dealer = v.vor && !v.vor.location.includes('workshop')
    return {
      owner: workshopOwner(v),
      evidence: [
        { source: 'Keyloop Workshop', text: 'No job card for this vehicle.', supports: true },
        { source: 'Telematics', text: tele.text.replace(/\d{4}-\d{2}-\d{2}/, (d) => fmtDate(d)) + '.', supports: true },
        { source: 'Keyloop Rental', text: rec.status === 'On rent' ? `${ref} still open${cust ? ` for ${cust.name}` : ''}, billing.` : `Rental record: ${rec.status.toLowerCase()}.`, supports: rec.status === 'On rent' },
      ],
      impact: `Off road ${dayCount(days)} with no owner in Keyloop.${rec.status === 'On rent' ? ' The customer is still being billed.' : ''}`,
      steps: [
        `Keyloop Workshop: open a job card for ${v.reg}, reason "${v.vor?.reason ?? 'off road'}".`,
        dealer ? `Mark it as sublet to ${v.vor!.location.split(', ')[1] ?? 'the dealer'} and add their estimate and ETA.` : 'Add the fault, estimate and ETA.',
        'Tick done here. The import picks up the job card, then the hire desk is asked to move the agreement.',
      ],
      automatic: 'Once the job card exists in Keyloop, the agreement moves to a maintenance agreement on its own within 15 minutes.',
    }
  }
  if (kind === 'closedStillMaint') {
    return {
      owner: 'Hire desk',
      evidence: [
        { source: 'Keyloop Workshop', text: `Job card ${rec.jobCard?.ref} closed ${rec.jobCard ? fmtDayLong(rec.jobCard.at) : ''}.`, supports: true },
        { source: 'Keyloop Rental', text: `Maintenance agreement still open${rec.since ? ` since ${fmtDate(rec.since.slice(0, 10))}` : ''}.`, supports: true },
        { source: 'Telematics', text: tele.text.replace(/\d{4}-\d{2}-\d{2}/, (d) => fmtDate(d)) + '.', supports: true },
      ],
      impact: `${dayCount(days)} ready but hidden from the hire desk.`,
      steps: [`Keyloop Rental: end the maintenance agreement for ${v.reg}.`, 'Set the vehicle to available for hire.', 'Tick done here.'],
      automatic: 'Closing the job card ends the maintenance agreement and puts the vehicle back on the hire desk’s list.',
    }
  }
  if (kind === 'serviceOnRent') {
    return {
      owner: workshopOwner(v),
      evidence: [
        { source: 'Keyloop Lease', text: `Service was due ${fmtDate(v.nextService.date)} or at ${fmtNum(v.nextService.km)} km.`, supports: true },
        { source: 'Keyloop Rental', text: `On rent${rec.ref ? `, ${rec.ref}` : ''}${cust ? ` with ${cust.name}` : ''}.`, supports: true },
        { source: 'Telematics', text: `${fmtNum(v.odometer)} km on the clock today.`, supports: true },
      ],
      impact: `${dayCount(days)} overdue while working.`,
      steps: [`Book a service slot at ${site}.`, `Hire desk arranges a swap with ${cust?.name ?? 'the customer'} for the day.`, 'Tick done here.'],
      automatic: 'A slot is proposed in the next free bay and a matching replacement is held for the day.',
    }
  }
  return {
    owner: workshopOwner(v),
    evidence: [
      { source: 'Keyloop Lease', text: `Service due ${fmtDate(v.nextService.date)}.`, supports: true },
      { source: 'Keyloop Rental', text: `Available, idle since ${v.idleSince ? fmtDate(v.idleSince) : 'recently'}, no booking.`, supports: true },
    ],
    impact: `Due in ${dayCount(days)}. Doing it now avoids taking it off hire later.`,
    steps: [`Book it into a free bay at ${site} this week.`, 'Tick done here.'],
    automatic: 'Proposed into the next free bay automatically.',
  }
}

export function useExceptions() {
  const vehicles = useVehicles()
  const keyloop = useDemo((s) => s.keyloop)
  const jobs = useDemo((s) => s.jobs)
  const resolutions = useDemo((s) => s.resolutions)
  return useMemo(() => {
    const rows: ExceptionRow[] = []
    const withJob = new Set(jobs.filter((j) => j.stage !== 'Ready').map((j) => j.vehicleId))
    const push = (kind: ExceptionKind, v: Vehicle, rec: KeyloopView, days?: number) => {
      const key = `${kind}:${v.id}`
      const resolution = resolutions[key]
      if (resolution?.status === 'verified') return
      rows.push({ key, kind, vehicle: v, rec, days, resolution, ...describe(kind, v, rec, days) })
    }
    for (const v of vehicles) {
      if (v.status === 'Defleet') continue
      const rec = keyloopRental(v, keyloop, jobs)
      const away = v.status === 'Available' || v.status === 'In workshop' || (v.status === 'VOR' && withJob.has(v.id))
      if (rec.status === 'On rent' && away) {
        const from = rec.physicalSince ?? (rec.jobCard ? rec.jobCard.at.slice(0, 10) : undefined) ?? v.idleSince
        push('billing', v, rec, from ? Math.max(1, -daysUntil(from)) : undefined)
      }
      if (v.status === 'VOR' && !withJob.has(v.id)) push('nojob', v, rec, v.vor ? -daysUntil(v.vor.since.slice(0, 10)) : undefined)
      if (rec.status === 'Maintenance agreement' && rec.jobCard?.status === 'Closed' && v.status === 'Available') push('closedStillMaint', v, rec, -daysUntil(rec.jobCard.at.slice(0, 10)))
      const svc = daysUntil(v.nextService.date)
      if (!rec.serviceBooked && !withJob.has(v.id)) {
        if (v.status === 'On hire' && svc < 0) push('serviceOnRent', v, rec, -svc)
        if (v.status === 'Available' && !v.reservedFor && svc >= 0 && svc <= 21 && rec.status === 'Available') push('idleService', v, rec, svc)
      }
    }
    rows.sort((a, b) => (b.days ?? 0) - (a.days ?? 0))
    return rows
  }, [vehicles, keyloop, jobs, resolutions])
}

export function useResolvedToday() {
  const resolutions = useDemo((s) => s.resolutions)
  return Object.entries(resolutions)
}
