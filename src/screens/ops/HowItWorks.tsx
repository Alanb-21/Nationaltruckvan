import { ArrowRight, Check, Clock3, Database, GitMerge, Server, ShieldCheck, Workflow, X, Zap } from 'lucide-react'
import { PageHeader, Pill } from '@/components/ui'
import { cn } from '@/lib/format'

const READS: [string, string, string, string, string][] = [
  ['Keyloop Rental', 'Open agreements, check-outs and check-ins, reservations', 'Agreement no., registration, customer, status, out and in dates, mileage', 'Nightly', 'Every 15 min'],
  ['Keyloop Workshop', 'Work in progress and job cards', 'Job no., registration, status, opened, labour booked and left, account', 'Nightly', 'Every 15 min'],
  ['Keyloop Parts', 'Open purchase orders and back orders', 'PO no., job no., part, supplier, ordered, promised date', 'Nightly', 'Every 15 min'],
  ['Keyloop Lease', 'Contracts and the service schedule', 'Contract no., registration, service due date and km, inspection dates', 'Nightly', 'Hourly'],
  ['Vehicle master', 'The fleet list', 'Registration, VIN, type, depot, status, defleet flag', 'Nightly', 'Hourly'],
  ['Telematics', 'Tracker feed (not Keyloop)', 'Location, geofence, ignition, odometer', 'Every 15 min', 'Every 15 min'],
]

const DAY: [string, string, string][] = [
  ['05:45', 'Import lands', 'Keyloop reports export on your server and arrive. Telematics is already current.'],
  ['06:00', 'Checks run', 'Every vehicle is matched across modules. Mismatches become cases with evidence and an owner.'],
  ['07:30', 'Lists go out', 'Hire desk, each workshop manager and Martin get their list, here or by email.'],
  ['08:00', 'Morning check', 'Ten minutes on Availability: what is off road, what is idle, what changed overnight.'],
  ['All day', 'Cases worked', 'Phase 1: people fix them in Keyloop and tick done. Phase 2: approved fixes are written back as they happen.'],
  ['16:30', 'ETAs updated', 'Workshop updates parts and labour in Keyloop. Tomorrow’s expected-back dates follow.'],
  ['Next 05:45', 'Verified', 'The import confirms each fix in Keyloop. Anything not done comes back, a day older.'],
]

const PHASES: [string, string, string][] = [
  ['How fresh the data is', 'This morning’s 05:45 import', 'Within 15 minutes'],
  ['Job card opened, agreement still on rent', 'Caught next morning, hire desk task with the steps', 'Agreement moved to maintenance automatically'],
  ['Vehicle back in the yard, still billing', 'Caught next morning, hire desk task with the steps', 'Flagged within 15 minutes, closed on approval'],
  ['Parts ETA moves', 'Expected-back date updates next morning', 'Updates as soon as the supplier date changes'],
  ['Changes in Keyloop', 'None. People make them, the import checks them', 'Approved fixes written back and logged'],
  ['Keyloop access needed', 'The reports you already run, exported nightly', 'API access through your Keyloop account lead'],
]

const ROLLOUT: [string, string][] = [
  ['Weeks 1 and 2', 'Process audit with your team. Set up the nightly export. Agree how each mismatch should be fixed.'],
  ['Weeks 3 and 4', 'Checks run on your real data alongside the Google Sheet, so both can be compared.'],
  ['Month 2', 'The sheet is retired. Morning check becomes the routine. Seasonal history starts building.'],
  ['When API access is agreed', 'Phase 2: live reads and write-back. Screens and routines stay the same.'],
]

