import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Check, CircleDot, Clock3, FileSpreadsheet, History, X, Zap } from 'lucide-react'
import { Avatar, Button, CountUp, PageHeader, Pill, Segmented, Sheet, toast, toneText } from '@/components/ui'
import { VehicleThumb } from '@/components/vehicles/VehicleArt'
import { customersById, getVehicle, nowIso, useDemo } from '@/store'
import { EXCEPTION_META, EXCEPTION_ORDER, useExceptions, type ExceptionRow } from '@/store/exceptions'
import { TYPE_LABEL } from '@/data/catalog'
import type { Owner } from '@/data/types'
import { cn } from '@/lib/format'
import { fmtTime } from '@/lib/time'

export const OWNER_PERSON: Record<Owner, string> = {
  'Hire desk': 'Aoife Kinsella',
  'Workshop Dublin': 'Declan Furlong',
  'Workshop Cork': 'Siobhán Twomey',
  Fleet: 'Martin Brannock',
}
const OWNERS: Owner[] = ['Hire desk', 'Workshop Dublin', 'Workshop Cork']

function keyloopSays(r: ExceptionRow) {
  const c = r.rec.customerId ? customersById[r.rec.customerId] : undefined
  if (r.kind === 'closedStillMaint') return `Maintenance agreement, job card ${r.rec.jobCard?.ref} closed`
  if (r.kind === 'idleService') return 'Available, service due'
  if (r.kind === 'nojob') return `No job card${r.rec.status === 'On rent' ? `, still on rent${c ? ` to ${c.name}` : ''}` : ''}`
  return `${r.rec.status}${r.rec.ref ? `, ${r.rec.ref}` : ''}${c ? `, ${c.name}` : ''}`
}
function actually(r: ExceptionRow) {
  const e = r.evidence.find((x) => x.source === 'Telematics' || x.source === 'Keyloop Lease')
  return e?.text ?? ''
}

function StatusChip({ r }: { r: ExceptionRow }) {
  if (r.resolution?.status === 'done') return <Pill tone="accent"><Clock3 className="h-3 w-3" /> Done, awaiting import</Pill>
  return <Pill tone={EXCEPTION_META[r.kind].tone === 'bad' ? 'bad' : 'neutral'}>To do</Pill>
}

