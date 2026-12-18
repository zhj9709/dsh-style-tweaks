/**
 * dsh-style-tweaks - project-running-indicator tweak.
 *
 * Renders the host's own `StateDot` in two places in the sidebar so work in
 * flight stays visible:
 *
 *   - on the right side of every project directory header row, so a busy
 *     conversation stays visible even when its group is collapsed;
 *   - in the leading slot of a session row that holds a live background job.
 *
 * ## Data sources
 *
 *   - `ctx.get('sessions').list` - snapshot store of `SessionSummary`s
 *     (`byId[id].running`, parent/origin lineage) and `ids`;
 *   - `ctx.get('workspaces').list` - `WorkspaceSnapshot.items`, each
 *     `WorkspaceView.sessionIds` mapping sessions to directories;
 *   - `ctx.get('jobs')` - the public client job service (`state.rows` keyed by
 *     session id, plus reference-counted `watchRows(sessionId)`).
 *
 * A session is busy when its own agent is running, when it owns a live
 * background job (`running` / `stopping`), or when a running subagent sits
 * below it in the lineage. The job rosters are watched for the sessions the
 * sidebar can currently show; when the jobs service is absent (older or
 * reduced hosts) the tweak still lights running turns and subagents.
 *
 * ## Rendering
 *
 * Group header rows have no plugin slot, so the dot is mounted into the row
 * with a `react-dom/client` root per decorated row. Session rows use the
 * host's `sidebar.session.row.leading` list slot: the host renders that seat
 * only while the row's own status dot is idle, so the two never double up,
 * and the slot occupant subscribes to `ctx.jobs` by session id.
 *
 * Every ongoing `StateDot` in the app is redrawn as the eight-spoke spinner
 * (lucide `loader`, constant 1s revolution), unconditionally - independent of
 * the reduced-motion preference - because a frozen ring cannot say "work in
 * flight". The CSS covers both host generations: the legacy `svg` with
 * `spinnerMotion` and the 0.3.0 span/`spinnerRotor` loader.
 */

