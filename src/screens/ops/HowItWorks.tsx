import { ArrowRight, Database, RefreshCw, Server, ShieldCheck, Workflow } from 'lucide-react'
import { PageHeader, Pill } from '@/components/ui'
import { cn } from '@/lib/format'

const MODULES = [
  ['Rental', 'Agreements, on rent, off hire'],
  ['Workshop', 'Job cards, labour, status'],
  ['Lease', 'Contract hire, service schedule'],
  ['Parts', 'Orders, suppliers, ETAs'],
  ['CRM', 'Customers and contacts'],
  ['Accounts', 'Ledgers and invoicing'],
] as const

const ROUTES = [
  { name: 'Nightly export', lag: 'One day behind', body: 'A small agent on your server exports the Keyloop reports you already run and sends them each night. Nothing changes inside Keyloop. Fixes become one-click tasks for the hire desk.', start: 'Can start in days' },
  { name: 'Keyloop API', lag: 'Live', body: 'Reads and writes through Keyloop directly, so a job card can move the rental record on its own. Access is arranged through your Keyloop account lead.', start: 'Depends on Keyloop access' },
  { name: 'Snowflake sync', lag: 'Near live', body: 'Keyloop data is copied into a Snowflake warehouse on a schedule and the layer reads from there. More set-up, and useful if the group wants reporting across companies.', start: 'Larger project' },
]

const STEPS = [
  ['Job card opened', 'In Keyloop Workshop, or from the workshop board here.'],
  ['The layer sees it', 'Matched to the vehicle, its agreement and its customer.'],
  ['Rental record moves', 'Agreement moved to a maintenance agreement. Billing stops from that minute.'],
  ['Everyone knows', 'A replacement is matched and the customer is told. No spreadsheet, no dispute in three months.'],
]

export default function HowItWorks() {
  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 md:px-8 md:py-8">
      <PageHeader title="How it works" sub="Keyloop stays the system of record. This layer sits on top, joins up its modules and does the checking." />

      <section className="card rounded-xl p-5 md:p-6" data-tour="how-diagram">
        <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-[1fr_auto_1.15fr_auto_1fr]">
          <div>
            <div className="mb-3 flex items-center gap-2 font-semibold">
              <Server className="h-4 w-4 text-muted" /> Keyloop, on your servers
            </div>
            <div className="grid grid-cols-2 gap-2">
              {MODULES.map(([m, d]) => (
                <div key={m} className="rounded-lg bg-white/[0.04] p-2.5 ring-1 ring-inset ring-white/[0.06]">
                  <div className="text-sm font-medium">{m}</div>
                  <div className="text-xs leading-4 text-faint">{d}</div>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted">Today these modules do not talk to each other.</p>
          </div>
          <ArrowRight className="mx-auto hidden h-5 w-5 self-center text-faint lg:block" />
          <div className="rounded-xl bg-accent/[0.06] p-4 ring-1 ring-inset ring-accent/25">
            <div className="mb-3 flex items-center gap-2 font-semibold">
              <Workflow className="h-4 w-4 text-accent" /> The layer
            </div>
            <ul className="space-y-2 text-sm">
              <li className="flex gap-2"><span className="text-accent">1</span> Matches every vehicle across Rental, Workshop, Lease and Parts</li>
              <li className="flex gap-2"><span className="text-accent">2</span> Runs the reconciliation checks every 15 minutes</li>
              <li className="flex gap-2"><span className="text-accent">3</span> Writes fixes back, or hands them to the right person</li>
              <li className="flex gap-2"><span className="text-accent">4</span> Keeps the history, so seasonal patterns build up month by month</li>
            </ul>
          </div>
          <ArrowRight className="mx-auto hidden h-5 w-5 self-center text-faint lg:block" />
          <div>
            <div className="mb-3 flex items-center gap-2 font-semibold">
              <Database className="h-4 w-4 text-muted" /> What your team uses
            </div>
            <div className="flex flex-wrap gap-2">
              {['Fleet availability', 'Reconcile', 'Workshop board', 'Live map', 'Driver walkaround', 'Customer portal'].map((x) => (
                <Pill key={x}>{x}</Pill>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mt-6" data-tour="how-routes">
        <h2 className="mb-1 text-lg font-semibold">Three ways to connect to Keyloop</h2>
        <p className="mb-3 text-sm text-muted">Start simple and move up when it is worth it. The screens stay the same.</p>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {ROUTES.map((r, i) => (
            <div key={r.name} className={cn('card rounded-xl p-5', i === 0 && 'ring-1 ring-inset ring-accent/30')}>
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">{r.name}</h3>
                <Pill tone={i === 1 ? 'ok' : 'neutral'}>{r.lag}</Pill>
              </div>
              <p className="mt-2 text-sm leading-6 text-muted">{r.body}</p>
              <div className="mt-3 text-xs text-faint">{r.start}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-6 card rounded-xl p-5 md:p-6">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">
          <RefreshCw className="h-4 w-4 text-muted" /> When a job card opens
        </h2>
        <ol className="grid grid-cols-1 gap-3 md:grid-cols-4">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="rounded-xl bg-white/[0.035] p-4">
              <div className="text-xs font-semibold text-accent">Step {i + 1}</div>
              <div className="mt-1 font-medium">{t}</div>
              <div className="mt-1 text-sm text-muted">{d}</div>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="card rounded-xl p-5">
          <h3 className="flex items-center gap-2 font-semibold">
            <ShieldCheck className="h-4 w-4 text-muted" /> Your data
          </h3>
          <p className="mt-2 text-sm leading-6 text-muted">Keyloop stays on your servers. The layer reads what it needs and only writes the changes you approve. Where the data is held is agreed before anything connects.</p>
        </div>
        <div className="card rounded-xl p-5">
          <h3 className="font-semibold">About this demo</h3>
          <p className="mt-2 text-sm leading-6 text-muted">It runs on made-up records shaped like your fleet: 1,312 vehicles across Ballycoolin and Douglas. Every number is worked out from those records. Nothing is connected to Keyloop yet.</p>
        </div>
      </section>
    </div>
  )
}