export default function HowItWorks() {
  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 md:px-8 md:py-8">
      <PageHeader title="How it works" sub="Keyloop stays the system of record. This layer reads it, joins up its modules, checks it against the yard and keeps it straight." />

      <section className="card rounded-xl p-5 md:p-6" data-tour="how-diagram">
        <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-[1fr_auto_1.15fr_auto_1fr]">
          <div>
            <div className="mb-3 flex items-center gap-2 font-semibold">
              <Server className="h-4 w-4 text-muted" /> Keyloop, on your servers
            </div>
            <div className="grid grid-cols-2 gap-2">
              {['Rental', 'Workshop', 'Parts', 'Lease', 'CRM', 'Accounts'].map((m) => (
                <div key={m} className="rounded-lg bg-white/[0.04] px-2.5 py-2 text-sm ring-1 ring-inset ring-white/[0.06]">
                  {m}
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted">Plus the telematics feed. Today the modules do not talk to each other.</p>
          </div>
          <ArrowRight className="mx-auto hidden h-5 w-5 self-center text-faint lg:block" />
          <div className="rounded-xl bg-accent/[0.06] p-4 ring-1 ring-inset ring-accent/25">
            <div className="mb-3 flex items-center gap-2 font-semibold">
              <Workflow className="h-4 w-4 text-accent" /> The layer
            </div>
            <ul className="space-y-2 text-sm">
              <li className="flex gap-2"><span className="text-accent">1</span> Matches every vehicle across modules and telematics</li>
              <li className="flex gap-2"><span className="text-accent">2</span> Runs the checks your team does in Google Sheets</li>
              <li className="flex gap-2"><span className="text-accent">3</span> Turns each mismatch into a case with evidence and an owner</li>
              <li className="flex gap-2"><span className="text-accent">4</span> Confirms the fix in Keyloop, or writes it back in Phase 2</li>
              <li className="flex gap-2"><span className="text-accent">5</span> Keeps the history, so seasonal patterns build up</li>
            </ul>
          </div>
          <ArrowRight className="mx-auto hidden h-5 w-5 self-center text-faint lg:block" />
          <div>
            <div className="mb-3 flex items-center gap-2 font-semibold">
              <Database className="h-4 w-4 text-muted" /> What your team uses
            </div>
            <div className="flex flex-wrap gap-2">
              {['Availability', 'Reconcile', 'Vehicle timeline', '8-week plan', 'Workshop board', 'Driver walkaround', 'Customer portal'].map((x) => (
                <Pill key={x}>{x}</Pill>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mt-6" data-tour="how-reads">
        <h2 className="mb-1 text-lg font-semibold">What it reads</h2>
        <p className="mb-3 text-sm text-muted">Only what the checks need. Rates and ledgers are not read.</p>
        <div className="card overflow-x-auto rounded-xl">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="label border-b border-white/[0.06] text-left">
                <th className="px-5 py-2.5 font-medium">Source</th>
                <th className="px-3 py-2.5 font-medium">Report</th>
                <th className="px-3 py-2.5 font-medium">Fields used</th>
                <th className="px-3 py-2.5 font-medium">Phase 1</th>
                <th className="px-5 py-2.5 font-medium">Phase 2</th>
              </tr>
            </thead>
            <tbody>
              {READS.map(([m, r, f, p1, p2]) => (
                <tr key={m} className="border-b border-white/[0.04] last:border-0 align-top">
                  <td className="px-5 py-3 font-medium">{m}</td>
                  <td className="px-3 py-3 text-muted">{r}</td>
                  <td className="px-3 py-3 text-muted">{f}</td>
                  <td className="whitespace-nowrap px-3 py-3">{p1}</td>
                  <td className="whitespace-nowrap px-5 py-3">{p2}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-6 card rounded-xl p-5 md:p-6">
        <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold">
          <GitMerge className="h-4 w-4 text-muted" /> How records are matched
        </h2>
        <ol className="grid grid-cols-1 gap-3 text-sm md:grid-cols-4">
          {[
            ['Registration', 'Cleaned of spaces and dashes, then matched across every module.'],
            ['Document numbers', 'Agreement, job card and PO numbers tie each record to the right event.'],
            ['VIN as back-up', 'Used where a vehicle was re-registered or a reg was keyed wrong.'],
            ['Never guessed', 'If two records conflict, it becomes a case for a person. It is not fixed silently.'],
          ].map(([t, d], i) => (
            <li key={t} className="rounded-xl bg-white/[0.035] p-4">
              <div className="text-xs font-semibold text-accent">{i + 1}</div>
              <div className="mt-1 font-medium">{t}</div>
              <div className="mt-1 text-muted">{d}</div>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-6 card rounded-xl p-5 md:p-6" data-tour="how-day">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">
          <Clock3 className="h-4 w-4 text-muted" /> A day with the layer
        </h2>
        <ol className="relative ml-1">
          {DAY.map(([t, h, d], i) => (
            <li key={t} className="relative grid grid-cols-[86px_1fr] gap-3 pb-4 last:pb-0">
              {i < DAY.length - 1 && <span className="absolute left-[103px] top-5 h-full w-px bg-white/[0.08]" />}
              <span className="num pt-0.5 text-sm text-muted">{t}</span>
              <div className="relative pl-6">
                <span className="absolute left-0 top-1.5 h-[11px] w-[11px] rounded-full bg-accent ring-2 ring-surface" />
                <div className="font-medium">{h}</div>
                <div className="text-sm text-muted">{d}</div>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-6" data-tour="how-phases">
        <h2 className="mb-1 text-lg font-semibold">Phase 1 and Phase 2</h2>
        <p className="mb-3 text-sm text-muted">Phase 1 works on day one with nothing changed in Keyloop. Phase 2 adds live reads and write-back. Use the Keyloop button at the top to switch the demo between them.</p>
        <div className="card overflow-x-auto rounded-xl">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="label border-b border-white/[0.06] text-left">
                <th className="px-5 py-2.5 font-medium" />
                <th className="px-3 py-2.5 font-medium">Phase 1: nightly export</th>
                <th className="px-5 py-2.5 font-medium">Phase 2: Keyloop API</th>
              </tr>
            </thead>
            <tbody>
              {PHASES.map(([k, a, b]) => (
                <tr key={k} className="border-b border-white/[0.04] last:border-0 align-top">
                  <td className="px-5 py-3 font-medium">{k}</td>
                  <td className="px-3 py-3 text-muted">{a}</td>
                  <td className="px-5 py-3">
                    <span className="flex gap-2">
                      <Zap className="mt-0.5 h-4 w-4 shrink-0 text-ok" />
                      {b}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-faint">A Snowflake sync is a third option if the group wants reporting across all its companies. It behaves like Phase 2 for these screens.</p>
      </section>

      <section className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-[1.3fr_1fr]">
        <div className="card rounded-xl p-5" data-tour="how-rollout">
          <h2 className="mb-3 text-lg font-semibold">Proposed rollout</h2>
          <ol className="space-y-3">
            {ROLLOUT.map(([t, d], i) => (
              <li key={t} className="flex gap-3 text-sm">
                <span className={cn('mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-2xs font-semibold', i < 3 ? 'bg-accent text-accent-ink' : 'bg-white/[0.08] text-muted')}>{i + 1}</span>
                <div>
                  <div className="font-medium">{t}</div>
                  <div className="text-muted">{d}</div>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="space-y-4">
          <div className="card rounded-xl p-5">
            <h3 className="flex items-center gap-2 font-semibold">
              <ShieldCheck className="h-4 w-4 text-muted" /> Your data
            </h3>
            <p className="mt-2 text-sm leading-6 text-muted">Keyloop stays on your servers. The export agent only reads. In Phase 2 nothing is written without an approval rule your team sets. Where the data is held is agreed before anything connects.</p>
          </div>
          <div className="card rounded-xl p-5">
            <h3 className="font-semibold">About this demo</h3>
            <ul className="mt-2 space-y-1.5 text-sm text-muted">
              <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-ok" /> Every screen and button works, and changes carry across screens</li>
              <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-ok" /> Numbers are worked out from 1,312 made-up vehicles shaped like your fleet</li>
              <li className="flex gap-2"><X className="mt-0.5 h-4 w-4 shrink-0 text-faint" /> Not connected to Keyloop or telematics yet</li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  )
}