import { createElement, useMemo, useSyncExternalStore, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { StateDot } from '@deepseek-ai/dsh-client-ui-primitives'
import type {} from '@deepseek-ai/dsh-api-session-controller/client'
import type {} from '@deepseek-ai/dsh-api-workspace-controller/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-workspace/client'
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import { touchesScope } from '../mutation-scope.ts'
import { claimStyleNode, releaseStyleNode } from '../style-node.ts'

/** Structural view of the app's session-list snapshot store (read face only). */
interface SnapshotStoreLike<S> {
  getSnapshot(): S
  subscribe(listener: () => void): () => void
}

/** Fields of `SessionSummary` the lineage/status walk needs. */
interface SessionSummaryLike {
  readonly id: string
  readonly running: boolean
  readonly blank: boolean
  readonly parentId?: string | undefined
  readonly origin?: 'subagent' | undefined
}

interface SessionListStateLike {
  /** Host-list order; breadcrumb-only subagent rows are excluded. */
  readonly ids: readonly string[]
  readonly byId: Readonly<Record<string, SessionSummaryLike | undefined>>
}

/** Fields of `JobView` the live-job check needs. */
interface JobViewLike {
  readonly status: 'running' | 'stopping' | 'completed' | 'killed' | 'failed'
}

/** The client jobs snapshot face this tweak reads. */
interface JobsSnapshotLike {
  readonly rows: Readonly<Record<string, readonly JobViewLike[] | undefined>>
}

/** Structural face of `ctx.jobs` (optional on older hosts). */
interface JobsServiceLike {
  readonly state: SnapshotStoreLike<JobsSnapshotLike>
  watchRows(sessionId: string): () => void
}

/** Fields of `WorkspaceView` the membership mapping needs. */
interface WorkspaceViewLike {
  readonly workspaceId: string
  readonly sessionIds: readonly string[]
}

interface WorkspaceSnapshotLike {
  readonly items: readonly WorkspaceViewLike[]
  readonly archivedSessionIds: readonly string[]
}

/** Which rows must currently show a dot. */
interface BusyState {
  readonly busyWorkspaceIds: ReadonlySet<string>
  readonly ungroupedBusy: boolean
  /** Sessions holding a live background job. */
  readonly liveJobIds: ReadonlySet<string>
}

/** Same `isLive` predicate as ui-jobs' own job list. */
function isLiveJob(job: JobViewLike): boolean {
  return job.status === 'running' || job.status === 'stopping'
}

function liveJobsFor(snapshot: JobsSnapshotLike, sessionId: string): boolean {
  const rows = snapshot.rows[sessionId]
  return rows !== undefined && rows.some(isLiveJob)
}

const INDICATOR_CSS = `
span[data-cst-proj-indicator] {
  display: inline-flex;
  align-items: center;
  flex: none;
  margin-left: 2px;
  pointer-events: none;
}
span[data-cst-session-indicator] {
  display: inline-flex;
  align-items: center;
  flex: none;
  pointer-events: none;
}
/* The running indicator is redrawn as ZCode's spinner: the eight evenly spaced
 * spokes of lucide's loader icon, turned at a constant 1s per revolution. The
 * selector matches both host generations:
 *   - legacy: svg[data-state="ongoing"] containing [class*="spinnerMotion"];
 *   - 0.3.0:  span[data-state="ongoing"] containing [class*="spinnerRotor"].
 * The mask is lucide's own loader path data; the host's own children are
 * switched off. :has() keeps the rule to actual host spinners. */
:is(svg[data-state="ongoing"]:has([class*="spinnerMotion"]), span[data-state="ongoing"]:has([class*="spinnerRotor"])) {
  transform-origin: 50% 50%;
  background: currentColor;
  -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round'%3E%3Cpath d='M12 2v4'/%3E%3Cpath d='m16.2 7.8 2.9-2.9'/%3E%3Cpath d='M18 12h4'/%3E%3Cpath d='m16.2 16.2 2.9 2.9'/%3E%3Cpath d='M12 18v4'/%3E%3Cpath d='m4.9 19.1 2.9-2.9'/%3E%3Cpath d='M2 12h4'/%3E%3Cpath d='m4.9 4.9 2.9 2.9'/%3E%3C/svg%3E");
  mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round'%3E%3Cpath d='M12 2v4'/%3E%3Cpath d='m16.2 7.8 2.9-2.9'/%3E%3Cpath d='M18 12h4'/%3E%3Cpath d='m16.2 16.2 2.9 2.9'/%3E%3Cpath d='M12 18v4'/%3E%3Cpath d='m4.9 19.1 2.9-2.9'/%3E%3Cpath d='M2 12h4'/%3E%3Cpath d='m4.9 4.9 2.9 2.9'/%3E%3C/svg%3E");
  -webkit-mask-repeat: no-repeat;
  mask-repeat: no-repeat;
  -webkit-mask-size: 100% 100%;
  mask-size: 100% 100%;
  animation: cst-state-dot-spokes 1s linear infinite;
}
:is(svg[data-state="ongoing"]:has([class*="spinnerMotion"]), span[data-state="ongoing"]:has([class*="spinnerRotor"])) > * {
  display: none;
}
@keyframes cst-state-dot-spokes {
  to { transform: rotate(360deg); }
}
`

const INDICATOR_CSS_ID = 'cst-project-running-indicator'
/** Group header rows are the only treeitems with aria-expanded. */
const HEADER_SELECTOR = '[role="treeitem"][aria-expanded]'
/** `GroupNode.key` of the bucket holding sessions outside every Workspace. */
const UNGROUPED_KEY = ''
const WORKSPACE_ROW_KEY_PREFIX = 'workspace:'

function installIndicatorStyles(): () => void {
  let style = document.querySelector<HTMLStyleElement>(`style[data-tweak-css="${INDICATOR_CSS_ID}"]`)
  if (style === null) {
    style = document.createElement('style')
    style.dataset.tweak = 'cst'
    style.dataset.tweakCss = INDICATOR_CSS_ID
    document.head.appendChild(style)
  }
  const owner = claimStyleNode(style, INDICATOR_CSS)
  return () => { releaseStyleNode(style, owner) }
}

/**
 * Derive which rows must show a dot. Mirrors `deriveGroups` membership rules:
 * archived and blank sessions never render as rows, and subagent rows belong
 * to their top-level ancestor's group.
 */
function computeBusy(
  sessions: SnapshotStoreLike<SessionListStateLike>,
  workspaces: SnapshotStoreLike<WorkspaceSnapshotLike>,
  jobsRows: Readonly<Record<string, readonly JobViewLike[] | undefined>>,
): BusyState {
  const list = sessions.getSnapshot()
  const snapshot = workspaces.getSnapshot()
  const archived = new Set(snapshot.archivedSessionIds)

  const hasLiveJob = (id: string): boolean => {
    const rows = jobsRows[id]
    return rows !== undefined && rows.some(isLiveJob)
  }

  const liveJobIds = new Set<string>()
  for (const id of Object.keys(jobsRows)) {
    if (hasLiveJob(id)) liveJobIds.add(id)
  }

  const isSelfBusy = (id: string): boolean => {
    const summary = list.byId[id]
    if (summary === undefined) return false
    return summary.running || hasLiveJob(id)
  }

  const busyAncestors = new Set<string>()
  for (const summary of Object.values(list.byId)) {
    if (summary === undefined) continue
    if (summary.origin !== 'subagent' || !isSelfBusy(summary.id)) continue
    const seen = new Set<string>()
    let current: SessionSummaryLike | undefined = summary
    while (current?.origin === 'subagent' && current.parentId !== undefined && !seen.has(current.id)) {
      seen.add(current.id)
      current = list.byId[current.parentId]
    }
    if (current !== undefined && current.origin !== 'subagent') busyAncestors.add(current.id)
  }
  const isBusy = (id: string): boolean => isSelfBusy(id) || busyAncestors.has(id)

  const busyWorkspaceIds = new Set<string>()
  const grouped = new Set<string>()
  for (const workspace of snapshot.items) {
    for (const id of workspace.sessionIds) {
      grouped.add(id)
      if (archived.has(id)) continue
      const summary = list.byId[id]
      if (summary === undefined || summary.blank) continue
      if (isBusy(id)) busyWorkspaceIds.add(workspace.workspaceId)
    }
  }

  let ungroupedBusy = false
  for (const id of list.ids) {
    if (grouped.has(id) || archived.has(id)) continue
    const summary = list.byId[id]
    if (summary === undefined || summary.blank || summary.origin === 'subagent') continue
    if (isBusy(id)) { ungroupedBusy = true; break }
  }

  return { busyWorkspaceIds, ungroupedBusy, liveJobIds }
}

/**
 * Group key behind one project header row, from the host's stable
 * `data-row-key="workspace:<key>"` attribute (`''` is the Ungrouped bucket).
 */
function groupKeyOfRow(row: Element): string | undefined {
  const raw = row.getAttribute('data-row-key')
  if (raw === null || !raw.startsWith(WORKSPACE_ROW_KEY_PREFIX)) return undefined
  return raw.slice(WORKSPACE_ROW_KEY_PREFIX.length)
}

interface Indicator {
  host: HTMLSpanElement
  root: Root
  shown: boolean
}

/** Resolve the client jobs service, or undefined when the host has none. */
function jobsOf(ctx: ClientContext): JobsServiceLike | undefined {
  try {
    const raw = (ctx as unknown as { get?: (name: string) => unknown }).get?.('jobs') as Partial<JobsServiceLike> | undefined
    if (raw === null || typeof raw !== 'object') return undefined
    const state = raw.state
    if (state === undefined
      || typeof state.getSnapshot !== 'function'
      || typeof state.subscribe !== 'function') return undefined
    if (typeof raw.watchRows !== 'function') return undefined
    return raw as JobsServiceLike
  } catch {
    return undefined
  }
}

/**
 * Build the `sidebar.session.row.leading` occupant. It subscribes to jobs
 * state and holds one `watchRows(sessionId)` ref while mounted.
 */
function createJobIndicatorCell(jobs: JobsServiceLike): (props: { sessionId: string }) => ReactNode {
  return function JobIndicatorCell({ sessionId }: { sessionId: string }): ReactNode {
    const store = useMemo(() => ({
      subscribe(onChange: () => void): () => void {
        const offState = jobs.state.subscribe(onChange)
        let offWatch: () => void = () => {}
        try {
          offWatch = jobs.watchRows(sessionId)
        } catch { /* host stream unavailable; still observe the shared state */ }
        return () => {
          offState()
          offWatch()
        }
      },
      getSnapshot(): boolean {
        return liveJobsFor(jobs.state.getSnapshot(), sessionId)
      },
    }), [sessionId])
    const live = useSyncExternalStore(store.subscribe, store.getSnapshot, () => false)
    if (!live) return null
    return createElement(
      'span',
      { 'data-cst-session-indicator': '' },
      createElement(StateDot, { state: 'ongoing' }),
    )
  }
}

/**
 * Mount/unmount the live tweak. Returns the disposer; safe to call when the
 * app stores are absent (unknown host build) - the tweak then stays inert.
 */
const GLOBAL_KEY = '__cst_project_running_indicator_cleanup__'
function getGlobalCleanup(): (() => void) | undefined {
  return (window as any)[GLOBAL_KEY]
}
function setGlobalCleanup(fn: (() => void) | undefined): void {
  ;(window as any)[GLOBAL_KEY] = fn
}

export function setupProjectRunningIndicator(ctx: ClientContext): () => void {
  const previous = getGlobalCleanup()
  if (typeof previous === 'function') {
    previous()
    setGlobalCleanup(undefined)
  }

  const removeStyles = installIndicatorStyles()

  let sessionList: SnapshotStoreLike<SessionListStateLike>
  let workspaceList: SnapshotStoreLike<WorkspaceSnapshotLike>
  try {
    sessionList = (ctx.get('sessions') as { list: unknown }).list as SnapshotStoreLike<SessionListStateLike>
    workspaceList = (ctx.get('workspaces') as { list: unknown }).list as SnapshotStoreLike<WorkspaceSnapshotLike>
    if (typeof sessionList?.subscribe !== 'function' || typeof workspaceList?.subscribe !== 'function') {
      throw new Error('unexpected store shape')
    }
  } catch {
    return () => { removeStyles() }
  }

  const jobs = jobsOf(ctx)
  const indicators = new Map<Element, Indicator>()
  const watchedSessions = new Map<string, () => void>()

  const removeIndicator = (row: Element): void => {
    const indicator = indicators.get(row)
    if (indicator === undefined) return
    indicators.delete(row)
    indicator.root.unmount()
    indicator.host.remove()
  }

  const reconcileWatchedSessions = (): void => {
    if (jobs === undefined) return
    const desired = new Set<string>()
    try {
      const list = sessionList.getSnapshot()
      const snapshot = workspaceList.getSnapshot()
      const archived = new Set(snapshot.archivedSessionIds)
      const consider = (id: string): void => {
        if (archived.has(id)) return
        const summary = list.byId[id]
        if (summary === undefined || summary.blank) return
        desired.add(id)
      }
      for (const id of list.ids) consider(id)
      for (const workspace of snapshot.items) {
        for (const id of workspace.sessionIds) consider(id)
      }
    } catch {
      return
    }
    for (const [id, release] of [...watchedSessions]) {
      if (desired.has(id)) continue
      watchedSessions.delete(id)
      try { release() } catch { /* host stream already disposed */ }
    }
    for (const id of desired) {
      if (watchedSessions.has(id)) continue
      try {
        watchedSessions.set(id, jobs.watchRows(id))
      } catch { /* host refused the stream; leave it unwatched */ }
    }
  }

  const syncHeaderRow = (row: Element, busy: BusyState): void => {
    const key = groupKeyOfRow(row)
    if (key === undefined) return
    const active = key === UNGROUPED_KEY
      ? busy.ungroupedBusy
      : busy.busyWorkspaceIds.has(key)
    let indicator = indicators.get(row)
    if (!active) {
      if (indicator !== undefined) removeIndicator(row)
      return
    }
    if (indicator === undefined) {
      const host = document.createElement('span')
      host.dataset.cstProjIndicator = ''
      row.insertBefore(host, row.lastElementChild)
      indicator = { host, root: createRoot(host), shown: false }
      indicators.set(row, indicator)
    } else if (!indicator.host.isConnected) {
      row.insertBefore(indicator.host, row.lastElementChild)
    }
    if (!indicator.shown) {
      indicator.shown = true
      indicator.root.render(createElement(StateDot, { state: 'ongoing' }))
    }
  }

  const sync = (): void => {
    for (const row of [...indicators.keys()]) {
      if (!row.isConnected) removeIndicator(row)
    }
    reconcileWatchedSessions()
    const jobsRows = jobs?.state.getSnapshot().rows ?? {}
    const busy = computeBusy(sessionList, workspaceList, jobsRows)
    for (const row of document.querySelectorAll(HEADER_SELECTOR)) {
      syncHeaderRow(row, busy)
    }
  }

  // Coalesce a burst of DOM mutations into one scan per microtask.
  let disposed = false
  let syncScheduled = false
  const scheduleSync = (): void => {
    if (syncScheduled) return
    syncScheduled = true
    queueMicrotask(() => {
      syncScheduled = false
      if (disposed) return
      sync()
    })
  }

  const observer = new MutationObserver((records) => {
    if (touchesScope(records, HEADER_SELECTOR)) scheduleSync()
  })
  observer.observe(document.body, { childList: true, subtree: true })

  let disposeSlot: (() => void) | undefined
  if (jobs !== undefined) {
    try {
      disposeSlot = ctx.slots.inject('sidebar.session.row.leading', () => ctx.slots.register({
        name: 'sidebar.session.row.leading',
        id: 'style-tweaks.running-job',
        order: 20,
      }, createJobIndicatorCell(jobs)))
    } catch {
      disposeSlot = undefined
    }
  }

  const unsubscribeSessions = sessionList.subscribe(() => { scheduleSync() })
  const unsubscribeWorkspaces = workspaceList.subscribe(() => { scheduleSync() })
  const unsubscribeJobs = jobs?.state.subscribe(() => { scheduleSync() })
  sync()

  const cleanup = (): void => {
    if (disposed) return
    disposed = true
    unsubscribeSessions()
    unsubscribeWorkspaces()
    unsubscribeJobs?.()
    disposeSlot?.()
    for (const [id, release] of [...watchedSessions]) {
      watchedSessions.delete(id)
      try { release() } catch { /* host stream already disposed */ }
    }
    observer.disconnect()
    for (const row of [...indicators.keys()]) removeIndicator(row)
    removeStyles()
    if (getGlobalCleanup() === cleanup) setGlobalCleanup(undefined)
  }
  setGlobalCleanup(cleanup)
  return cleanup
}
