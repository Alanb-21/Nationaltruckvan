import { TOUR, getVehicle, useDemo } from '@/store'
import { planBookings } from '@/store/planning'
import { useDriver } from './tourStore'
import { toast } from '@/components/ui'
import { buildComplianceItems } from './items'

export interface TourCtx {
  focus: (selector: string | null) => Promise<void>
  tap: (selector: string, opts?: { pause?: number }) => Promise<void>
  /** show a tap on an element, then run an action directly (for menus that open on pointer-down) */
  press: (selector: string, action: () => void) => Promise<void>
  wait: (ms: number) => Promise<void>
  waitFor: (selector: string, timeout?: number) => Promise<Element | null>
  cancelled: () => boolean
}

export interface TourStep {
  title: string
  body: string
  route: string
  target: string | null
  /** scripted, watchable actions; must be safe to skip */
  run?: (ctx: TourCtx) => Promise<void>
  /** applies the step's end state instantly (used when skipping ahead) */
  ensure?: () => void
}

const tourDefectFeed = () => useDemo.getState().feed.find((f) => f.kind === 'defect' && f.vehicleId === TOUR.driverVehicleId)
const tourJob = () => useDemo.getState().jobs.find((j) => j.vehicleId === TOUR.driverVehicleId && j.source === 'Driver app')
const tourSwap = () => useDemo.getState().swaps.find((s) => s.forVehicleId === TOUR.driverVehicleId)

function ensureDriverReport() {
  if (tourDefectFeed()) return
  useDemo.getState().submitDriverReport({ vehicleId: TOUR.driverVehicleId, driver: TOUR.driverName, item: 'Tail-lift', fault: 'Tail-lift not operating', severity: 'Not safe to drive', photo: true })
  useDriver.getState().set({ screen: 'done', vehicleId: TOUR.driverVehicleId, defect: { item: 'Tail-lift', fault: 'Tail-lift not operating', severity: 'Not safe to drive', photo: true } })
}
function ensureJob() {
  ensureDriverReport()
  if (tourJob()) return
  const f = tourDefectFeed()
  if (f) useDemo.getState().createJobFromFeed(f.id)
}
function ensureDispatch() {
  ensureJob()
  if (tourSwap()) return
  const j = tourJob()
  useDemo.getState().dispatchReplacement(TOUR.driverVehicleId, TOUR.replacementId, { place: TOUR.site, reason: 'Defect', etaMin: 49, jobId: j?.id })
}
function weekItems() {
  return buildComplianceItems().filter((i) => !i.booked && i.days >= 0 && i.days <= 6)
}
function ensureBooked() {
  const items = weekItems()
  if (items.length) useDemo.getState().bookCompliance(planBookings(items))
}
function ensureRecharge() {
  const s = useDemo.getState()
  const r = s.returns.find((x) => x.id === TOUR.returnId)
  if (!r || r.status !== 'Waiting') return
  if (!r.after.length) s.addDamage(r.id, { zone: 'Side panel', side: 'Nearside', type: 'Scuff', severity: 'Minor' })
  useDemo.getState().raiseRecharge(r.id)
}

const WALK = ['tyres-and-wheels', 'lights', 'mirrors-and-glass', 'brakes']
const WALK_AFTER = ['body-and-load-security', 'fluids-and-warnings']

