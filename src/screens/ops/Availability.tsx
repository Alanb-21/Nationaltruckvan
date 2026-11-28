import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AlertTriangle, ArrowRight, CalendarRange, ChevronDown, Info, Package, ParkingSquare, Wrench } from 'lucide-react'
import { Avatar, Button, Chip, CountUp, PageHeader, Pill, Segmented, toast } from '@/components/ui'
import { VehicleThumb } from '@/components/vehicles/VehicleArt'
import { customersById, keyloopRental, seed, TOUR, useDemo, useVehicles } from '@/store'
import { useExceptions } from '@/store/exceptions'
import { DEPOTS, TYPES, TYPE_LABEL, TYPE_SHORT } from '@/data/catalog'
import type { Job, Vehicle, VehicleType } from '@/data/types'
import { cn } from '@/lib/format'
import { daysSince, daysUntil, fmtDate, fmtDayLong, fmtTime } from '@/lib/time'
import { etaBack, idleClass, offRoadCode, type IdleClass, type OffCode } from '@/lib/fleetLogic'
import { SERVICE_HOURS, typePressure, weekPlans } from '@/lib/capacity'
import { TECHNICIANS } from '@/data/seed'

const ACCENT = '#FFCD00'
const LAST_YEAR = '#7f93b5'
const AXIS = { fill: '#62728e', fontSize: 12 }
const GRID = 'rgba(255,255,255,0.06)'
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MONTH_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

interface OffRow {
  v: Vehicle
  code: OffCode
  job?: Job
  reason: string
  days: number
  breakdown?: boolean
}

const DEFINITIONS = [
  ['Off road, mechanical', 'VOR in Keyloop for a fault, accident or tyres, plus live breakdowns. Not waiting on a part.'],
  ['Awaiting parts', 'Job card status "awaiting parts" in Keyloop Workshop, with an open parts order.'],
  ['Idle', 'Available in Keyloop Rental, no agreement and no booking in the next 7 days. Vehicles booked out within 7 days are not counted.'],
  ['Utilisation', 'Vehicles on an agreement divided by the fleet, leaving out vehicles marked for defleet.'],
  ['Records to fix', 'Keyloop disagrees with the workshop, telematics or the yard check. See Reconcile.'],
]

