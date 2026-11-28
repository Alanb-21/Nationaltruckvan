import type { Job, Vehicle, VehicleType, MonthStat, TechLeave } from '@/data/types'
import { TECHNICIANS } from '@/data/seed'
import { NOW, isoDate } from './time'
import { PRODUCTIVE, WORKDAY_HOURS } from './fleetLogic'

export const SERVICE_HOURS = 2.5
/** 13-week HGV inspection, including brake test */
export const INSPECTION_HOURS = 1.5
/** CVRT prep, tacho, tail-lift and fridge checks, averaged */
export const COMPLIANCE_HOURS = 1

/** Parcel and retail types run harder into Christmas than the rest of the fleet */
const PEAK_BOOST: Partial<Record<VehicleType, number>> = { 'panel-van': 1.06, 'high-roof-van': 1.09, luton: 1.07 }

export interface WeekPlan {
  start: string
  label: string
  expectedOnHire: number
  fleetAvailable: number
  headroom: number
  techs: number
  hoursAvailable: number
  hoursNeeded: number
  servicesDue: Vehicle[]
  leave: string[]
}

function monday(d: Date) {
  const x = new Date(d)
  x.setHours(12, 0, 0, 0)
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7))
  return x
}

export function weekPlans(vehicles: Vehicle[], jobs: Job[], monthly: MonthStat[], leave: TechLeave[], weeks = 8): WeekPlan[] {
  const active = vehicles.filter((v) => v.status !== 'Defleet')
  const onHireNow = active.filter((v) => v.status === 'On hire').length
  const utilByMonth = new Map<number, number>()
  for (const m of monthly.slice(-12)) utilByMonth.set(Number(m.month.slice(5, 7)) - 1, m.utilisation)
  const nowUtil = utilByMonth.get(NOW.getMonth()) ?? 86
  const offByMonth = new Map<number, number>()
  for (const m of monthly.slice(-12)) offByMonth.set(Number(m.month.slice(5, 7)) - 1, m.offRoadDays)
  const booked = new Set(jobs.filter((j) => j.stage === 'Booked').map((j) => j.vehicleId))
  // inspections run on a fixed cycle, so they spread evenly across the weeks
  const hgv = active.filter((v) => v.due['13-week']).length
  const otherCompliancePerWeek = active.reduce((n, v) => n + Object.keys(v.due).filter((k) => k !== '13-week' && k !== 'Tax').length, 0) / 52
  const out: WeekPlan[] = []
  const first = monday(NOW)
  for (let w = 0; w < weeks; w++) {
    const start = new Date(first)
    start.setDate(start.getDate() + w * 7)
    const end = new Date(start)
    end.setDate(end.getDate() + 6)
    const s = isoDate(start)
    const e = isoDate(end)
    const month = start.getMonth()
    const factor = (utilByMonth.get(month) ?? nowUtil) / nowUtil
    const expectedOnHire = Math.round(onHireNow * factor)
    const offRoadAvg = Math.round((offByMonth.get(month) ?? 160) / 30)
    const fleetAvailable = active.length - offRoadAvg
    // technicians on leave: count working days lost this week
    let lostDays = 0
    const names = new Set<string>()
    const isBank = (day: Date) => {
      const md = `${day.getMonth() + 1}-${day.getDate()}`
      const stStephenSat = new Date(day.getFullYear(), 11, 26).getDay() === 6
      return md === '12-25' || md === '12-26' || md === '1-1' || (stStephenSat && md === '12-28')
    }
    for (const l of leave) {
      for (let d = 0; d < 5; d++) {
        const day = new Date(start)
        day.setDate(day.getDate() + d)
        const ds = isoDate(day)
        if (ds >= l.from && ds <= l.to && !isBank(day)) {
          lostDays++
          names.add(TECHNICIANS.find((t) => t.id === l.techId)?.name.split(' ')[0] ?? l.techId)
        }
      }
    }
    // Irish bank holidays on weekdays cut capacity for everyone (St Stephen's Day on a Saturday moves to Monday)
    let bank = 0
    for (let d = 0; d < 5; d++) {
      const day = new Date(start)
      day.setDate(day.getDate() + d)
      const md = `${day.getMonth() + 1}-${day.getDate()}`
      const stStephenSat = new Date(day.getFullYear(), 11, 26).getDay() === 6
      if (md === '12-25' || md === '12-26' || md === '1-1' || (stStephenSat && md === '12-28')) bank++
    }
    const techDays = TECHNICIANS.length * (5 - bank) - lostDays
    const techs = Math.round((techDays / 5) * 10) / 10
    const hoursAvailable = Math.round(techDays * WORKDAY_HOURS * PRODUCTIVE)
    const servicesDue = active.filter((v) => v.nextService.date >= s && v.nextService.date <= e && !booked.has(v.id))
    const bookedHours = jobs.filter((j) => j.stage === 'Booked' && j.bookedFor && j.bookedFor >= s && j.bookedFor <= e).reduce((n, j) => n + (j.labourHrs ?? SERVICE_HOURS), 0)
    const onBoards = w === 0 ? jobs.filter((j) => j.stage === 'In bay' || j.stage === 'QC' || j.stage === 'Awaiting parts').reduce((n, j) => n + (j.labourHrs ?? 0), 0) : 0
    const hoursNeeded = Math.round(servicesDue.length * SERVICE_HOURS + (hgv / 13) * INSPECTION_HOURS + otherCompliancePerWeek * COMPLIANCE_HOURS + bookedHours + onBoards)
    out.push({
      start: s,
      label: new Intl.DateTimeFormat('en-IE', { day: 'numeric', month: 'short' }).format(start),
      expectedOnHire,
      fleetAvailable,
      headroom: fleetAvailable - expectedOnHire,
      techs,
      hoursAvailable,
      hoursNeeded,
      servicesDue,
      leave: [...names],
    })
  }
  return out
}

export interface TypePressure {
  type: VehicleType
  week: string
  short: number
  idleElsewhere: number
  dueBack: number
}

/** Types likely to run short at the peak, and where cover could come from */
export function typePressure(vehicles: Vehicle[], monthly: MonthStat[]): TypePressure[] {
  const util = new Map<number, number>()
  for (const m of monthly.slice(-12)) util.set(Number(m.month.slice(5, 7)) - 1, m.utilisation)
  const peakMonth = 11
  const factor = (util.get(peakMonth) ?? 94) / (util.get(NOW.getMonth()) ?? 90)
  const types = [...new Set(vehicles.map((v) => v.type))]
  const out: TypePressure[] = []
  for (const t of types) {
    const vs = vehicles.filter((v) => v.type === t && v.status !== 'Defleet')
    const onHire = vs.filter((v) => v.status === 'On hire').length
    const demand = Math.round(onHire * factor * (PEAK_BOOST[t] ?? 1))
    const ready = vs.filter((v) => v.status === 'On hire' || (v.status === 'Available' && v.prep !== 'Defleet review')).length
    const short = demand - ready
    if (short > 0) {
      out.push({
        type: t,
        week: 'mid December',
        short,
        idleElsewhere: vs.filter((v) => v.status === 'Available' && v.depot === 'Cork' && !v.nextBooking).length,
        dueBack: vs.filter((v) => v.status === 'In workshop' || v.status === 'VOR').length,
      })
    }
  }
  return out.sort((a, b) => b.short - a.short)
}