export const STEPS: TourStep[] = [
  {
    title: "Martin's morning",
    body: "What's on the road, what's off, and what needs him, in one screen. Every number comes from the live records.",
    route: '/today',
    target: '[data-tour="stats"]',
    run: async (c) => {
      await c.wait(2600)
      await c.focus('[data-tour="feed"]')
    },
  },
  {
    title: '07:42, a customer yard in Naas',
    body: 'The driver scans the code on the dash of a tail-lift rigid. No login. The walkaround takes under a minute and the tail-lift gets flagged with a photo.',
    route: '/driver',
    target: '[data-tour="phone"]',
    run: async (c) => {
      if (tourDefectFeed()) {
        useDriver.getState().set({ screen: 'done', vehicleId: TOUR.driverVehicleId })
        return
      }
      useDriver.getState().reset()
      await c.wait(900)
      await c.tap('[data-tour="driver-scan"]')
      await c.waitFor('[data-tour="driver-start"]', 5000)
      await c.wait(1300)
      await c.tap('[data-tour="driver-start"]')
      await c.wait(500)
      for (const k of WALK) await c.tap(`[data-tour="walk-${k}-ok"]`, { pause: 380 })
      await c.tap('[data-tour="walk-tail-lift-defect"]')
      await c.waitFor('[data-tour="fault-tail-lift-not-operating"]')
      await c.tap('[data-tour="fault-tail-lift-not-operating"]')
      await c.tap('[data-tour="sev-not-safe-to-drive"]')
      await c.tap('[data-tour="add-photo"]')
      await c.waitFor('[data-tour="shutter"]')
      await c.wait(500)
      await c.tap('[data-tour="shutter"]')
      await c.waitFor('[data-tour="defect-save"]')
      await c.wait(700)
      await c.tap('[data-tour="defect-save"]')
      await c.waitFor('[data-tour="walk-body-and-load-security-ok"]')
      for (const k of WALK_AFTER) await c.tap(`[data-tour="walk-${k}-ok"]`, { pause: 380 })
      await c.tap('[data-tour="driver-submit"]')
      await c.wait(1800)
    },
    ensure: ensureDriverReport,
  },
  {
    title: 'It lands live',
    body: "The report is at the top of Martin's feed before the driver has left the yard. One tap turns it into a workshop job.",
    route: '/today',
    target: '[data-tour="feed-first"]',
    run: async (c) => {
      ensureDriverReport()
      if (tourJob()) return
      await c.wait(2200)
      await c.tap('[data-tour="feed-first-action"]')
      await c.focus('[data-tour="stats"]')
      await c.wait(600)
    },
    ensure: ensureJob,
  },
  {
    title: 'Bay, technician and a replacement',
    body: 'The job is on the Dublin board with a bay and a tail-lift technician. A matching tail-lift rigid at Ballycoolin is suggested. Dispatch.',
    route: '/workshop?depot=Dublin',
    target: '[data-tour="new-job"]',
    run: async (c) => {
      ensureJob()
      if (tourSwap()) return
      await c.waitFor('[data-tour="dispatch"]')
      await c.wait(2400)
      await c.tap('[data-tour="dispatch"]')
      await c.wait(800)
    },
    ensure: ensureDispatch,
  },
  {
    title: 'The customer already knows',
    body: 'Slaney Pharma Logistics see the replacement on its way with an ETA. Nobody had to pick up the phone.',
    route: '/portal',
    target: '[data-tour="portal-notices"]',
    run: async () => {
      ensureDispatch()
    },
  },
  {
    title: 'Everything due, booked in one go',
    body: 'All compliance due in the next 30 days, traffic-lit by week. Select the week, Book all: slots across both depots and a replacement matched to each.',
    route: '/compliance',
    target: '[data-tour="bucket-this-week"]',
    run: async (c) => {
      if (!weekItems().length) {
        await c.focus('[data-tour="radar-counts"]')
        return
      }
      await c.wait(2000)
      await c.tap('[data-tour="bucket-this-week"] [role="checkbox"]')
      await c.wait(900)
      await c.tap('[data-tour="book-all"]')
      await c.waitFor('[data-tour="plan-list"]')
      await c.focus('[data-sheet]')
      await c.wait(3200)
      await c.tap('[data-tour="confirm-booking"]')
      await c.wait(700)
      await c.focus('[data-tour="radar-counts"]')
    },
    ensure: ensureBooked,
  },
  {
    title: "What's off the road, and when it's back",
    body: 'Two breakdowns in progress and every VOR vehicle with its reason, days off road and ETA back.',
    route: '/live',
    target: '[data-tour="map"]',
    run: async (c) => {
      await c.wait(2600)
      await c.focus('[data-tour="vor-list"]')
    },
  },
  {
    title: 'Damage that reaches the invoice',
    body: 'A van comes back. Before and after side by side. Mark a scuff on the nearside panel and the recharge is raised and queued for invoicing.',
    route: `/returns/${TOUR.returnId}`,
    target: '[data-tour="diagrams"]',
    run: async (c) => {
      const r = useDemo.getState().returns.find((x) => x.id === TOUR.returnId)
      if (!r || r.status !== 'Waiting') {
        await c.focus('[data-tour="recharge"]')
        return
      }
      await c.wait(1800)
      await c.tap('[data-tour="zone-side-panel"]')
      await c.waitFor('[data-tour="add-damage"]')
      await c.tap('[data-tour="dtype-scuff"]')
      await c.tap('[data-tour="add-damage"]')
      await c.focus('[data-tour="recharge"]')
      await c.wait(2000)
      await c.tap('[data-tour="raise-recharge"]')
      await c.wait(600)
    },
    ensure: ensureRecharge,
  },
  {
    title: 'How the fleet is really working',
    body: 'Downtime, on-time compliance, recharges recovered, utilisation by type and the defleet candidates.',
    route: '/insights',
    target: '[data-tour="insight-kpis"]',
    run: async (c) => {
      await c.wait(2400)
      await c.focus('[data-tour="chart-util"]')
    },
  },
  {
    title: 'One system for the whole fleet operation, built around how National already works.',
    body: '',
    route: '/today',
    target: null,
  },
]

