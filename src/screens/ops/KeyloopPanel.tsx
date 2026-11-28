import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, Clock3, Database, Zap } from 'lucide-react'
import { Button, Pill, toast, type Tone } from '@/components/ui'
import { customersById, keyloopRental, useDemo } from '@/store'
import { serviceHistory } from '@/data/seed'
import type { Vehicle } from '@/data/types'
import { cn } from '@/lib/format'
import { etaBack, invoiceRuns, telematics } from '@/lib/fleetLogic'
import { NOW, fmtDate, fmtDayLong, fmtTime } from '@/lib/time'

const statusTone: Record<string, Tone> = { 'On rent': 'ok', 'Maintenance agreement': 'warn', Available: 'neutral', 'Off fleet': 'neutral' }

/** The vehicle as Keyloop records it, next to what the evidence says. */
export function KeyloopPanel({ vehicle: v }: { vehicle: Vehicle }) {
  const keyloop = useDemo((s) => s.keyloop)
  const jobs = useDemo((s) => s.jobs)
  const connection = useDemo((s) => s.connection)
  const pending = useDemo((s) => s.pending)
  const navigate = useNavigate()
  const rec = keyloopRental(v, keyloop, jobs)
  const cust = rec.customerId ? customersById[rec.customerId] : undefined
  const away = v.status === 'Available' || v.status === 'In workshop' || v.status === 'VOR'
  const mismatch = rec.status === 'On rent' && away
  const pend = pending.find((p) => p.vehicleId === v.id)
  const needsJob = v.status === 'VOR' && !jobs.some((j) => j.vehicleId === v.id && j.stage !== 'Ready') && !pend
  const tele = telematics(v)

  const openJob = () => {
    useDemo.getState().simulateKeyloopJobCard(v.id)
    toast(connection === 'api' ? 'Job card seen in Keyloop. Agreement moved to maintenance.' : 'Job card opened in Keyloop Workshop. The next import picks it up.')
  }

  return (
    <section className={cn('card rounded-xl p-5', mismatch && 'ring-1 ring-inset ring-bad/40')} data-tour="keyloop-panel">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Database className="h-4 w-4 text-muted" /> In Keyloop
        </h2>
        {mismatch ? <Pill tone="bad">Does not match</Pill> : <Pill tone="ok">Matches</Pill>}
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
        <dt className="text-muted">Rental</dt>
        <dd className="text-right">
          <motion.span key={rec.status} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="inline-block">
            <Pill tone={mismatch ? 'bad' : statusTone[rec.status]}>{rec.status}</Pill>
          </motion.span>
        </dd>
        {rec.ref && (
          <>
            <dt className="text-muted">Agreement</dt>
            <dd className="num text-right">
              {rec.ref}
              {cust ? `, ${cust.name}` : ''}
            </dd>
          </>
        )}
        <dt className="text-muted">Workshop</dt>
        <dd className={cn('text-right', needsJob && 'text-bad')}>{rec.jobCard ? `Job card ${rec.jobCard.ref}, ${rec.jobCard.status.toLowerCase()}` : pend ? `Job card ${pend.ref}, not imported yet` : 'No job card'}</dd>
        <dt className="text-muted">Telematics</dt>
        <dd className="text-right">{tele.place}</dd>
      </dl>
      {needsJob && (
        <div className="mt-4">
          <Button variant="secondary" className="w-full border-dashed" onClick={openJob} data-tour="open-job-card">
            Workshop opens the job card in Keyloop <ArrowRight className="h-4 w-4" />
          </Button>
          <p className="mt-1.5 text-center text-2xs text-faint">Demo control: this happens in Keyloop Workshop, not here</p>
        </div>
      )}
      {pend && (
        <div className="mt-4 flex gap-2 rounded-lg bg-accent/[0.08] p-3 text-sm ring-1 ring-inset ring-accent/20" data-tour="pending-note">
          <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
          <span>
            Opened in Keyloop at {fmtTime(pend.at)}. On the nightly export the layer sees it at the next import. Keyloop still has {rec.ref ?? 'the agreement'} on rent, so the hire desk gets a task to move it.
          </span>
        </div>
      )}
      {mismatch && !needsJob && !pend && (
        <button onClick={() => navigate(`/reconcile?case=billing:${v.id}`)} className="mt-4 flex w-full items-center justify-between rounded-lg bg-bad/[0.08] px-3 py-2.5 text-left text-sm ring-1 ring-inset ring-bad/20">
          <span>{connection === 'api' ? 'Approve the fix to write it back' : 'On the hire desk list to fix in Keyloop'}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      )}
      {connection === 'api' && !mismatch && rec.status === 'Maintenance agreement' && (
        <div className="mt-4 flex gap-2 text-sm text-ok">
          <Zap className="mt-0.5 h-4 w-4 shrink-0" /> Kept in step with Keyloop Workshop automatically.
        </div>
      )}
    </section>
  )
}

type Ev = { at: string; module: string; text: string; tone?: 'bad' | 'ok' | 'accent'; future?: boolean }

