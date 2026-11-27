import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis, Cell } from 'recharts'
import { AlertTriangle, ArrowRight, Database, Package, ParkingSquare, Wrench } from 'lucide-react'
import { Chip, CountUp, PageHeader, Pill, Segmented } from '@/components/ui'
import { VehicleThumb } from '@/components/vehicles/VehicleArt'
import { customersById, keyloopRental, seed, TOUR, useDemo, useVehicles } from '@/store'
import { useExceptions } from '@/store/exceptions'
import { TYPES, TYPE_LABEL, TYPE_SHORT } from '@/data/catalog'
import type { Job, Vehicle, VehicleType } from '@/data/types'
import { cn } from '@/lib/format'
import { daysSince, daysUntil, fmtDayLong, fmtTime, fmtWhen } from '@/lib/time'

const ACCENT = '#FFCD00'
const LAST_YEAR = '#7f93b5'
const AXIS = { fill: '#62728e', fontSize: 12 }
const GRID = 'rgba(255,255,255,0.06)'
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

type OffCat = 'Awaiting parts' | 'Mechanical' | 'Servicing'
interface OffRow {
  v: Vehicle
  cat: OffCat
  job?: Job
  reason: string
  days: number
  back?: string
  breakdown?: boolean
}

function Tile({ icon, label, value, sub, tone, tour, onClick }: { icon: React.ReactNode; label: string; value: number; sub: string; tone?: 'bad' | 'warn' | 'ok'; tour?: string; onClick?: () => void }) {
  return (
    <button onClick={onClick} className="glass rounded-xl p-4 text-left transition-colors hover:bg-white/[0.02] md:p-5" data-tour={tour}>
      <div className="flex items-center gap-2 text-sm text-muted">
        <span className={cn('flex h-6 w-6 items-center justify-center rounded-full', tone === 'bad' ? 'bg-bad/15 text-bad' : tone === 'warn' ? 'bg-warn/15 text-warn' : 'bg-white/[0.07] text-muted')}>{icon}</span>
        {label}
      </div>
      <div className="mt-2 text-3xl font-semibold md:text-4xl">
        <CountUp value={value} />
      </div>
      <div className="mt-1 truncate text-sm text-faint">{sub}</div>
    </button>
  )
}

function Tip({ active, payload, label, unit = '' }: { active?: boolean; payload?: { value: number; name: string; color: string }[]; label?: string; unit?: string }) {
  if (!active || !payload?.length) return null
  return (
    <div className="glass-strong rounded-lg px-3 py-2 text-xs">
      <div className="mb-1 text-muted">{label}</div>
      {payload.map((p) => (
        <div key={p.name} className="num flex items-center gap-2 text-sm font-semibold text-ink">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
          {p.name}: {p.value}
          {unit}
        </div>
      ))}
    </div>
  )
}