export { getVehicle }

/* ---------- Martin's walkthrough: a day with the layer on top of Keyloop ---------- */
const yardCase = () => `billing:${TOUR.yardOnRentId}`
const galwayCase = () => `billing:${TOUR.keyloopDemoId}`
function ensureYardDone() {
  const s = useDemo.getState()
  if (!s.resolutions[yardCase()]) s.resolveCase('billing', TOUR.yardOnRentId, 'Aoife Kinsella')
}
function ensureJobCardInKeyloop() {
  ensureYardDone()
  const s = useDemo.getState()
  const hasJob = s.jobs.some((j) => j.vehicleId === TOUR.keyloopDemoId)
  if (!hasJob && !s.pending.some((p) => p.vehicleId === TOUR.keyloopDemoId)) s.simulateKeyloopJobCard(TOUR.keyloopDemoId)
}
function ensureImported() {
  ensureJobCardInKeyloop()
  if (useDemo.getState().imports === 0) useDemo.getState().runImport()
}
function ensurePhase2Fix() {
  ensureImported()
  const s = useDemo.getState()
  if (s.connection !== 'api') s.setConnection('api')
  if (useDemo.getState().resolutions[galwayCase()]?.status !== 'verified') useDemo.getState().resolveCase('billing', TOUR.keyloopDemoId, 'Aoife Kinsella')
}

