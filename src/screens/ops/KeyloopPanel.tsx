import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Check, Database } from 'lucide-react'
import { Button, Pill, toast, type Tone } from '@/components/ui'
import { customersById, keyloopRental, useDemo } from '@/store'
import type { Vehicle } from '@/data/types'
import { cn } from '@/lib/format'
import { fmtDayLong, fmtTime, fmtWhen } from '@/lib/time'

const statusTone: Record<string, Tone> = { 'On rent': 'ok', 'Maintenance agreement': 'warn', Available: 'neutral', 'Off fleet': 'neutral' }

/** The vehicle as Keyloop records it, side by side with what is physically happening. */
export function KeyloopPanel({ vehicle: v }: { vehicle: Vehicle }) {
  const keyloop = useDemo((s) => s.keyloop)
  const jobs = useDemo((s) => s.jobs)
  const syncLog = useDemo((s) => s.syncLog)
  const rec = keyloopRental(v, keyloop, jobs)
  const cust = rec.customerId ? customersById[rec.customerId] : undefined
  const away = v.status === 'Available' || v.status === 'In workshop' || v.status === 'VOR'
  const mismatch = rec.status === 'On rent' && away
  const needsJob = v.status === 'VOR' && !rec.jobCard
  const events = syncLog.filter((e) => e.vehicleId === v.id).slice(0, 4)

  const openJob = () => {
    const jobId = useDemo.getState().openJobCard(v.id)
    toast(`Job card ${jobId} opened. Rental record updated.`)
  }
  const stopBilling = () => toast(useDemo.getState().fixException('billing', v.id))

  return (
    <section className={cn('card rounded-xl p-5', mismatch && 'ring-1 ring-inset ring-bad/40')} data-tour="keyloop-panel">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Database className="h-4 w-4 text-muted" /> In Keyloop
        </h2>
        {mismatch ? <Pill tone="bad">Does not match the yard</Pill> : <Pill tone="ok">Matches</Pill>}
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
        <dd className={cn('text-right', needsJob && 'text-bad')}>{rec.jobCard ? `Job card ${rec.jobCard.ref}, ${rec.jobCard.status.toLowerCase()}` : 'No job card'}</dd>
        <dt className="text-muted">Physically</dt>
        <dd className="text-right">{v.status === 'Available' ? `In the yard${v.idleSince ? ` since ${fmtDayLong(v.idleSince)}` : ''}` : v.status === 'VOR' ? `Off road, ${v.vor?.location}` : v.status === 'On hire' ? 'With the customer' : v.status}</dd>
      </dl>
      {needsJob && (
        <Button variant="primary" className="mt-4 w-full" onClick={openJob} data-tour="open-job-card">
          Open job card <ArrowRight className="h-4 w-4" />
        </Button>
      )}
      {!needsJob && mismatch && (
        <Button variant="primary" className="mt-4 w-full" onClick={stopBilling}>
          Stop billing <ArrowRight className="h-4 w-4" />
        </Button>
      )}
      <AnimatePresence initial={false}>
        {events.length > 0 && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="mt-4 overflow-hidden border-t border-white/[0.06] pt-3" data-tour="keyloop-events">
            {events.map((e) => (
              <motion.div key={e.id} layout initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} className="flex gap-2.5 py-1.5 text-sm">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-ok" />
                <div className="min-w-0">
                  <span className="text-ink/90">{e.text}</span>
                  <span className="ml-1.5 text-xs text-faint">
                    {e.module}, {fmtWhen(e.at).length === 5 ? fmtTime(e.at) : fmtWhen(e.at)}
                  </span>
                </div>
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}