/** Everything Keyloop and the layer know about the vehicle, in one line of time. */
export function VehicleTimeline({ vehicle: v }: { vehicle: Vehicle }) {
  const keyloop = useDemo((s) => s.keyloop)
  const jobs = useDemo((s) => s.jobs)
  const syncLog = useDemo((s) => s.syncLog)
  const pending = useDemo((s) => s.pending)
  const swaps = useDemo((s) => s.swaps)
  const events = useMemo(() => {
    const rec = keyloopRental(v, keyloop, jobs)
    const cust = rec.customerId ? customersById[rec.customerId] : undefined
    const out: Ev[] = []
    const vJobs = jobs.filter((j) => j.vehicleId === v.id)
    if (rec.ref && (rec.since || v.contract?.start)) out.push({ at: (rec.since ?? v.contract!.start).slice(0, 10), module: 'Rental', text: `${rec.ref} ${rec.status === 'Maintenance agreement' ? 'maintenance agreement started' : 'agreement opened'}${cust ? ` for ${cust.name}` : ''}` })
    const back = rec.physicalSince ?? (v.status === 'Available' ? v.idleSince : undefined)
    if (back) out.push({ at: back, module: 'Telematics', text: `Entered the ${v.depot === 'Dublin' ? 'Ballycoolin' : 'Douglas'} geofence. No movement since.`, tone: rec.status === 'On rent' ? 'bad' : undefined })
    if (back && rec.status === 'On rent') {
      const runs = invoiceRuns(back)
      for (const r of runs.billed) out.push({ at: r, module: 'Rental', text: `Invoice run billed ${cust?.name ?? 'the customer'} for a vehicle in the yard`, tone: 'bad' })
      out.push({ at: runs.next, module: 'Rental', text: 'Next invoice run', future: true, tone: 'bad' })
    }
    if (v.vor) out.push({ at: v.vor.since, module: 'Telematics', text: `Stopped at ${v.vor.location}. Reported off road: ${v.vor.reason.toLowerCase()}`, tone: 'bad' })
    for (const j of vJobs) {
      out.push({ at: j.createdAt, module: 'Workshop', text: `Job card ${j.id} opened: ${j.title}` })
      if (j.parts) {
        out.push({ at: j.parts.ordered, module: 'Parts', text: `${j.parts.po}: ${j.parts.item} ordered from ${j.parts.supplier}, first ETA ${fmtDayLong(j.parts.firstEta)}` })
        if (j.parts.slips) out.push({ at: new Date(NOW.getTime() - 9 * 3600000).toISOString(), module: 'Parts', text: `ETA moved ${j.parts.slips === 1 ? 'once' : `${j.parts.slips} times`}, now ${fmtDayLong(j.parts.eta)} (${j.parts.status.toLowerCase()})`, tone: 'accent' })
      }
      if (j.stage !== 'Booked') out.push({ at: j.stageSince, module: 'Workshop', text: `${j.id} moved to ${j.stage.toLowerCase()}` })
      const eta = etaBack(v, j)
      if (eta && j.stage !== 'Ready') out.push({ at: eta.date, module: 'Layer', text: `Expected back: ${eta.basis}`, future: true, tone: 'ok' })
    }
    for (const p of pending.filter((x) => x.vehicleId === v.id)) out.push({ at: p.at, module: 'Workshop', text: `Job card ${p.ref} opened in Keyloop. Picked up at the next import.`, tone: 'accent' })
    for (const s of swaps.filter((x) => x.forVehicleId === v.id)) out.push({ at: s.createdAt, module: 'Rental', text: `Replacement agreement opened to cover it` })
    for (const e of syncLog.filter((x) => x.vehicleId === v.id)) out.push({ at: e.at, module: 'Layer', text: e.text, tone: 'ok' })
    for (const h of serviceHistory(v).slice(0, 2)) out.push({ at: h.date, module: 'Workshop', text: `${h.title} at ${h.km.toLocaleString('en-IE')} km, ${h.tech}` })
    return out.sort((a, b) => b.at.localeCompare(a.at))
  }, [v, keyloop, jobs, syncLog, pending, swaps])

  return (
    <section className="card rounded-xl p-5" data-tour="vehicle-timeline">
      <div className="mb-4">
        <h2 className="text-lg font-semibold">Timeline across Keyloop</h2>
        <p className="text-sm text-muted">Rental, Workshop, Parts and telematics in one line, newest first</p>
      </div>
      <ol className="relative ml-1">
        {events.map((e, i) => (
          <li key={i} className="relative pb-4 pl-6 last:pb-0">
            {i < events.length - 1 && <span className="absolute left-[5px] top-4 h-full w-px bg-white/[0.08]" />}
            <span className={cn('absolute left-0 top-1.5 h-[11px] w-[11px] rounded-full ring-2 ring-surface', e.future ? 'border border-dashed border-white/40 bg-transparent' : e.tone === 'bad' ? 'bg-bad' : e.tone === 'ok' ? 'bg-ok' : e.tone === 'accent' ? 'bg-accent' : 'bg-faint')} />
            <div className="flex flex-wrap items-baseline gap-x-2 text-sm">
              <span className="num w-24 shrink-0 text-xs text-faint">{e.future ? 'Next: ' : ''}{e.at.length > 10 && e.at.slice(0, 10) === NOW.toISOString().slice(0, 10) ? fmtTime(e.at) : fmtDate(e.at.slice(0, 10))}</span>
              <span className="rounded bg-white/[0.07] px-1.5 py-0.5 text-2xs font-medium text-muted">{e.module}</span>
              <span className={cn('min-w-0 flex-1', e.future && 'text-muted')}>{e.text}</span>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