export const STEPS_VOR: TourStep[] = [
  {
    title: '05:45: last night’s Keyloop data is in',
    body: 'Phase 1 runs on reports Keyloop already produces, exported each morning. Every vehicle is matched across Rental, Workshop, Parts and Lease, and checked against telematics.',
    route: '/availability',
    target: '[data-tour="connection"]',
    run: async (c) => {
      await c.wait(2600)
      await c.focus('[data-tour="sync-log"]')
      await c.wait(1500)
    },
  },
  {
    title: '08:00: the morning check',
    body: 'Off road for a fault, waiting on parts, and idle with no agreement or booking. Every number has a written definition, so everyone counts the same way.',
    route: '/availability',
    target: '[data-tour="avail-tiles"]',
    run: async (c) => {
      await c.wait(1600)
      await c.tap('[data-tour="defs-toggle"]')
      await c.focus('[data-tour="defs"]')
      await c.wait(3200)
      await c.tap('[data-tour="defs-toggle"]')
      await c.focus('[data-tour="avail-tiles"]')
    },
  },
  {
    title: 'Why it is off, and when it is back',
    body: 'This fridge rigid is waiting on a compressor. The PO, the supplier and both ETA changes come from Keyloop Parts. Expected back is the part date plus the labour left on the job card. The customer already has a replacement.',
    route: '/availability',
    target: '[data-tour="avail-list"]',
    run: async (c) => {
      await c.wait(1400)
      await c.tap('[data-tour="avail-parts-row"]')
      await c.focus('[data-tour="offroad-detail"]')
      await c.wait(1200)
    },
  },
  {
    title: 'Idle, and what is stopping it',
    body: 'Idle means no agreement and no booking in the next 7 days, so vehicles booked out this week are not counted. The rest are split by what is holding them: ready, valet, PDI, damage or a defleet decision.',
    route: '/availability',
    target: '[data-tour="avail-list"]',
    run: async (c) => {
      await c.wait(1000)
      await c.tap('[data-tour="avail-tab-idle"]')
      await c.focus('[data-tour="idle-classes"]')
      await c.wait(1500)
      await c.focus('[data-tour="avail-list"]')
    },
  },
  {
    title: 'A van that came back 71 days ago',
    body: 'Keyloop still has it on rent. Telematics shows it parked in the Ballycoolin yard since September with no mileage, and the yard check saw it this week. It has been billed through two invoice runs, and the next run is close.',
    route: `/reconcile?case=billing:${TOUR.yardOnRentId}`,
    target: '[data-tour="case-evidence"]',
    run: async (c) => {
      await c.wait(3000)
    },
  },
  {
    title: 'The hire desk fixes it in Keyloop',
    body: 'The steps are written out: check it in with the telematics date and mileage, close the agreement, credit the days. Aoife ticks done. Tomorrow’s import confirms it in Keyloop, or the case comes back.',
    route: `/reconcile?case=billing:${TOUR.yardOnRentId}`,
    target: '[data-tour="case-steps"]',
    run: async (c) => {
      if (useDemo.getState().resolutions[yardCase()]) return
      await c.wait(2800)
      await c.tap('[data-tour="case-done"]')
      await c.wait(1400)
    },
    ensure: ensureYardDone,
  },
  {
    title: 'The workshop opens a job card in Keyloop',
    body: 'This van has been off road at a Galway dealer for two days with no job card, still on rent. When the workshop opens one in Keyloop, Phase 1 picks it up at the next import and gives the hire desk a task to move the agreement.',
    route: `/fleet/${TOUR.keyloopDemoId}`,
    target: '[data-tour="keyloop-panel"]',
    run: async (c) => {
      const s = useDemo.getState()
      if (s.jobs.some((j) => j.vehicleId === TOUR.keyloopDemoId) || s.pending.some((p) => p.vehicleId === TOUR.keyloopDemoId)) return
      await c.wait(2600)
      await c.tap('[data-tour="open-job-card"]')
      await c.wait(1200)
      await c.focus('[data-tour="keyloop-panel"]')
    },
    ensure: ensureJobCardInKeyloop,
  },
  {
    title: 'Next morning: the import checks the work',
    body: 'The overnight import confirms Aoife’s fix in Keyloop, so that case closes. The new job card arrives, and the Galway van moves onto the hire desk’s list to change the agreement. Here is each person’s list.',
    route: '/reconcile',
    target: '[data-tour="connection"]',
    run: async (c) => {
      if (useDemo.getState().imports === 0) {
        await c.wait(1800)
        await c.press('[data-tour="connection"]', () => {
          const r = useDemo.getState().runImport()
          toast(`Overnight import: ${r.verified} fix confirmed in Keyloop, ${r.changes} new job card`)
        })
        await c.wait(1200)
      }
      await c.tap('[data-tour="rec-by-person"]')
      await c.focus('[data-tour="rec-people"]')
      await c.wait(1200)
    },
    ensure: ensureImported,
  },
  {
    title: 'Phase 2: no task needed',
    body: 'Switch the demo to Phase 2. With API access the same case is handled for you: approve it and the agreement moves to a maintenance agreement in Keyloop, logged with who approved it and when.',
    route: `/reconcile?case=billing:${TOUR.keyloopDemoId}`,
    target: '[data-tour="case-steps"]',
    run: async (c) => {
      if (useDemo.getState().resolutions[galwayCase()]?.status === 'verified') return
      if (useDemo.getState().connection !== 'api') {
        await c.wait(1600)
        await c.press('[data-tour="connection"]', () => {
          useDemo.getState().setConnection('api')
          toast('Phase 2: Keyloop API, live with write-back')
        })
        await c.wait(1200)
      }
      await c.focus('[data-tour="case-steps"]')
      await c.wait(2400)
      await c.tap('[data-tour="case-done"]')
      await c.wait(700)
      await c.focus('[data-tour="rec-verified"]')
    },
    ensure: ensurePhase2Fix,
  },
  {
    title: 'Every vehicle’s story in one place',
    body: 'Rental, Workshop, Parts, telematics and what the layer did, on one timeline. This is the record that settles a dispute months later.',
    route: `/fleet/${TOUR.keyloopDemoId}`,
    target: '[data-tour="vehicle-timeline"]',
    run: async (c) => {
      await c.wait(3000)
    },
  },
  {
    title: 'Plan the next 8 weeks',
    body: 'Last year says December is the peak, and six technicians are off over Christmas. The plan shows the weeks that will not fit and books the services due then into earlier weeks with room, idle vehicles first.',
    route: '/availability',
    target: '[data-tour="plan"]',
    run: async (c) => {
      if (useDemo.getState().plannedApplied.length) return
      await c.wait(2400)
      await c.focus('[data-tour="plan-action"]')
      await c.wait(1600)
      await c.tap('[data-tour="plan-apply"]')
      await c.wait(900)
      await c.focus('[data-tour="plan"]')
    },
  },
  {
    title: 'How it connects to Keyloop',
    body: 'Phase 1 runs on the reports you already export, with nothing changed in Keyloop. Phase 2 adds live reads and write-back once API access is agreed. The screens and the routine stay the same.',
    route: '/how-it-works',
    target: '[data-tour="how-day"]',
    run: async (c) => {
      await c.wait(3000)
      await c.focus('[data-tour="how-phases"]')
    },
  },
  {
    title: 'Every vehicle accounted for, every morning.',
    body: 'On top of Keyloop, built around how National already works.',
    route: '/availability',
    target: null,
  },
]
