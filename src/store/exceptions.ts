import { useMemo } from 'react'
import { keyloopRental, useDemo, useVehicles, type ExceptionKind, type KeyloopView } from './index'
import type { Vehicle } from '@/data/types'
import { daysUntil } from '@/lib/time'

export interface ExceptionRow {
  kind: ExceptionKind
  vehicle: Vehicle
  rec: KeyloopView
  /** days the problem has been running, where known */
  days?: number
}

export const EXCEPTION_META: Record<ExceptionKind, { title: string; why: string; action: string; tone: 'bad' | 'warn' | 'neutral' }> = {
  billing: {
    title: 'On rent in Keyloop, but not with the customer',
    why: 'Back in the yard or in the workshop while the agreement is still running. These are the invoices that get disputed months later.',
    action: 'Stop billing',
    tone: 'bad',
  },
  nojob: {
    title: 'Off road with no job card',
    why: 'Keyloop Workshop has no record, so nothing moves the rental record and nobody chases it.',
    action: 'Open job card',
    tone: 'bad',
  },
  serviceOnRent: {
    title: 'Service overdue, out on rent',
    why: 'Past the service date while working for a customer.',
    action: 'Book service',
    tone: 'warn',
  },
  idleService: {
    title: 'Idle in the yard with a service due',
    why: 'Due within 3 weeks and doing nothing today. Service it now, not when it is booked out.',
    action: 'Book while idle',
    tone: 'neutral',
  },
  closedStillMaint: {
    title: 'Job card closed, still on a maintenance agreement',
    why: 'Fixed and ready, but Keyloop Rental will not offer it to the hire desk.',
    action: 'Release',
    tone: 'warn',
  },
}
export const EXCEPTION_ORDER: ExceptionKind[] = ['billing', 'nojob', 'closedStillMaint', 'serviceOnRent', 'idleService']

export function useExceptions() {
  const vehicles = useVehicles()
  const keyloop = useDemo((s) => s.keyloop)
  const jobs = useDemo((s) => s.jobs)
  return useMemo(() => {
    const rows: ExceptionRow[] = []
    const withJob = new Set(jobs.filter((j) => j.stage !== 'Ready').map((j) => j.vehicleId))
    for (const v of vehicles) {
      if (v.status === 'Defleet') continue
      const rec = keyloopRental(v, keyloop, jobs)
      const away = v.status === 'Available' || v.status === 'In workshop' || v.status === 'VOR'
      if (rec.status === 'On rent' && away) rows.push({ kind: 'billing', vehicle: v, rec, days: rec.physicalSince ? -daysUntil(rec.physicalSince) : v.vor ? -daysUntil(v.vor.since.slice(0, 10)) : undefined })
      if (v.status === 'VOR' && !withJob.has(v.id)) rows.push({ kind: 'nojob', vehicle: v, rec, days: v.vor ? -daysUntil(v.vor.since.slice(0, 10)) : undefined })
      if (rec.status === 'Maintenance agreement' && rec.jobCard?.status === 'Closed' && v.status === 'Available') rows.push({ kind: 'closedStillMaint', vehicle: v, rec, days: -daysUntil(rec.jobCard.at.slice(0, 10)) })
      const svc = daysUntil(v.nextService.date)
      if (!rec.serviceBooked && !withJob.has(v.id)) {
        if (v.status === 'On hire' && svc < 0) rows.push({ kind: 'serviceOnRent', vehicle: v, rec, days: -svc })
        if (v.status === 'Available' && !v.reservedFor && svc >= 0 && svc <= 21 && rec.status === 'Available') rows.push({ kind: 'idleService', vehicle: v, rec, days: svc })
      }
    }
    rows.sort((a, b) => (b.days ?? 0) - (a.days ?? 0))
    return rows
  }, [vehicles, keyloop, jobs])
}