function Tile({ icon, label, value, sub, tone, tour, onClick }: { icon: React.ReactNode; label: string; value: number; sub: string; tone?: 'bad' | 'warn'; tour?: string; onClick?: () => void }) {
  return (
    <button onClick={onClick} className="glass rounded-xl p-4 text-left transition-colors hover:bg-white/[0.02] md:p-5" data-tour={tour}>
      <div className="flex items-center gap-2 text-sm text-muted">
        <span className={cn('flex h-6 w-6 items-center justify-center rounded-full', tone === 'bad' ? 'bg-bad/15 text-bad' : tone === 'warn' ? 'bg-warn/15 text-warn' : 'bg-white/[0.07] text-muted')}>{icon}</span>
        {label}
      </div>
      <div className="mt-2 text-3xl font-semibold md:text-4xl">
        <CountUp value={value} />
      </div>
      <div className="mt-1 text-sm leading-5 text-faint">{sub}</div>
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

function OffRoadDetail({ r }: { r: OffRow }) {
  const swaps = useDemo((s) => s.swaps)
  const vehicles = useVehicles()
  const navigate = useNavigate()
  const eta = etaBack(r.v, r.job)
  const swap = swaps.find((s) => s.forVehicleId === r.v.id)
  const repl = swap ? vehicles.find((x) => x.id === swap.replacementId) : undefined
  const cust = r.v.customerId ? customersById[r.v.customerId] : undefined
  const owner = r.job?.techId ? TECHNICIANS.find((t) => t.id === r.job!.techId)?.name : r.v.depot === 'Dublin' ? 'Declan Furlong' : 'Siobhán Twomey'
  const p = r.job?.parts
  const cells: [string, React.ReactNode][] = [
    ['Keyloop Workshop', r.job ? `Job card ${r.job.id}, ${r.job.stage.toLowerCase()}${r.job.labourHrs ? `, ${r.job.labourHrs} h labour left` : ''}` : <span className="text-bad">No job card. On the workshop list in Reconcile.</span>],
    ['Parts', p ? `${p.po}: ${p.item} from ${p.supplier}. ${p.status}, due ${fmtDayLong(p.eta)}${p.slips ? `. Moved ${p.slips === 1 ? 'once' : `${p.slips} times`}, first promised ${fmtDayLong(p.firstEta)}` : ''}` : r.code === 'Awaiting parts' ? 'Order not linked' : 'None needed'],
    ['Expected back', eta ? `${fmtDayLong(eta.date)} ${fmtTime(eta.date)}. ${eta.basis}` : 'No estimate yet'],
    ['Customer', cust ? `${cust.name}${repl ? `. Covered by ${repl.reg} since ${fmtDayLong(swap!.createdAt)}` : '. No replacement out'}` : 'Not on hire'],
    ['Owner', owner ?? 'Workshop manager'],
  ]
  return (
    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden bg-white/[0.02]">
      <div className="grid grid-cols-1 gap-x-6 gap-y-2 px-5 pb-4 pl-[88px] pt-1 text-sm sm:grid-cols-2" data-tour="offroad-detail">
        {cells.map(([k, val]) => (
          <div key={k} className="min-w-0">
            <div className="text-xs text-faint">{k}</div>
            <div className="text-ink/90">{val}</div>
          </div>
        ))}
        <div className="flex items-end">
          <Button size="sm" variant="ghost" onClick={() => navigate(`/fleet/${r.v.id}`)}>
            Timeline across Keyloop <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </motion.div>
  )
}

export default function Availability() {
  const vehicles = useVehicles()
  const jobs = useDemo((s) => s.jobs)
  const keyloop = useDemo((s) => s.keyloop)
  const breakdowns = useDemo((s) => s.breakdowns)
  const syncLog = useDemo((s) => s.syncLog)
  const plannedApplied = useDemo((s) => s.plannedApplied)
  const exceptions = useExceptions()
  const navigate = useNavigate()
  const [tab, setTab] = useState<'off' | 'idle'>('off')
  const [depot, setDepot] = useState<'All' | 'Dublin' | 'Cork'>('All')
  const [type, setType] = useState<VehicleType | 'All'>('All')
  const [idleFilter, setIdleFilter] = useState<IdleClass | 'All'>('All')
  const [open, setOpen] = useState<string | null>(null)
  const [showDefs, setShowDefs] = useState(false)

  const inScope = (v: Vehicle) => (depot === 'All' || v.depot === depot) && (type === 'All' || v.type === type)

  const offRoad = useMemo(() => {
    const rows: OffRow[] = []
    const jobBy = new Map(jobs.filter((j) => j.stage !== 'Ready').map((j) => [j.vehicleId, j]))
    for (const v of vehicles) {
      const job = jobBy.get(v.id)
      if (v.status === 'VOR') rows.push({ v, job, code: offRoadCode(v, job), reason: v.vor?.reason ?? 'Off road', days: daysSince(v.vor?.since ?? new Date().toISOString()) })
      else if (v.status === 'In workshop' && job && (job.stage === 'In bay' || job.stage === 'QC' || job.stage === 'Awaiting parts')) rows.push({ v, job, code: offRoadCode(v, job), reason: job.title, days: daysSince(job.createdAt) })
    }
    for (const b of breakdowns) {
      if (b.steps.some((s) => s.step === 'Back on the road')) continue
      const v = vehicles.find((x) => x.id === b.vehicleId)
      if (v && !rows.some((r) => r.v.id === v.id)) rows.push({ v, code: 'Breakdown', reason: `${b.fault}, ${b.place}`, days: 0, breakdown: true })
    }
    return rows.sort((a, b) => b.days - a.days)
  }, [vehicles, jobs, breakdowns])

  const yard = useMemo(
    () =>
      vehicles
        .filter((v) => v.status === 'Available' && !v.reservedFor)
        .map((v) => ({ v, days: v.idleSince ? -daysUntil(v.idleSince) : 0, rec: keyloopRental(v, keyloop, jobs), cls: idleClass(v) }))
        .sort((a, b) => b.days - a.days),
    [vehicles, keyloop, jobs],
  )
  const idle = yard.filter((r) => r.cls !== 'Booked' && r.rec.status === 'Available')
  const bookedSoon = yard.filter((r) => r.cls === 'Booked')

  const off = offRoad.filter((r) => inScope(r.v))
  const idleList = idle.filter((r) => inScope(r.v) && (idleFilter === 'All' || r.cls === idleFilter))
  const parts = offRoad.filter((r) => r.code === 'Awaiting parts')
  const mech = offRoad.filter((r) => r.code !== 'Awaiting parts' && r.code !== 'Servicing')
  const servicing = offRoad.filter((r) => r.code === 'Servicing')
  const active = vehicles.filter((v) => v.status !== 'Defleet')
  const util = Math.round((vehicles.filter((v) => v.status === 'On hire').length / active.length) * 1000) / 10
  const idle14 = idle.filter((r) => r.days >= 14).length
  const slipped = parts.filter((r) => (r.job?.parts?.slips ?? 0) > 0).length
  const noJob = offRoad.filter((r) => r.v.status === 'VOR' && !r.job).length
  const toFix = exceptions.filter((e) => (e.kind === 'billing' || e.kind === 'nojob' || e.kind === 'closedStillMaint') && e.resolution?.status !== 'done')
  const billing = toFix.filter((e) => e.kind === 'billing').length
  const classes: IdleClass[] = ['Ready to rent', 'Valet', 'PDI after service', 'Damage repair', 'Defleet review']

  // seasonality: each calendar month, last 12 months against the 12 before
  const season = useMemo(() => {
    const m = seed.monthly
    const last12 = m.slice(-12)
    const prev12 = m.slice(-24, -12)
    return last12
      .map((x, i) => {
        const mi = Number(x.month.slice(5, 7)) - 1
        return { mi, name: MONTHS[mi], thisYear: x.utilisation, lastYear: prev12[i]?.utilisation, off: x.offRoadDays, hol: x.holidayWeeks }
      })
      .sort((a, b) => a.mi - b.mi)
  }, [])
  const avg = (names: string[]) => {
    const rows = season.filter((s) => names.includes(s.name))
    return rows.reduce((a, s) => a + s.thisYear, 0) / Math.max(1, rows.length)
  }
  const peakOff = [...season].sort((a, b) => b.off - a.off)[0]
  const avgOff = season.reduce((a, s) => a + s.off, 0) / season.length

  // the next 8 weeks
  const plans = useMemo(() => weekPlans(vehicles, jobs, seed.monthly, seed.techLeave), [vehicles, jobs])
  const pressure = useMemo(() => typePressure(vehicles, seed.monthly).slice(0, 3), [vehicles])
  const overWeeks = plans.filter((p) => p.hoursNeeded > p.hoursAvailable)
  const over = overWeeks[0]
  // earlier weeks with room, filled up to 90% of their hours (skip the current week: too late to plan)
  const spare = plans.filter((p, i) => i > 0 && over && p.start < over.start && p.hoursAvailable * 0.9 - p.hoursNeeded >= SERVICE_HOURS * 2)
  const excess = overWeeks.filter((p) => p.start < (plans.find((x) => x.start.slice(5, 7) === '01')?.start ?? '9999')).reduce((n, p) => n + (p.hoursNeeded - p.hoursAvailable), 0)
  const room = spare.map((p) => Math.floor((p.hoursAvailable * 0.9 - p.hoursNeeded) / SERVICE_HOURS))
  const movable = overWeeks.flatMap((p) => p.servicesDue)
  const moveCount = Math.min(movable.length, Math.ceil(excess / SERVICE_HOURS), room.reduce((a, b) => a + b, 0))
  const planId = over ? `bring-forward-${over.start}` : ''
  const applied = plannedApplied.some((x) => x.startsWith(planId) && planId)

  const bringForward = () => {
    if (!over || !spare.length) return
    const queue = [...movable].sort((a, b) => (a.status === 'Available' ? -1 : 1) - (b.status === 'Available' ? -1 : 1)).slice(0, moveCount)
    let i = 0
    spare.forEach((wk, n) => {
      const take = queue.slice(i, i + room[n])
      i += take.length
      if (!take.length) return
      const d = new Date(wk.start + 'T12:00:00')
      d.setDate(d.getDate() + 1)
      useDemo.getState().applyPlan(`${planId}-${n}`, take.map((v) => v.id), d.toISOString().slice(0, 10), 'Service B, brought forward')
    })
    toast(`${queue.length} services booked into the weeks of ${spare.map((p) => p.label).join(', ')}`)
  }

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-6 md:px-8 md:py-8">
      <PageHeader
        title="Fleet availability"
        sub="Every vehicle off road or sitting idle, matched across Keyloop Workshop, Rental, Lease and Parts and checked against telematics."
        right={
          <button onClick={() => setShowDefs((s) => !s)} className="flex items-center gap-1.5 text-sm text-muted hover:text-ink" data-tour="defs-toggle">
            <Info className="h-4 w-4" /> How these are counted
            <ChevronDown className={cn('h-4 w-4 transition-transform', showDefs && 'rotate-180')} />
          </button>
        }
      />
      <AnimatePresence>
        {showDefs && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="mb-5 grid grid-cols-1 gap-3 rounded-xl bg-white/[0.035] p-4 text-sm ring-1 ring-inset ring-white/[0.06] md:grid-cols-2 xl:grid-cols-5" data-tour="defs">
              {DEFINITIONS.map(([k, d]) => (
                <div key={k}>
                  <div className="font-medium">{k}</div>
                  <div className="text-muted">{d}</div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4" data-tour="avail-tiles">
        <Tile icon={<Wrench className="h-3.5 w-3.5" />} label="Off road, mechanical" value={mech.length} sub={`${noJob} with no job card. ${breakdowns.filter((b) => !b.steps.some((s) => s.step === 'Back on the road')).length} live breakdowns.`} tone="bad" onClick={() => setTab('off')} />
        <Tile icon={<Package className="h-3.5 w-3.5" />} label="Off road, awaiting parts" value={parts.length} sub={`${slipped} parts ETAs moved. ${servicing.length} more in for service.`} tone="warn" onClick={() => setTab('off')} />
        <Tile icon={<ParkingSquare className="h-3.5 w-3.5" />} label="Idle, no agreement or booking" value={idle.length} sub={`${idle14} idle 14 days or more. ${bookedSoon.length} more are booked out this week.`} onClick={() => setTab('idle')} tour="avail-idle-tile" />
        <button onClick={() => navigate('/reconcile')} className="glass rounded-xl p-4 text-left transition-colors hover:bg-white/[0.02] md:p-5" data-tour="avail-exceptions">
          <div className="flex items-center gap-2 text-sm text-muted">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-bad/15 text-bad">
              <AlertTriangle className="h-3.5 w-3.5" />
            </span>
            Keyloop records to fix
          </div>
          <div className="mt-2 text-3xl font-semibold md:text-4xl">
            <CountUp value={toFix.length} />
          </div>
          <div className="mt-1 flex items-center gap-1 text-sm text-accent">
            {billing} still billing while off hire <ArrowRight className="h-3.5 w-3.5" />
          </div>
        </button>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <section className="card min-w-0 overflow-hidden rounded-xl" data-tour="avail-list">
          <div className="flex flex-wrap items-center gap-3 border-b border-white/[0.06] px-4 py-3 md:px-5">
            <Segmented
              layoutId="avail-tab"
              value={tab}
              onChange={setTab}
              options={[
                { value: 'off', label: `Off road ${off.length}`, tour: 'avail-tab-off' },
                { value: 'idle', label: `Idle ${idle.length}`, tour: 'avail-tab-idle' },
              ]}
            />
            <Segmented layoutId="avail-depot" size="sm" value={depot} onChange={setDepot} options={[{ value: 'All', label: 'Both depots' }, { value: 'Dublin', label: 'Dublin' }, { value: 'Cork', label: 'Cork' }]} />
            <span className="ml-auto text-sm text-muted">
              Utilisation <span className="num font-semibold text-ink">{util}%</span>
            </span>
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
          <div className="max-h-[620px] overflow-y-auto border-t border-white/[0.05]">
            {tab === 'off' ? (
              <div>
                <div className="label sticky top-0 z-10 grid grid-cols-[1fr_auto] gap-3 bg-surface px-5 py-2 md:grid-cols-[1fr_150px_120px_70px]">
                  <span>Vehicle and reason</span>
                  <span className="hidden md:block">Expected back</span>
                  <span className="hidden md:block">Keyloop</span>
                  <span className="text-right">Off</span>
                </div>
                {off.map((r) => {
                  const eta = etaBack(r.v, r.job)
                  const isOpen = open === r.v.id
                  const rec = keyloopRental(r.v, keyloop, jobs)
                  return (
                    <div key={r.v.id} className="border-t border-white/[0.04]">
                      <button onClick={() => setOpen(isOpen ? null : r.v.id)} className={cn('grid w-full grid-cols-[1fr_auto] items-center gap-3 px-4 py-3 text-left hover:bg-white/[0.035] md:grid-cols-[1fr_150px_120px_70px] md:px-5', isOpen && 'bg-white/[0.03]')} data-tour={r.v.id === TOUR.keyloopDemoId ? 'avail-demo-row' : r.job?.parts?.slips === 2 ? 'avail-parts-row' : undefined}>
                        <div className="flex min-w-0 items-center gap-3.5">
                          <VehicleThumb type={r.v.type} />
                          <div className="min-w-0">
                            <div className="flex items-baseline gap-2">
                              <span className="font-semibold">{r.v.reg}</span>
                              <Pill tone={r.code === 'Servicing' ? 'neutral' : r.code === 'Awaiting parts' ? 'warn' : 'bad'} className="h-5 text-2xs">{r.code}</Pill>
                            </div>
                            <div className="truncate text-sm text-muted">
                              {r.reason}
                              {r.job?.parts ? `, ${r.job.parts.item.toLowerCase()} ${r.job.parts.status.toLowerCase()}` : ''}
                            </div>
                          </div>
                        </div>
                        <div className="hidden text-sm md:block">
                          {eta ? fmtDayLong(eta.date) : <span className="text-faint">No estimate</span>}
                          {r.job?.parts?.slips ? <div className="text-xs text-warn">ETA moved {r.job.parts.slips}x</div> : <div className="truncate text-xs text-faint">{eta?.basis.split(',')[0]}</div>}
                        </div>
                        <div className="hidden text-xs md:block">
                          <div className={r.job ? 'text-muted' : 'text-bad'}>{r.job ? r.job.id : 'No job card'}</div>
                          <div className={rec.status === 'On rent' && !r.breakdown ? 'text-bad' : 'text-faint'}>{r.breakdown ? 'Breakdown' : rec.status === 'Maintenance agreement' ? 'Maintenance' : rec.status}</div>
                        </div>
                        <div className="flex items-center justify-end gap-1">
                          <Pill tone={r.days >= 4 ? 'bad' : r.code === 'Servicing' ? 'neutral' : 'warn'}>{r.breakdown ? 'Live' : r.days === 0 ? 'Today' : `${r.days}d`}</Pill>
                          <ChevronDown className={cn('h-4 w-4 text-faint transition-transform', isOpen && 'rotate-180')} />
                        </div>
                      </button>
                      <AnimatePresence initial={false}>{isOpen && <OffRoadDetail r={r} />}</AnimatePresence>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div>
                <div className="flex flex-wrap gap-2 border-b border-white/[0.05] px-4 py-3 md:px-5" data-tour="idle-classes">
                  <Chip active={idleFilter === 'All'} onClick={() => setIdleFilter('All')} count={idle.filter((r) => inScope(r.v)).length}>
                    All idle
                  </Chip>
                  {classes.map((c) => (
                    <Chip key={c} active={idleFilter === c} onClick={() => setIdleFilter(idleFilter === c ? 'All' : c)} count={idle.filter((r) => inScope(r.v) && r.cls === c).length}>
                      {c}
                    </Chip>
                  ))}
                </div>
                <div className="px-5 py-2 text-xs text-faint">
                  {bookedSoon.filter((r) => inScope(r.v)).length} more in the yard are booked out within 7 days and are not counted as idle.
                </div>
                {idleList.slice(0, 80).map((r) => (
                  <button key={r.v.id} onClick={() => navigate(`/fleet/${r.v.id}`)} className="flex w-full items-center gap-3.5 border-t border-white/[0.04] px-4 py-3 text-left hover:bg-white/[0.035] md:px-5">
                    <VehicleThumb type={r.v.type} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        <span className="font-semibold">{r.v.reg}</span>
                        <span className="hidden truncate text-xs text-faint sm:inline">
                          {r.v.make} {r.v.model}
                        </span>
                      </div>
                      <div className="truncate text-sm text-muted">
                        {TYPE_LABEL[r.v.type]} · {DEPOTS[r.v.depot].site} yard since {r.v.idleSince ? fmtDate(r.v.idleSince) : 'today'}
                        {r.v.nextBooking ? ` · booked from ${fmtDayLong(r.v.nextBooking.from)}` : ''}
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <Pill tone={r.days >= 30 ? 'bad' : r.days >= 14 ? 'warn' : 'neutral'}>{r.days}d idle</Pill>
                      <span className={cn('text-xs', r.cls === 'Ready to rent' ? 'text-ok' : 'text-faint')}>{r.cls}</span>
                    </div>
                  </button>
                ))}
                {idleList.length > 80 && <div className="px-5 py-3 text-sm text-muted">and {idleList.length - 80} more</div>}
              </div>
            )}
          </div>
        </section>

        <aside className="min-w-0 space-y-4">
          <section className="card rounded-xl p-5">
            <h2 className="text-lg font-semibold">Idle by type</h2>
            <p className="mt-0.5 text-sm text-muted">Bright: idle 14 days or more. Tap a type to list them.</p>
            <div className="mt-3 space-y-2.5">
              {TYPES.map((t) => {
                const list = idle.filter((r) => r.v.type === t && (depot === 'All' || r.v.depot === depot))
                const long = list.filter((r) => r.days >= 14).length
                const max = Math.max(1, ...TYPES.map((x) => idle.filter((r) => r.v.type === x).length))
                if (!list.length) return null
                return (
                  <button key={t} onClick={() => (setType(t), setTab('idle'))} className="block w-full text-left">
                    <div className="mb-1 flex justify-between text-sm">
                      <span>{TYPE_SHORT[t]}</span>
                      <span className="num text-muted">
                        {list.length} <span className="text-faint">({long} long)</span>
                      </span>
                    </div>
                    <div className="flex h-2 overflow-hidden rounded-full bg-white/[0.06]">
                      <div className="h-full bg-accent" style={{ width: `${(long / max) * 100}%` }} />
                      <div className="h-full bg-accent/35" style={{ width: `${((list.length - long) / max) * 100}%` }} />
                    </div>
                  </button>
                )
              })}
            </div>
          </section>
          <section className="card rounded-xl p-5" data-tour="sync-log">
            <h2 className="text-lg font-semibold">Keyloop activity</h2>
            <p className="mt-0.5 text-sm text-muted">What the layer read, matched or wrote</p>
            <div className="mt-3 max-h-[300px] overflow-y-auto">
              <AnimatePresence initial={false}>
                {syncLog.slice(0, 14).map((e) => (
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

      <section className="mt-8" data-tour="seasonality">
        <h2 className="text-lg font-semibold">Is it seasonal?</h2>
        <p className="mb-3 max-w-[900px] text-sm text-muted">
          Utilisation averages {avg(['Nov', 'Dec']).toFixed(0)}% in November and December and {avg(['Jan', 'Feb']).toFixed(0)}% in January and February. Days off road peak in {MONTH_LONG[peakOff.mi]} ({peakOff.off} against a {avgOff.toFixed(0)} average), the month workshop holidays take {peakOff.hol} weeks out.
        </p>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="card min-w-0 rounded-xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">Utilisation by month</h3>
              <div className="flex gap-3 text-xs text-muted">
                <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded" style={{ background: ACCENT }} /> Last 12 months</span>
                <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded border-t border-dashed" style={{ borderColor: LAST_YEAR }} /> Year before</span>
              </div>
            </div>
            <div className="mt-3 h-[220px]">
              <ResponsiveContainer>
                <LineChart data={season} margin={{ left: -16, right: 8, top: 8, bottom: 0 }}>
                  <CartesianGrid stroke={GRID} vertical={false} />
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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">Days off road by month</h3>
              <span className="text-xs text-muted">Bright: months with workshop holiday weeks</span>
            </div>
            <div className="mt-3 h-[220px]">
              <ResponsiveContainer>
                <BarChart data={season} margin={{ left: -12, right: 8, top: 8, bottom: 0 }} barCategoryGap="22%">
                  <CartesianGrid stroke={GRID} vertical={false} />
                  {season.map((s, i) => (s.hol >= 1 ? <ReferenceArea key={i} x1={s.name} x2={s.name} fill="rgba(255,255,255,0.04)" /> : null))}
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

      <section className="mt-8" data-tour="plan">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <CalendarRange className="h-5 w-5 text-muted" /> The next 8 weeks
        </h2>
        <p className="mb-3 max-w-[900px] text-sm text-muted">
          Expected demand uses the same weeks last year scaled to today's fleet. Workshop hours come from the technicians in, after leave and bank holidays, against services and inspections falling due and the work already on the boards.
        </p>
        <div className="card overflow-x-auto rounded-xl">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="label border-b border-white/[0.06] text-left">
                <th className="px-5 py-2.5 font-medium">Week of</th>
                <th className="px-3 py-2.5 text-right font-medium">Expected on hire</th>
                <th className="px-3 py-2.5 text-right font-medium">Fleet free</th>
                <th className="px-3 py-2.5 text-right font-medium">Headroom</th>
                <th className="px-3 py-2.5 text-right font-medium">Technicians</th>
                <th className="px-3 py-2.5 text-right font-medium">Workshop hours needed / available</th>
                <th className="px-5 py-2.5 font-medium">Note</th>
              </tr>
            </thead>
            <tbody>
              {plans.map((p) => {
                const load = p.hoursNeeded / p.hoursAvailable
                return (
                  <tr key={p.start} className={cn('border-b border-white/[0.04] last:border-0', p === over && 'bg-bad/[0.06]')} data-tour={p === over ? 'plan-over' : undefined}>
                    <td className="px-5 py-2.5 font-medium">{p.label}</td>
                    <td className="num px-3 py-2.5 text-right">{p.expectedOnHire.toLocaleString('en-IE')}</td>
                    <td className="num px-3 py-2.5 text-right">{p.fleetAvailable.toLocaleString('en-IE')}</td>
                    <td className={cn('num px-3 py-2.5 text-right', p.headroom < 40 ? 'text-warn' : 'text-muted')}>{p.headroom}</td>
                    <td className="num px-3 py-2.5 text-right">{p.techs}</td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center justify-end gap-2">
                        <span className={cn('num', load > 1 ? 'font-semibold text-bad' : load > 0.9 ? 'text-warn' : '')}>
                          {p.hoursNeeded} / {p.hoursAvailable}
                        </span>
                        <span className="h-1.5 w-20 overflow-hidden rounded-full bg-white/[0.08]">
                          <span className={cn('block h-full rounded-full', load > 1 ? 'bg-bad' : load > 0.9 ? 'bg-warn' : 'bg-ok')} style={{ width: `${Math.min(100, load * 100)}%` }} />
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-2.5 text-xs text-muted">{p.leave.length ? `${p.leave.join(', ')} on leave` : p.headroom < 40 ? 'Peak demand' : ''}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {over && (
            <div className="card rounded-xl p-5" data-tour="plan-action">
              <div className="flex items-start gap-3">
                <Avatar name="Declan Furlong" size={36} />
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold">Christmas weeks are over capacity</h3>
                  {applied ? (
                    <p className="mt-1 text-sm leading-6 text-muted">
                      Services due over Christmas are now booked into earlier weeks with room. The weeks of {overWeeks.map((p) => p.label).join(' and ')} are still {excess} hours over: approve overtime for the 3 technicians in, or hold routine services until January.
                    </p>
                  ) : (
                  <p className="mt-1 text-sm leading-6 text-muted">
                    Weeks of {overWeeks.filter((p) => p.start.slice(5, 7) === '12').map((p) => p.label).join(' and ')} need {excess} more hours than the workshop has, with {over.leave.length} technicians on leave and the bank holidays. Bring {moveCount} services due then forward into the weeks of {spare.map((p) => p.label).join(', ')}. Idle vehicles go first so no customer needs a swap.
                  </p>
                  )}
                  {applied ? (
                    <div className="mt-3 flex items-center gap-2 text-sm text-ok">Booked onto the workshop boards.</div>
                  ) : (
                    <Button variant="primary" className="mt-3" onClick={bringForward} disabled={!spare.length} data-tour="plan-apply">
                      Book {moveCount} services earlier <ArrowRight className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}
          <div className="card rounded-xl p-5">
            <h3 className="font-semibold">Likely to run short in December</h3>
            {pressure.length === 0 && <p className="mt-1 text-sm text-muted">No vehicle type runs short at last year's peak.</p>}
            <div className="mt-2 space-y-3">
              {pressure.map((p) => (
                <div key={p.type} className="text-sm">
                  <div className="flex justify-between">
                    <span className="font-medium">{TYPE_LABEL[p.type]}</span>
                    <span className="num text-warn">short {p.short}</span>
                  </div>
                  <div className="text-muted">
                    {p.idleElsewhere} idle in Cork could move to Dublin. {p.dueBack} due back from the workshop. Hold any defleets until January.
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
