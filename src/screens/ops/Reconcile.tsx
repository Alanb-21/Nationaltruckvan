import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Check, FileSpreadsheet } from 'lucide-react'
import { Button, CountUp, PageHeader, Pill, toast, toneText } from '@/components/ui'
import { VehicleThumb } from '@/components/vehicles/VehicleArt'
import { customersById, nowIso, useDemo } from '@/store'
import { EXCEPTION_META, EXCEPTION_ORDER, useExceptions, type ExceptionRow } from '@/store/exceptions'
import { DEPOTS, TYPE_LABEL } from '@/data/catalog'
import { cn } from '@/lib/format'
import { fmtDate, fmtDayLong, fmtTime } from '@/lib/time'

function physical(r: ExceptionRow) {
  const v = r.vehicle
  if (v.status === 'Available') return `In the ${DEPOTS[v.depot].site} yard${r.rec.physicalSince || v.idleSince ? ` since ${fmtDate((r.rec.physicalSince ?? v.idleSince)!)}` : ''}`
  if (v.status === 'In workshop') return `In the ${v.depot} workshop${r.rec.jobCard ? `, job card ${r.rec.jobCard.ref}` : ''}`
  if (v.status === 'VOR') return `Off road: ${v.vor?.reason.toLowerCase() ?? 'reason not given'}, ${v.vor?.location ?? ''}`
  if (r.kind === 'serviceOnRent') return `Service was due ${fmtDate(v.nextService.date)}`
  return v.status
}
function keyloopSays(r: ExceptionRow) {
  const c = r.rec.customerId ? customersById[r.rec.customerId] : undefined
  if (r.kind === 'closedStillMaint') return `Maintenance agreement. Job card ${r.rec.jobCard?.ref} closed ${fmtDayLong(r.rec.jobCard!.at)}`
  if (r.kind === 'idleService') return `Available. Service due ${fmtDayLong(r.vehicle.nextService.date)}`
  if (r.kind === 'serviceOnRent') return `On rent${r.rec.ref ? `, ${r.rec.ref}` : ''}${c ? `, ${c.name}` : ''}`
  if (r.kind === 'nojob') return 'No job card in Workshop'
  return `${r.rec.status}${r.rec.ref ? `, ${r.rec.ref}` : ''}${c ? `, ${c.name}` : ''}`
}

/** An off-road vehicle with no job card is fixed by opening one: that moves the rental record too. */
const actionKind = (r: ExceptionRow) => (r.kind === 'billing' && r.vehicle.status === 'VOR' && !r.rec.jobCard ? 'nojob' : r.kind)