export default function Availability() {
  const vehicles = useVehicles()
  const jobs = useDemo((s) => s.jobs)
  const keyloop = useDemo((s) => s.keyloop)
  const breakdowns = useDemo((s) => s.breakdowns)
  const syncLog = useDemo((s) => s.syncLog)
  const exceptions = useExceptions()
  const navigate = useNavigate()
  const [tab, setTab] = useState<'off' | 'idle'>('off')
  const [depot, setDepot] = useState<'All' | 'Dublin' | 'Cork'>('All')
  const [type, setType] = useState<VehicleType | 'All'>('All')

  const inScope = (v: Vehicle) => (depot === 'All' || v.depot === depot) && (type === 'All' || v.type === type)

  const offRoad = useMemo(() => {
    const rows: OffRow[] = []
    const jobBy = new Map(jobs.filter((j) => j.stage !== 'Ready').map((j) => [j.vehicleId, j]))
    for (const v of vehicles) {
      const job = jobBy.get(v.id)
      if (v.status === 'VOR') {
        rows.push({ v, job, cat: job?.stage === 'Awaiting parts' ? 'Awaiting parts' : 'Mechanical', reason: v.vor?.reason ?? 'Off road', days: daysSince(v.vor?.since ?? new Date().toISOString()), back: v.vor?.eta })
      } else if (v.status === 'In workshop' && job && (job.stage === 'In bay' || job.stage === 'QC' || job.stage === 'Awaiting parts')) {
        rows.push({ v, job, cat: job.stage === 'Awaiting parts' ? 'Awaiting parts' : 'Servicing', reason: job.title, days: daysSince(job.createdAt) })
      }
    }
    for (const b of breakdowns) {
      if (b.steps.some((s) => s.step === 'Back on the road')) continue
      const v = vehicles.find((x) => x.id === b.vehicleId)
      if (v && !rows.some((r) => r.v.id === v.id)) rows.push({ v, cat: 'Mechanical', reason: `Breakdown, ${b.place}`, days: 0, breakdown: true })
    }
    const order: Record<OffCat, number> = { 'Awaiting parts': 0, Mechanical: 1, Servicing: 2 }
    return rows.sort((a, b) => order[a.cat] - order[b.cat] || b.days - a.days)
  }, [vehicles, jobs, breakdowns])

  const idle = useMemo(
    () =>
      vehicles
        .filter((v) => v.status === 'Available' && !v.reservedFor)
        .map((v) => ({ v, days: v.idleSince ? -daysUntil(v.idleSince) : 0, rec: keyloopRental(v, keyloop, jobs) }))
        .sort((a, b) => b.days - a.days),
    [vehicles, keyloop, jobs],
  )

  const off = offRoad.filter((r) => inScope(r.v))
  const idleList = idle.filter((r) => inScope(r.v))
  const parts = offRoad.filter((r) => r.cat === 'Awaiting parts')
  const mech = offRoad.filter((r) => r.cat === 'Mechanical')
  const servicing = offRoad.filter((r) => r.cat === 'Servicing')
  const active = vehicles.filter((v) => v.status !== 'Defleet')
  const util = Math.round((vehicles.filter((v) => v.status === 'On hire').length / active.length) * 1000) / 10
  const idle14 = idle.filter((r) => r.days >= 14).length

  const idleByType = TYPES.map((t) => {
    const list = idle.filter((r) => r.v.type === t && (depot === 'All' || r.v.depot === depot))
    return { type: t, name: TYPE_SHORT[t], value: list.length, long: list.filter((r) => r.days >= 14).length }
  }).filter((d) => d.value > 0)

  // seasonality: this year vs last year by calendar month
  const season = useMemo(() => {
    const m = seed.monthly
    const last12 = m.slice(-12)
    const prev12 = m.slice(-24, -12)
    return last12
      .map((x, i) => {
        const mi = Number(x.month.slice(5, 7)) - 1
        return { mi, name: MONTHS[mi], thisYear: x.utilisation, lastYear: prev12[i]?.utilisation, off: x.offRoadDays, offLast: prev12[i]?.offRoadDays, hol: x.holidayWeeks }
      })
      .sort((a, b) => a.mi - b.mi)
  }, [])
  const byMonth = (names: string[]) => {
    const rows = season.filter((s) => names.includes(s.name))
    return rows.reduce((a, s) => a + s.thisYear, 0) / Math.max(1, rows.length)
  }
  const peak = byMonth(['Nov', 'Dec'])
  const trough = byMonth(['Jan', 'Feb'])
  const aug = [...season].sort((a, b) => b.off - a.off)[0]
  const avgOff = season.reduce((a, s) => a + s.off, 0) / season.length
  const holidayMonths = season.filter((s) => s.hol >= 1).map((s) => s.name)
  const billing = exceptions.filter((e) => e.kind === 'billing').length

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-6 md:px-8 md:py-8">
      <PageHeader
        title="Fleet availability"
        sub="Every vehicle off road or sitting idle, pulled together from Keyloop Workshop, Rental, Lease and Parts."
        right={
          <div className="flex items-center gap-2 text-xs text-muted">
            <Database className="h-4 w-4" /> Keyloop read {fmtTime(syncLog[syncLog.length - 1]?.at ?? new Date().toISOString())}, checked every 15 min
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4" data-tour="avail-tiles">
        <Tile icon={<Wrench className="h-3.5 w-3.5" />} label="Off road, mechanical" value={mech.length} sub={`${breakdowns.filter((b) => !b.steps.some((s) => s.step === 'Back on the road')).length} live breakdowns included`} tone="bad" onClick={() => setTab('off')} />
        <Tile icon={<Package className="h-3.5 w-3.5" />} label="Off road, awaiting parts" value={parts.length} sub={`Longest ${Math.max(0, ...parts.map((p) => p.days))} days. ${servicing.length} in for service`} tone="warn" onClick={() => setTab('off')} />
        <Tile icon={<ParkingSquare className="h-3.5 w-3.5" />} label="Idle, not on an agreement" value={idle.length} sub={`${idle14} idle for 14 days or more`} onClick={() => setTab('idle')} tour="avail-idle-tile" />
        <button onClick={() => navigate('/reconcile')} className="glass rounded-xl p-4 text-left transition-colors hover:bg-white/[0.02] md:p-5" data-tour="avail-exceptions">
          <div className="flex items-center gap-2 text-sm text-muted">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-bad/15 text-bad">
              <AlertTriangle className="h-3.5 w-3.5" />
            </span>
            Keyloop records to fix
          </div>
          <div className="mt-2 text-3xl font-semibold md:text-4xl">
            <CountUp value={exceptions.filter((e) => e.kind === 'billing' || e.kind === 'nojob' || e.kind === 'closedStillMaint').length} />
          </div>
          <div className="mt-1 flex items-center gap-1 truncate text-sm text-accent">
            {billing} still billing while off hire <ArrowRight className="h-3.5 w-3.5" />
          </div>
        </button>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <section className="card min-w-0 overflow-hidden rounded-xl" data-tour="avail-list">
          <div className="flex flex-wrap items-center gap-3 border-b border-white/[0.06] px-4 py-3 md:px-5">
            <Segmented
              layoutId="avail-tab"
              value={tab}
              onChange={setTab}
              options={[
                { value: 'off', label: `Off road ${off.length}`, tour: 'avail-tab-off' },
                { value: 'idle', label: `Idle ${idleList.length}`, tour: 'avail-tab-idle' },
              ]}
            />
            <Segmented layoutId="avail-depot" size="sm" value={depot} onChange={setDepot} options={[{ value: 'All', label: 'Both depots' }, { value: 'Dublin', label: 'Dublin' }, { value: 'Cork', label: 'Cork' }]} />
            <span className="ml-auto text-sm text-muted">Utilisation today <span className="num font-semibold text-ink">{util}%</span></span>
          </div>
          <div className="flex gap-2 overflow-x-auto px-4 py-3 md:px-5">
            <Chip active={type === 'All'} onClick={() => setType('All')}>
              All types
            </Chip>
            {TYPES.map((t) => (
              <Chip key={t} active={type === t} onClick={() => setType(type === t ? 'All' : t)}>
                {TYPE_SHORT[t]}
              </Chip>
            ))}
          </div>
          <div className="max-h-[560px] overflow-y-auto border-t border-white/[0.05]">
            <AnimatePresence mode="wait" initial={false}>
              {tab === 'off' ? (
                <motion.div key="off" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  {(['Awaiting parts', 'Mechanical', 'Servicing'] as OffCat[]).map((cat) => {
                    const rows = off.filter((r) => r.cat === cat)
                    if (!rows.length) return null
                    return (
                      <div key={cat}>
                        <div className="label sticky top-0 z-10 flex items-center justify-between bg-surface px-5 py-2">
                          <span>{cat === 'Servicing' ? 'In for servicing' : cat === 'Mechanical' ? 'Mechanical failure and breakdowns' : 'Awaiting parts'}</span>
                          <span className="num">{rows.length}</span>
                        </div>
                        {rows.map((r) => {
                          const rec = keyloopRental(r.v, keyloop, jobs)
                          const cust = r.v.customerId ? customersById[r.v.customerId] : undefined
                          return (
                            <button key={r.v.id} onClick={() => navigate(`/fleet/${r.v.id}`)} className="flex w-full items-center gap-3.5 border-t border-white/[0.04] px-4 py-3 text-left hover:bg-white/[0.035] md:px-5" data-tour={r.v.id === TOUR.keyloopDemoId ? 'avail-demo-row' : undefined}>
                              <VehicleThumb type={r.v.type} />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-baseline gap-2">
                                  <span className="font-semibold">{r.v.reg}</span>
                                  <span className="hidden truncate text-xs text-faint sm:inline">
                                    {TYPE_LABEL[r.v.type]} · {cust?.name ?? `${r.v.depot} depot`}
                                  </span>
                                </div>
                                <div className="truncate text-sm text-muted">
                                  {r.reason}
                                  {r.job?.parts ? ` · ${r.job.parts.item} from ${r.job.parts.supplier}, due ${fmtDayLong(r.job.parts.eta)}` : ''}
                                </div>
                              </div>
                              <div className="flex shrink-0 flex-col items-end gap-1">
                                <Pill tone={r.days >= 4 ? 'bad' : r.cat === 'Servicing' ? 'neutral' : 'warn'}>{r.breakdown ? 'Live' : r.days === 0 ? 'Today' : `${r.days}d off`}</Pill>
                                <span className={cn('text-xs', r.job ? 'text-faint' : 'text-bad')}>{r.job ? `Job card ${r.job.id}` : 'No job card'}{rec.status === 'On rent' && !r.breakdown ? ' · still on rent' : ''}</span>
                              </div>
                            </button>
                          )
                        })}
                      </div>
                    )
                  })}
                </motion.div>
              ) : (
                <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  {idleList.slice(0, 80).map((r, i) => (
                    <button key={r.v.id} onClick={() => navigate(`/fleet/${r.v.id}`)} className={cn('flex w-full items-center gap-3.5 px-4 py-3 text-left hover:bg-white/[0.035] md:px-5', i > 0 && 'border-t border-white/[0.04]')}>
                      <VehicleThumb type={r.v.type} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-2">
                          <span className="font-semibold">{r.v.reg}</span>
                          <span className="hidden truncate text-xs text-faint sm:inline">
                            {r.v.make} {r.v.model}
                          </span>
                        </div>
                        <div className="truncate text-sm text-muted">
                          {TYPE_LABEL[r.v.type]} · in the {r.v.depot === 'Dublin' ? 'Ballycoolin' : 'Douglas'} yard since {fmtWhen(r.v.idleSince ?? new Date().toISOString())}
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <Pill tone={r.days >= 30 ? 'bad' : r.days >= 14 ? 'warn' : 'neutral'}>{r.days}d idle</Pill>
                        {r.rec.status !== 'Available' && <span className="text-xs text-bad">Keyloop: {r.rec.status.toLowerCase()}</span>}
                      </div>
                    </button>
                  ))}
                  {idleList.length > 80 && <div className="px-5 py-3 text-sm text-muted">and {idleList.length - 80} more</div>}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>

        <aside className="min-w-0 space-y-4">
          <section className="card rounded-xl p-5">
            <h2 className="text-lg font-semibold">Idle by vehicle type</h2>
            <p className="mt-0.5 text-sm text-muted">Bright segment: idle 14 days or more</p>
            <div className="mt-3 space-y-2.5">
              {idleByType
                .sort((a, b) => b.value - a.value)
                .map((d) => {
                  const max = Math.max(...idleByType.map((x) => x.value))
                  return (
                    <button key={d.type} onClick={() => (setType(d.type), setTab('idle'))} className="block w-full text-left">
                      <div className="mb-1 flex justify-between text-sm">
                        <span>{d.name}</span>
                        <span className="num text-muted">
                          {d.value} <span className="text-faint">({d.long} long)</span>
                        </span>
                      </div>
                      <div className="flex h-2 overflow-hidden rounded-full bg-white/[0.06]">
                        <div className="h-full bg-accent" style={{ width: `${(d.long / max) * 100}%` }} />
                        <div className="h-full bg-accent/35" style={{ width: `${((d.value - d.long) / max) * 100}%` }} />
                      </div>
                    </button>
                  )
                })}
            </div>
          </section>
          <section className="card rounded-xl p-5" data-tour="sync-log">
            <h2 className="text-lg font-semibold">Keyloop activity</h2>
            <p className="mt-0.5 text-sm text-muted">Changes the layer picked up or made</p>
            <div className="mt-3 max-h-[300px] space-y-0 overflow-y-auto">
              <AnimatePresence initial={false}>
                {syncLog.slice(0, 12).map((e) => (
                  <motion.div key={e.id} layout initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className={cn('flex gap-3 border-t border-white/[0.05] py-2.5 first:border-0', e.isNew && '-mx-2 rounded-lg border-0 bg-accent/[0.07] px-2')}>
                    <span className="num mt-0.5 w-11 shrink-0 text-xs text-faint">{fmtTime(e.at)}</span>
                    <div className="min-w-0 text-sm">
                      <span className="mr-1.5 rounded bg-white/[0.07] px-1.5 py-0.5 text-2xs font-medium text-muted">{e.module}</span>
                      <span className="text-ink/90">{e.text}</span>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </section>
        </aside>
      </div>

      <section className="mt-6" data-tour="seasonality">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold">Is it seasonal?</h2>
            <p className="text-sm text-muted">
              Utilisation runs at {peak.toFixed(0)}% in November and December and drops to {trough.toFixed(0)}% in January and February. Days off road peak in {({ Aug: 'August' } as Record<string, string>)[aug.name] ?? aug.name} ({aug.off} against a {avgOff.toFixed(0)} average), when workshop holidays take {aug.hol} weeks out.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="card min-w-0 rounded-xl p-5">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">Utilisation by month</h3>
              <div className="flex gap-3 text-xs text-muted">
                <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded" style={{ background: ACCENT }} /> Last 12 months</span>
                <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded" style={{ background: LAST_YEAR }} /> Year before</span>
              </div>
            </div>
            <div className="mt-3 h-[240px]">
              <ResponsiveContainer>
                <LineChart data={season} margin={{ left: -16, right: 8, top: 8, bottom: 0 }}>
                  <CartesianGrid stroke={GRID} vertical={false} />
                  {season.map((s, i) => (s.hol >= 1 ? <ReferenceArea key={i} x1={s.name} x2={s.name} fill="rgba(255,255,255,0.05)" ifOverflow="extendDomain" /> : null))}
                  <XAxis dataKey="name" tick={AXIS} axisLine={false} tickLine={false} />
                  <YAxis domain={[70, 100]} ticks={[70, 80, 90, 100]} tick={AXIS} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} />
                  <Tooltip cursor={{ stroke: 'rgba(255,255,255,0.2)' }} content={<Tip unit="%" />} />
                  <Line type="monotone" dataKey="lastYear" name="Year before" stroke={LAST_YEAR} strokeWidth={2} dot={false} strokeDasharray="4 4" />
                  <Line type="monotone" dataKey="thisYear" name="Last 12 months" stroke={ACCENT} strokeWidth={2} dot={false} activeDot={{ r: 5, stroke: '#081832', strokeWidth: 2 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="card min-w-0 rounded-xl p-5">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">Days off road by month</h3>
              <span className="text-xs text-muted">Shaded: workshop holiday weeks ({holidayMonths.join(', ')})</span>
            </div>
            <div className="mt-3 h-[240px]">
              <ResponsiveContainer>
                <BarChart data={season} margin={{ left: -12, right: 8, top: 8, bottom: 0 }} barCategoryGap="22%">
                  <CartesianGrid stroke={GRID} vertical={false} />
                  {season.map((s, i) => (s.hol >= 1 ? <ReferenceArea key={i} x1={s.name} x2={s.name} fill="rgba(255,255,255,0.05)" /> : null))}
                  <XAxis dataKey="name" tick={AXIS} axisLine={false} tickLine={false} />
                  <YAxis tick={AXIS} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ fill: 'rgba(255,255,255,0.04)' }} content={<Tip unit=" days" />} />
                  <Bar dataKey="off" name="Days off road" radius={[4, 4, 0, 0]}>
                    {season.map((s, i) => (
                      <Cell key={i} fill={s.hol >= 1 ? ACCENT : 'rgba(255,205,0,0.45)'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