function CaseSheet({ row, onClose }: { row: ExceptionRow | undefined; onClose: () => void }) {
  const connection = useDemo((s) => s.connection)
  const lastImport = useDemo((s) => s.lastImport)
  const navigate = useNavigate()
  if (!row) return <Sheet open={false} onOpenChange={() => {}} title="" side="right">{null}</Sheet>
  const meta = EXCEPTION_META[row.kind]
  const person = OWNER_PERSON[row.owner]
  const done = row.resolution?.status === 'done'
  const act = () => {
    const r = useDemo.getState().resolveCase(row.kind, row.vehicle.id, person)
    if (r === 'verified') {
      toast(`${row.vehicle.reg}: written back to Keyloop`)
      onClose()
    } else toast(`${row.vehicle.reg}: marked done. The next import confirms it.`)
  }
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} side="right" title={row.vehicle.reg} description={meta.title}>
      <div className="space-y-5" data-tour="case">
        <div className="flex items-center gap-3 rounded-xl bg-white/[0.04] p-3">
          <VehicleThumb type={row.vehicle.type} />
          <div className="min-w-0 flex-1 text-sm">
            <div className="font-medium">{TYPE_LABEL[row.vehicle.type]}, {row.vehicle.make} {row.vehicle.model}</div>
            <button onClick={() => navigate(`/fleet/${row.vehicle.id}`)} className="text-accent">
              Full timeline across Keyloop
            </button>
          </div>
          <StatusChip r={row} />
        </div>

        <section>
          <div className="label mb-2">Keyloop says</div>
          <div className="rounded-lg bg-bad/[0.07] px-3 py-2.5 text-sm ring-1 ring-inset ring-bad/20">{keyloopSays(row)}</div>
        </section>

        <section data-tour="case-evidence">
          <div className="label mb-2">Evidence</div>
          <div className="space-y-2">
            {row.evidence.map((e, i) => (
              <div key={i} className="flex gap-3 text-sm">
                <span className={cn('mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full', e.supports ? 'bg-ok/15 text-ok' : 'bg-white/[0.07] text-faint')}>{e.supports ? <Check className="h-3 w-3" strokeWidth={3} /> : <X className="h-3 w-3" />}</span>
                <div className="min-w-0">
                  <div className="text-xs font-medium text-muted">{e.source}</div>
                  <div>{e.text}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {row.impact && (
          <section>
            <div className="label mb-2">Cost of leaving it</div>
            <p className="text-sm leading-6">{row.impact}</p>
          </section>
        )}

        <section className="flex items-center gap-3">
          <Avatar name={person} size={36} />
          <div className="text-sm">
            <div className="font-medium">{person}</div>
            <div className="text-muted">{row.owner}. On their list since the {fmtTime(lastImport)} import.</div>
          </div>
        </section>

        {connection === 'export' ? (
          <section data-tour="case-steps">
            <div className="label mb-2">Do this in Keyloop</div>
            <ol className="space-y-2">
              {row.steps.map((s, i) => (
                <li key={i} className="flex gap-3 text-sm leading-6">
                  <span className="num mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-2xs font-semibold">{i + 1}</span>
                  {s}
                </li>
              ))}
            </ol>
            {done ? (
              <div className="mt-4 flex items-start gap-2 rounded-lg bg-accent/[0.08] p-3 text-sm ring-1 ring-inset ring-accent/20">
                <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                Marked done by {row.resolution!.by} at {fmtTime(row.resolution!.at)}. Tomorrow's 05:45 import checks Keyloop and closes the case. If it was not done, the case comes back.
              </div>
            ) : (
              <Button variant="primary" size="lg" className="mt-4 w-full" onClick={act} data-tour="case-done">
                Mark done in Keyloop <ArrowRight className="h-4 w-4" />
              </Button>
            )}
          </section>
        ) : (
          <section data-tour="case-steps">
            <div className="label mb-2">With the API connected</div>
            <div className="flex gap-3 rounded-lg bg-ok/[0.08] p-3 text-sm leading-6 ring-1 ring-inset ring-ok/20">
              <Zap className="mt-1 h-4 w-4 shrink-0 text-ok" />
              {row.automatic}
            </div>
            <Button variant="primary" size="lg" className="mt-4 w-full" onClick={act} data-tour="case-done">
              Approve and write back to Keyloop <ArrowRight className="h-4 w-4" />
            </Button>
          </section>
        )}
      </div>
    </Sheet>
  )
}

function Row({ r, onOpen, compact }: { r: ExceptionRow; onOpen: () => void; compact?: boolean }) {
  return (
    <button onClick={onOpen} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-white/[0.035] md:px-5" data-tour={`case-row-${r.vehicle.id}`}>
      <VehicleThumb type={r.vehicle.type} className="h-10 w-12" />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="font-semibold">{r.vehicle.reg}</span>
          {!compact && <span className="truncate text-xs text-faint">{TYPE_LABEL[r.vehicle.type]}</span>}
        </div>
        <div className="truncate text-sm text-muted">{compact ? EXCEPTION_META[r.kind].title : `${keyloopSays(r)}. ${actually(r)}`}</div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <StatusChip r={r} />
        {r.days !== undefined && r.days > 0 && <span className="num text-xs text-faint">{r.kind === 'idleService' ? `due in ${r.days}d` : `${r.days} day${r.days === 1 ? '' : 's'}`}</span>}
      </div>
    </button>
  )
}

export default function Reconcile() {
  const rows = useExceptions()
  const resolutions = useDemo((s) => s.resolutions)
  const connection = useDemo((s) => s.connection)
  const lastImport = useDemo((s) => s.lastImport)
  const [params, setParams] = useSearchParams()
  const [view, setView] = useState<'check' | 'person'>('check')
  const caseKey = params.get('case')
  const open = rows.find((r) => r.key === caseKey)
  const openCase = (r: ExceptionRow) => setParams({ case: r.key }, { replace: true })
  const verified = useMemo(() => Object.entries(resolutions).filter(([, r]) => r.status === 'verified'), [resolutions])

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 md:px-8 md:py-8">
      <PageHeader
        title="Reconcile"
        sub={
          connection === 'api'
            ? 'Checks run against Keyloop every 15 minutes. Approve a fix and it is written back.'
            : `Checks ran on the ${fmtTime(lastImport)} import. Each case has its evidence, who owns it and what to do in Keyloop.`
        }
        right={<Segmented layoutId="rec-view" value={view} onChange={setView} options={[{ value: 'check', label: 'By check' }, { value: 'person', label: 'By person', tour: 'rec-by-person' }]} />}
      />

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-5" data-tour="rec-counts">
        {EXCEPTION_ORDER.map((k) => {
          const n = rows.filter((r) => r.kind === k && r.resolution?.status !== 'done').length
          return (
            <div key={k} className="card rounded-xl p-4">
              <div className={cn('text-2xl font-semibold', n ? toneText[EXCEPTION_META[k].tone] : 'text-ok')}>
                <CountUp value={n} />
              </div>
              <div className="mt-1 text-sm leading-5 text-muted">{EXCEPTION_META[k].title}</div>
            </div>
          )
        })}
      </div>

      <div className="mb-6 flex items-start gap-3 rounded-xl bg-white/[0.035] p-4 text-sm text-muted ring-1 ring-inset ring-white/[0.06]">
        <FileSpreadsheet className="mt-0.5 h-5 w-5 shrink-0 text-faint" />
        <div>
          Replaces exporting the Rental agreement list, the Workshop job card list and the Lease service schedule into a Google Sheet and matching them with formulas. Records are matched on registration, then agreement and job card numbers, and checked against telematics and the yard check.
        </div>
      </div>

      {view === 'check' ? (
        <div className="space-y-7">
          {EXCEPTION_ORDER.map((k) => {
            const list = rows.filter((r) => r.kind === k)
            const meta = EXCEPTION_META[k]
            return (
              <section key={k} data-tour={`rec-${k}`}>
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
                      <Check className="h-4 w-4" /> Nothing to fix. Keyloop and the evidence agree.
                    </div>
                  )}
                  <AnimatePresence initial={false}>
                    {list.slice(0, k === 'idleService' ? 6 : 20).map((r, i) => (
                      <motion.div key={r.key} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, height: 0 }} className={cn('overflow-hidden', i > 0 && 'border-t border-white/[0.05]')} data-tour={i === 0 ? `rec-${k}-first` : undefined}>
                        <Row r={r} onOpen={() => openCase(r)} />
                      </motion.div>
                    ))}
                  </AnimatePresence>
                  {k === 'idleService' && list.length > 6 && <div className="border-t border-white/[0.05] px-5 py-3 text-sm text-muted">and {list.length - 6} more</div>}
                </div>
              </section>
            )
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3" data-tour="rec-people">
          {OWNERS.map((o) => {
            const list = rows.filter((r) => r.owner === o && r.kind !== 'idleService')
            const todo = list.filter((r) => r.resolution?.status !== 'done').length
            return (
              <section key={o} className="card min-w-0 overflow-hidden rounded-xl">
                <div className="flex items-center gap-3 border-b border-white/[0.06] px-4 py-3">
                  <Avatar name={OWNER_PERSON[o]} size={36} />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold">{OWNER_PERSON[o]}</div>
                    <div className="text-xs text-muted">{o}</div>
                  </div>
                  <span className="num text-sm text-muted">{todo} to do</span>
                </div>
                {list.length === 0 && <div className="px-4 py-4 text-sm text-ok">All clear.</div>}
                {list.map((r, i) => (
                  <div key={r.key} className={cn(i > 0 && 'border-t border-white/[0.05]')}>
                    <Row r={r} onOpen={() => openCase(r)} compact />
                  </div>
                ))}
              </section>
            )
          })}
        </div>
      )}

      {verified.length > 0 && (
        <section className="mt-8" data-tour="rec-verified">
          <h2 className="mb-2 flex items-center gap-2 text-lg font-semibold">
            <History className="h-4 w-4 text-muted" /> Confirmed in Keyloop
          </h2>
          <div className="card rounded-xl p-2">
            {verified.map(([key, r]) => {
              const [kind, vid] = key.split(':')
              const v = getVehicle(vid)
              return (
                <div key={key} className="flex items-center gap-2 px-3 py-2 text-sm">
                  <CircleDot className="h-4 w-4 text-ok" />
                  <span className="font-medium">{v.reg}</span>
                  <span className="min-w-0 flex-1 truncate text-muted">{EXCEPTION_META[kind as keyof typeof EXCEPTION_META].title}</span>
                  <span className="text-xs text-faint">
                    {r.by}, confirmed {fmtTime(r.verifiedAt ?? nowIso())}
                  </span>
                </div>
              )
            })}
          </div>
        </section>
      )}

      <CaseSheet row={open} onClose={() => setParams({}, { replace: true })} />
    </div>
  )
}