export default function Reconcile() {
  const rows = useExceptions()
  const navigate = useNavigate()
  const [fixed, setFixed] = useState<{ key: string; label: string }[]>([])

  const fix = (r: ExceptionRow) => {
    const label = useDemo.getState().fixException(actionKind(r), r.vehicle.id)
    setFixed((f) => [{ key: `${r.kind}:${r.vehicle.id}`, label: `${r.vehicle.reg}: ${label}` }, ...f])
    toast(`${r.vehicle.reg}: ${label}`)
  }

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 md:px-8 md:py-8">
      <PageHeader title="Reconcile" sub={`The checks your team runs in Google Sheets, run against Keyloop every 15 minutes. Last run ${fmtTime(new Date(new Date(nowIso()).getTime() - 4 * 60000).toISOString())}.`} />

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-5" data-tour="rec-counts">
        {EXCEPTION_ORDER.map((k) => {
          const n = rows.filter((r) => r.kind === k).length
          return (
            <a key={k} href={`#rec-${k}`} onClick={(e) => (e.preventDefault(), document.getElementById(`rec-${k}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))} className="card rounded-xl p-4">
              <div className={cn('text-2xl font-semibold', n ? toneText[EXCEPTION_META[k].tone] : 'text-ok')}>
                <CountUp value={n} />
              </div>
              <div className="mt-1 text-sm leading-5 text-muted">{EXCEPTION_META[k].title}</div>
            </a>
          )
        })}
      </div>

      <div className="mb-6 flex items-start gap-3 rounded-xl bg-white/[0.035] p-4 text-sm text-muted ring-1 ring-inset ring-white/[0.06]">
        <FileSpreadsheet className="mt-0.5 h-5 w-5 shrink-0 text-faint" />
        <div>
          Replaces exporting the Rental agreement list, the Workshop job card list and the Lease service schedule into a sheet and matching them with formulas. Every fix below writes the change back to Keyloop
          and appears in the Keyloop activity log.
        </div>
      </div>

      <div className="space-y-7">
        {EXCEPTION_ORDER.map((k) => {
          const list = rows.filter((r) => r.kind === k)
          const meta = EXCEPTION_META[k]
          return (
            <section key={k} id={`rec-${k}`} className="scroll-mt-4" data-tour={`rec-${k}`}>
              <div className="mb-2 px-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-semibold">{meta.title}</h2>
                  <span className="num text-sm text-muted">{list.length}</span>
                </div>
                <p className="text-sm text-muted">{meta.why}</p>
              </div>
              <div className="card overflow-hidden rounded-xl">
                {list.length === 0 && (
                  <div className="flex items-center gap-2 px-5 py-4 text-sm text-ok">
                    <Check className="h-4 w-4" /> Nothing to fix. Keyloop and the yard agree.
                  </div>
                )}
                <AnimatePresence initial={false}>
                  {list.slice(0, k === 'idleService' ? 8 : 20).map((r, i) => (
                    <motion.div key={r.vehicle.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, height: 0, x: 30, transition: { duration: 0.3 } }} className={cn('overflow-hidden', i > 0 && 'border-t border-white/[0.05]')}>
                      <div className="grid grid-cols-1 items-center gap-3 px-4 py-3.5 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1.3fr)_minmax(0,1.3fr)_auto] md:px-5" data-tour={i === 0 ? `rec-${k}-first` : undefined}>
                        <button onClick={() => navigate(`/fleet/${r.vehicle.id}`)} className="flex min-w-0 items-center gap-3 text-left">
                          <VehicleThumb type={r.vehicle.type} className="h-10 w-12" />
                          <div className="min-w-0">
                            <div className="font-semibold">{r.vehicle.reg}</div>
                            <div className="truncate text-xs text-muted">{TYPE_LABEL[r.vehicle.type]}</div>
                          </div>
                        </button>
                        <div className="min-w-0 text-sm">
                          <div className="label mb-0.5">Keyloop says</div>
                          <div className="truncate">{keyloopSays(r)}</div>
                        </div>
                        <div className="min-w-0 text-sm">
                          <div className="label mb-0.5">Actually</div>
                          <div className="truncate">{physical(r)}</div>
                        </div>
                        <div className="flex items-center gap-2 md:justify-end">
                          {r.days !== undefined && r.days > 0 && <Pill tone={r.days >= 30 ? 'bad' : r.days >= 7 ? 'warn' : 'neutral'}>{k === 'idleService' ? `Due in ${r.days}d` : `${r.days}d`}</Pill>}
                          <Button size="sm" variant={meta.tone === 'bad' ? 'primary' : 'secondary'} onClick={() => fix(r)} data-tour={i === 0 ? `rec-${k}-fix` : undefined}>
                            {actionKind(r) === 'nojob' ? EXCEPTION_META.nojob.action : meta.action} <ArrowRight className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
                {k === 'idleService' && list.length > 8 && <div className="border-t border-white/[0.05] px-5 py-3 text-sm text-muted">and {list.length - 8} more</div>}
              </div>
            </section>
          )
        })}
      </div>

      {fixed.length > 0 && (
        <div className="mt-8">
          <h2 className="mb-2 text-lg font-semibold">Fixed this session</h2>
          <div className="card rounded-xl p-2">
            {fixed.map((f) => (
              <div key={f.key} className="flex items-center gap-2 px-3 py-2 text-sm">
                <Check className="h-4 w-4 text-ok" />
                {f.label}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
