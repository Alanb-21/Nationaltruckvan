import * as Popover from '@radix-ui/react-dropdown-menu'
import { CloudDownload, Database, Zap } from 'lucide-react'
import { Button, Segmented, toast } from '@/components/ui'
import { useDemo } from '@/store'
import { cn } from '@/lib/format'
import { fmtTime } from '@/lib/time'

/** Shows how the layer is connected to Keyloop, and lets the presenter switch phase or run the overnight import. */
export function ConnectionControl() {
  const connection = useDemo((s) => s.connection)
  const lastImport = useDemo((s) => s.lastImport)
  const pending = useDemo((s) => s.pending)
  const resolutions = useDemo((s) => s.resolutions)
  const awaiting = Object.values(resolutions).filter((r) => r.status === 'done').length
  const waiting = pending.length + awaiting
  return (
    <Popover.Root modal={false}>
      <Popover.Trigger asChild>
        <button className="focus-ring flex h-9 items-center gap-2 rounded-[12px] bg-white/[0.06] px-3 text-sm ring-1 ring-inset ring-white/[0.06] hover:bg-white/[0.09]" data-tour="connection">
          {connection === 'api' ? <Zap className="h-4 w-4 text-ok" /> : <Database className="h-4 w-4 text-muted" />}
          <span className="hidden text-muted xl:inline">Keyloop:</span>
          <span className="font-medium">{connection === 'api' ? 'Live API' : `Export, ${fmtTime(lastImport)}`}</span>
          {connection === 'export' && waiting > 0 && <span className="num rounded-full bg-accent px-1.5 text-2xs font-semibold leading-5 text-accent-ink">{waiting}</span>}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={10} className="glass-strong z-[70] w-[340px] rounded-xl p-4 text-sm">
          <div className="mb-1 font-semibold">How this demo is connected</div>
          <p className="mb-3 text-muted">Switch to show what changes between the two phases.</p>
          <Segmented
            layoutId="conn"
            value={connection}
            onChange={(c) => {
              useDemo.getState().setConnection(c)
              toast(c === 'api' ? 'Phase 2: Keyloop API, live with write-back' : 'Phase 1: nightly export')
            }}
            options={[
              { value: 'export', label: 'Phase 1: export', tour: 'conn-export' },
              { value: 'api', label: 'Phase 2: API', tour: 'conn-api' },
            ]}
            className="w-full [&>button]:flex-1"
          />
          <div className={cn('mt-3 rounded-lg p-3 text-xs leading-5', connection === 'api' ? 'bg-ok/10 text-ok' : 'bg-white/[0.05] text-muted')}>
            {connection === 'api'
              ? 'Reads Keyloop every 15 minutes. Approved fixes are written back to Keyloop straight away and logged.'
              : `Reads the reports exported from Keyloop at 05:45 each morning. Fixes go to the right person as tasks with the steps to do in Keyloop. The next import confirms they were done. Last import ${fmtTime(lastImport)}.`}
          </div>
          {connection === 'export' && (
            <>
              <div className="mt-3 text-xs text-muted">
                Waiting for the next import: {awaiting} fix{awaiting === 1 ? '' : 'es'} marked done, {pending.length} change{pending.length === 1 ? '' : 's'} made in Keyloop today.
              </div>
              <Button
                className="mt-3 w-full"
                variant="primary"
                data-tour="run-import"
                onClick={() => {
                  const r = useDemo.getState().runImport()
                  toast(`Import complete: ${r.verified} fixes confirmed${r.changes ? `, ${r.changes} job cards picked up` : ''}`)
                }}
              >
                <CloudDownload className="h-4 w-4" /> Simulate tonight's import
              </Button>
            </>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
