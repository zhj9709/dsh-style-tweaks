/**
 * dsh-style-tweaks — configuration.
 *
 * Owns the `style-tweaks` settings namespace. Since DSH 0.1.7 that namespace
 * IS this plugin's own Loader entry Config: `Config` below is exported by
 * `src/index.ts`, the entry id (`style-tweaks`) is the namespace, and every
 * user-editable field carries the live marker `live()` adds. The browser
 * panel no longer reads it through the host settings service, though — this
 * fork's fast path stores live values in `<profile>/.dsh-style-tweaks/store.json`
 * (`src/store.ts` / `src/web.ts`) and seeds that file once from the entry's
 * user layer, because the host's describe/update pipeline costs ~1s per write
 * (measured 2026-09-23) while only the browser ever consumes these fields.
 * The entry Config stays for Loader validation, the Plugins-page projection
 * and that seed; hand edits here apply only via a re-seed (delete the store).
 * Older hosts get the same namespace through `ctx.settings.register` and the
 * schema is only validated there. Two feature areas:
 *   1. Column-width control (ported from dsh-dialog-width): a px input
 *      (600–1600) with presets, a plugin-vs-native toggle, and side margin.
 *   2. Opt-in CSS tweaks (small fixes for the sidebar and the settings
 *      panel, e.g. letting the settings nav scroll, with more added over
 *      time). Each tweak is a boolean field.
 * @module dsh-style-tweaks/config
 */

import z from '@deepseek-ai/schemastery'
import type Schema from '@deepseek-ai/schemastery'

/** Settings document namespace owned by this plugin. */
export const STYLE_TWEAKS_SETTINGS_NAMESPACE = 'style-tweaks'

/** Raw user-facing configuration (partial inputs receive schema defaults). */
export interface StyleTweaksConfig {
  // ── Column-width control (ported from dsh-dialog-width) ──────────────
  /**
   * Conversation column width in px. The plugin's own width input / preset
   * row reads & writes this field while "plugin width control" is on (see
   * `usePluginWidth`); the value is kept while the switch is off (the field
   * is hidden from the panel) so flipping it back on restores the same px.
   * Clamped to [600, 1600] on read.
   */
  dialogWidth?: number
  /**
   * Whether the plugin's own column-width input owns the conversation width
   * axis. On: the plugin writes `--dsh-chat-user-width` directly and hides
   * the native 40 px hover handles. Off (default): the native drag handles
   * own the axis (clamp(680, col×0.64, 920)) and the width field is hidden
   * from the settings panel. The last plugin width stays in the field so
   * flipping the switch back on restores the same px.
   */
  usePluginWidth?: boolean
  /**
   * Whitespace in px kept on each side of the conversation area. The width
   * axis is clamped to min(dialogWidth, liveColumn − 2 × sideMargin), so the
   * content narrows — together with the composer card — when the sidebar
   * opens or the window shrinks, never hugging the edges. Minimum 32 px.
   */
  sideMargin?: number
  /**
   * Whether the custom history page size is active. Off (default): DSH's
   * native request sizes stand and `historyPageSize` is inert (its row is
   * hidden from the panel). On: applicable requests use `historyPageSize`
   * exactly. The last saved size survives an off period.
   */
  historyPageSizeEnabled?: boolean
  /**
   * Exact message count carried by each applicable history request. The
   * client request's `maxMessages` is rewritten to this value, whether above
   * or below DSH's native choice. `turnWindow.minMessages` is synchronized to
    * the same value so the host's early turn-window stop cannot truncate a
    * larger configured page.
   * Clamped to [50, 1000] on read; default 500. Only read
   * while `historyPageSizeEnabled` is on. Applies to the next request after
   * a save.
   */
  historyPageSize?: number
  /**
   * Also use `historyPageSize` for the first screen a session opens with
   * (`session/follow`). On (default): the cold open uses the exact configured
   * size. Off: DSH's native first-screen request stands, while later history
   * pagination still uses the configured size.
   */
  historyPageSizeColdStart?: boolean
  /**
   * Whether the sidebar's per-Workspace session list honours custom row counts
   * instead of DSH's own folding. Off (default): the stock 5-row fold and its
   * "+5 per expand" control stand untouched. On: a Workspace shows
   * `sidebarSessionInitialCount` rows at rest, and each press of the
   * "show more" control adds `sidebarSessionExpandStep` rows.
   */
  sidebarSessionCountEnabled?: boolean
  /**
   * Rows a Workspace's session list shows before any expansion, used only
   * while `sidebarSessionCountEnabled` is on. Clamped to a minimum of 5 on
   * read (below the stock fold the list would only ever grow). No upper bound.
   *
   * The count is one of SLOTTED sessions. The only row outside it is the
   * provisional New Session row — a session that has not sent its first message
   * yet — which stays visible without spending a configured row. A running
   * session, including a history session the user has just sent a message in,
   * counts like any other and folds away past the block; that is one deliberate
   * departure from the host's own `collapsedSessionRows`, which exempts
   * `running` (and `runningSubagentCount > 0`) as well as `blank`.
   */
  sidebarSessionInitialCount?: number
  /**
   * Rows one press of the "show more" control adds, used only while
   * `sidebarSessionCountEnabled` is on. Clamped to a minimum of 5 on read (the
   * host's own step); the stepper moves it by 1. No upper bound.
   */
  sidebarSessionExpandStep?: number
  /**
   * Animate the sidebar's reveals instead of snapping them. Off (default, at
   * the user's request): a reveal lands in a single frame, which is what the
   * pre-animation build did and the plainest reading of "no animation". On:
   * the rows a "show more" press, an opened session, or the locate button
   * brings back fade and grow in over 160ms, and the locate button's own
   * scroll glides to its row over 280ms instead of jumping.
   *
   * Both halves are read only while `sidebarSessionCountEnabled` is on — this
   * switch is shown in that section, and with the count feature off the sidebar
   * is DSH's own again, locate button included, so its scroll lands in one
   * frame too. The value itself is kept while the count feature is off, so
   * switching it back on restores the user's choice rather than the default.
   *
   * The animations exist because a host that reports
   * `prefers-reduced-motion: reduce` (this machine does) skips its own row
   * fades and turns `scrollIntoView({ behavior: 'smooth' })` into an instant
   * jump, so without them the reveal and the scroll teleport in one frame —
   * but that is a preference, not a defect, so the plugin does not force it.
   */
  sidebarSessionExpandAnimation?: boolean
  /**
   * Own the right Sidebar's first-open width (host 0.1.5+). Off (default):
   * the host's own 45% default owns the axis. On: the plugin writes the
   * width once — the first time the right Sidebar opens during this page
   * load — as `rightbarWidthPercent` of the session frame, and then leaves
   * it alone. A manual drag, and every later open/close, keeps the user's
   * own value for the rest of the load; a reload drops both the store and
   * the one-shot marker, so the percentage applies again. Host builds
   * without the 0.1.5 right Sidebar leave the tweak inert.
   */
  rightbarInitialWidth?: boolean
  /**
   * The right Sidebar's first-open width as a percentage of the session
   * frame. Clamped to [15, 70] on read; the host then clamps the resulting
   * px into its own range ([300 px, frame × 70%]), so a conversion landing
   * under 300 px renders 300 px wide.
   */
  rightbarWidthPercent?: number

  // ── CSS tweaks ───────────────────────────────────────────────────────
  /**
   * Restore the session-row title behaviour shipped through DSH
   * 0.1.6-alpha.1: an overlong title keeps its ellipsis and never moves.
   * 0.1.6-alpha.2 added a hover reveal (the clipping title smoothly scrolls
   * to its end while the row is hovered, and drops the ellipsis); this
   * tweak makes the title element non-scrollable again and keeps the
   * ellipsis on hover. Off (default): the hover reveal stays.
   */
  stableSessionTitle?: boolean
  /**
   * Keep the archive and pin icon buttons off a session row: they arrive as
   * injected entries of the workspace browser's
   * `sidebar.workspaces.session.row.action` list, rendered inside the row's
   * trailing strip while the row is hovered. On: the strip keeps only the
   * host's own `...` menu button (where both actions stay available), so a
   * one-click archive no longer sits under the pointer. Off (default): the
   * host's hover affordance stands.
   */
  hideSessionHoverActions?: boolean
  /**
   * Keep DSH's turn-navigation rail visible after the right Sidebar is
   * widened far enough to hide it. The host's `TurnNavigator.module.css`
   * hides the rail with `@container (max-width:900px)` measured against the
   * chat scrollport's content box; `ui-layout` lets a wide right panel
   * squeeze the center column down to 400px, so the rail disappears over
   * almost the panel's whole usable range. On: the rail stays at every chat
   * width (at narrow widths it sits in the scrollport gutter and its hover
   * preview covers part of the transcript). Off (default): the host's own
   * responsive behaviour stands.
   */
  keepTurnRail?: boolean
  /**
   * Put the turn-navigation rail back on the chat's end (right) edge.
   * Through 0.2.2 the rail sat 12 px from the end edge with its hover preview
   * opening leftward; 0.2.3-alpha.1 moved it to the start edge (preview
   * rightward), and 0.3.0-alpha.1 narrowed its slot to the start gutter — the
   * end gutter now belongs to the floating Session panel. On: the rail, its
   * marks, focus ring and preview mirror back to the end edge, restoring the
   * 0.2.2-rc.3 arrangement. DSH's own show/hide rule still decides whether the
   * rail is visible (the "always show" switch above overrides that), and an
   * open floating Session panel covers the rail. Off (default): the host's
   * shipped start-edge placement stands.
   */
  turnNavigationRight?: boolean
  /**
   * Collapse the padding above the first line of code inside highlighted
   * code blocks, so the code hugs the top edge of its box (the card's
   * header row in the chat). Only the inside of the box is touched: the
   * spacing between a code block and the text before and after it stays
   * exactly as the host draws it.
   */
  codeBlockFlushTop?: boolean
  /**
   * Collapse a long user message after it has been sent. On (default): a
   * message whose content is more than about ten lines at the current column
   * width is drawn as an eight-line block whose last lines fade out, with a
   * round chevron button near the bubble's bottom centre, fully inside it and
   * over the fading preview; opening it restores the full message and flips
   * the chevron upwards, and the same button folds it again. Short messages
   * are left exactly as DSH draws them. Collapse is a
   * presentation state only — the message in the session log, the copy
   * action and the text the host sees are untouched. Each message keeps its
   * own expanded/collapsed state for as long as its row stays mounted, and a
   * remount starts collapsed again, which is what "default collapsed" means
   * here. Off: every message is drawn in full, as shipped.
   */
  collapseSentMessages?: boolean
  /**
   * Show the conversation title's animated running dot in the sidebar, so
   * work in flight stays visible: on the right side of every project
   * directory header row (visible even when its group is collapsed), and in
   * a session row's status slot when the app left it empty (which is what a
   * background job produces — the run outlives its turn). Rows are matched
   * by workspace id / session id read off React's fiber chain, never by the
   * display label, which two Workspaces may share. The dot is DSH's own
   * `StateDot` (shared instance) driven by the app's sessions/workspaces
   * stores — pendingInteraction (amber) needs the ui-session service face
   * and is out of scope; only ongoing shows. While the tweak is on, every
   * ongoing StateDot in the app is redrawn as ZCode's eight-spoke spinner
   * turning at a constant 1s per revolution, reduced-motion preference or not
   * (0.1.7 freezes the host's own ring there); the host's other
   * reduced-motion answers stay untouched.
   */
  projectRunningIndicator?: boolean
  /**
   * Add a "locate" button next to the sidebar search box; clicking it
   * expands the current session's workspace and scrolls the session into
   * view. Client-side toggle only: the browser bundle reads this field and
   * mounts / unmounts the button live.
   */
  locateCurrentSession?: boolean
  /**
   * Let the settings dialog's left nav column scroll once its section list
   * outgrows the fixed-height panel, instead of the panel's
   * `overflow: hidden` clipping the bottom entries (unreachable when enough
   * plugins register settings sections).
   */
  settingsNavScroll?: boolean
  /**
   * Put the plugin management panel back where you left it when you go **back**
   * — returning from a component's settings page to its plugin's page, or from
   * a plugin's page to the plugin list — and keep a detail page's header (its
   * "插件列表" crumb, icon and actions) pinned to the top of that panel instead
   * of scrolling away with the content. The positions are lost today for a plain
   * CSS reason: the panel's single scrollport clamps `scrollTop` to what the
   * current view can hold, and the views differ wildly in height, so stepping
   * down into anything shorter than where you were loses the offset before you
   * can come back. Going the other way applies no memory and opens the page at
   * its top: entering a page never lands you part-way down. The pinned header
   * means the way back never has to be scrolled to. Hosts without the plugin manager panel
   * (its `data-plugin-panel` scrollport) leave the tweak inert.
   */
  pluginPanelScroll?: boolean
  /**
   * Let a middle mouse click on a right-Sidebar tab chip close that tab
   * (docked or floating), the way browser tabs behave. The gesture goes
   * through the host's own `ctx.sidebarRight` close face, so the native
   * rules stay in force (the guide standing as the sole docked tab cannot
   * be closed; the last docked tab closes with the column's collapse, as
   * its close button does). The press itself is also kept away from the
   * docking kit's drag gesture and from the browser's middle-click
   * autoscroll, so a held middle button can neither drag nor float a tab.
   * Host builds without the 0.1.5 right Sidebar leave the tweak inert.
   */
  sidebarMiddleClickClose?: boolean
  /**
   * Restore the composer stats display DSH shipped through 0.1.2-rc.1
   * (`StatsLine`): one centered pipe-separated text line under the composer
   * card (turn/step counts, LLM & tool wall times, TTFT average, output
   * speed, cache hit, input/output tokens) with the full line on hover.
   * 0.1.5-alpha.1 replaced it with icon pills that open dialogs
   * (`StatsPills`); while this tweak is on, the plugin shadows the shipped
   * `stats` entry on the `conversation.composer.dock` slot (same id, lower
   * priority) and the pills give way. Default off: the new pills stay.
   */
  legacyStatsLine?: boolean
  /**
   * Show the cache-hit share of the composer stats with two decimal places
   * (`87.35%`) instead of DSH's integer rounding — whichever presentation
   * is mounted: the new pills (`StatsPills`, re-rendered by this plugin
   * with dialogs included) or the legacy text line (`legacyStatsLine`).
   * The legacy line wins the cell when both toggles are on and renders
   * with this flag's decimals.
   */
  pillsCacheHitDecimals?: boolean
  /**
   * Suppress the context capsule's hover info bubble (host 0.1.6-alpha.2+):
   * hovering the ContextMeter pill under the composer no longer floats the
   * "上下文已用 13%" tooltip. The pill's hover highlight and its click-open
   * breakdown dialog are untouched; hosts without the ContextMeter leave
   * the tweak inert. Off (default): the shipped tooltip stays.
   */
  contextPillNoTooltip?: boolean
  /**
   * Restore the pre-0.1.6-alpha.2 context meter presentation (host
   * 0.1.6-alpha.2+): a 28px ring button inside the input card's trailing
   * toolbar row, left of the send button, instead of the ring-and-percent
   * capsule in the dock below the card. The port rides the same
   * `contextPressure` / `contextBreakdown` projections and keeps the hover
   * reading and the click-open breakdown; the shipped capsule stays hidden
   * while this is on. Hosts before alpha.2 keep their native ring and leave
   * the tweak inert. Off (default): the shipped capsule stays.
   */
  legacyContextMeter?: boolean
  /**
   * Put the turn-time pill back at the end of a settled turn: through 0.1.6
   * the tail's action row ended with two stat pills (usage and time, each
   * click-opening a dialog), and 0.1.7-alpha.1 removed the time half together
   * with its `message.turnTime.*` vocabulary. On: a clock pill labelled with
   * the turn's wall time sits right of the usage pill and opens the ported
   * 本轮用时和速度 dialog — total run time, plus output speed (TPS) and time
   * to first token (TTFT) when the session log can rebuild them (session
   * format v2 embeds each model attempt's timed stream in its settlement, but
   * the Chat UI's cold presentation never replays it, so those two figures
   * are otherwise lost). The wall time is folded from the log
   * (`turn/start` → `turn/end`) and the other two from the embedded streams,
   * so history loads get them too; a turn whose timing the loaded window does
   * not hold shows the stock row. Off (default): the 0.1.7 tail stays as
   * shipped.
   */
  turnTimePill?: boolean
  /**
   * Put the 0.1.6 counts back on the folded process group's header: through
   * 0.1.6 that header was a tally (tool calls · messages, plus subagents when
   * the turn spawned any), and 0.1.7-alpha.1's performance-and-usage
   * preference replaced the label with the elapsed time. The counts survived
   * the change — the node data still carries them and the disclosure button
   * still publishes them as its `data-turn-process-*` attributes — so the
   * tweak appends the 0.1.6 tally to whatever the header says (`用时 …` plus
   * the counts, both live; the other header states read the same way). A turn
   * with no counted work keeps the stock header. On (default): the 0.1.7
   * elapsed-time label stays and the 0.1.6 tally is appended. An explicit
   * `turnProcessCounts: false` keeps the stock header.
   */
  turnProcessCounts?: boolean
  /**
   * Give a running turn its 0.1.7 process-group heading back: through 0.1.7-rc.2
   * the disclosure rendered immediately and — because `turnProcessAlwaysOpen`
   * covers every open turn — was disabled, so it read as a heading rather than a
   * control (`深度求索中，用时 1小时50分26秒`, plus the 0.1.6 tally when
   * `turnProcessCounts` is on). 0.2.0-rc.1 stopped drawing it mid-turn and moved
   * the running label to a blue row at the live tail.
   *
   * On: a static, non-interactive row with 0.1.7's metrics is injected into the
   * flow item 0.2.0 leaves empty for the running turn, so the heading again sits
   * above the tool rows it belongs to and ticks once a second. It is a `<div>`,
   * not the host's button: no chevron, no `aria-expanded`, nothing on click.
   *
   * The heading arrives WITH the turn's first row of work rather than with the
   * turn: before that there is nothing under it to head, and the host's blue
   * tail row is already on screen saying the turn is running. Nothing is taken
   * away from the host for it — the tail row is never hidden or restyled, so
   * before the first row lands the screen is exactly what it would be with this
   * off, and from then on the two rows coexist. Once the turn ends only the
   * host's own header remains.
   *
   * Off (default): 0.2.0's presentation stands on its own. Hosts through 0.1.7
   * already draw the heading, and this leaves it there.
   */
  legacyRunningHeader?: boolean
  /**
   * Keep the stat dialogs opaque, as they were through 0.1.6: 0.1.7-alpha.1
   * redefined the elevated menu/card material (`--dsw-specific-menu` went from
   * the opaque `--dsw-alias-bg-layer-3` to a translucent fill, paired with a
   * 40px backdrop blur), which these dialogs picked up with every other
   * consumer. On: the composer stats and token-usage dialogs, the turn-tail
   * usage and time pills' dialogs, and the context capsule's breakdown panel
   * paint the theme's own layer-3 again — five dialogs, the ones the host
   * renders through its `stat-dialog` seat plus the ContextMeter panel (the
   * dark theme follows its own layer-3). Everything else keeps the shipped
   * material — the menus and the todo / jobs / goal / queue / dock panels are
   * deliberately out of scope. Hosts before 0.1.7-alpha.1 already paint the
   * opaque value, so this is a same-value no-op there. Off (default): the
   * shipped material stays.
   */
  opaqueStatDialogs?: boolean
  /**
   * Let the user "close" a Workspace — hide it from the sidebar browser and
   * the New Session picker without deleting anything. Off (default): the
   * stock list stays complete. On: the Workspace disappears from every
   * surface that derives from the Host Workspace list, its Sessions are
   * hidden with it (the derived snapshot merges their ids into the
   * archived-session set, so they never surface under Ungrouped and the
   * search derivations stop listing them), and the registry row, its
   * `sessionIds` account, and the files on disk all stay untouched.
   * Restoring means re-adding the same folder (the Host resolves it by
   * canonical path and returns the same id) or using the recovery list in
   * the Settings panel.
   */
  workspaceClose?: boolean
  /**
   * Show the external Settings gear beside the account menu's More entry. The
   * preference is shown in both the Web and the Desktop client, since both
   * mount the same account menu in the sidebar's launcher slot, and defaults
   * off; when disabled the host's native More → Settings path remains.
   */
  desktopSettingsLauncher?: boolean
  /**
   * Ids of the Workspaces currently closed. Internal data: the Settings
   * panel renders them as a recovery list, never as an ordinary toggle.
   * Ids whose Workspace no longer exists in the Host registry are pruned.
   */
  closedWorkspaces?: string[]
}

// ── Column-width constants ───────────────────────────────────────────────
/** Dialog width in px. 600 is the chat-column minimum, 1600 the soft cap. */
export const MIN_DIALOG_WIDTH = 600
export const MAX_DIALOG_WIDTH = 1600
/** 748 matches the stock DSH column. */
export const DEFAULT_DIALOG_WIDTH = 748
/**
 * Plugin width control defaults to OFF: DSH's native drag handles own the
 * column until the user opts in — the stock behavior wins by default.
 */
export const DEFAULT_USE_PLUGIN_WIDTH = false
/** Default side margin in px — 50 gives a comfortable gap on each side. */
export const DEFAULT_SIDE_MARGIN = 50
/** Minimum side margin in px — below 32 the gap becomes too tight. */
export const MIN_SIDE_MARGIN = 32
/**
 * localStorage slot the native WidthHandle reads/writes; kept here so a
 * future rename of the host key only needs touching one place. We mirror
 * the plugin's chosen px value here too so toggling plugin-width off
 * surfaces the user's last choice in the native handle.
 */
export const CONVERSATION_WIDTH_STORAGE_KEY = 'dsh.conversation.contentWidth'

// ── History page-size constants ─────────────────────────────────────────
/** Whether the custom history page size is active. */
export const DEFAULT_HISTORY_PAGE_SIZE_ENABLED = false
/** Default page size once the control is enabled. */
export const DEFAULT_HISTORY_PAGE_SIZE = 500
/** Whether opening a session (cold start) also uses the exact page size. */
export const DEFAULT_HISTORY_PAGE_SIZE_COLD_START = true
/** Minimum configurable page size, matching the host's ordinary page floor. */
export const MIN_HISTORY_PAGE_SIZE = 50
/**
 * Maximum messages per page. The host validates `maxMessages` as any
 * positive safe integer, so the cap here is purely a UI guardrail: one page
 * is one HTTP response buffered in the browser, and 1000 messages already
 * covers this test session's ~9 turns of dense tool-call traffic.
 */
export const MAX_HISTORY_PAGE_SIZE = 1000
/** Step for the page-size stepper. */
export const STEP_HISTORY_PAGE_SIZE = 50

// ── CSS tweak constants ─────────────────────────────────────────────────
/**
 * Default: off — the hover title reveal is 0.1.6-alpha.2's shipped
 * affordance; restoring the pre-alpha.1 resting title is opt-in.
 */
export const DEFAULT_STABLE_SESSION_TITLE = false
/**
 * Default: off — the archive / pin hover buttons are the host's shipped
 * affordance; taking them off the row is opt-in.
 */
export const DEFAULT_HIDE_SESSION_HOVER_ACTIONS = false
/**
 * Default: off — the host's own 900px container query stands until the user
 * opts into keeping the rail at every chat width.
 */
export const DEFAULT_KEEP_TURN_RAIL = false
/**
 * Default: off — DSH's start-edge placement is what the current host ships;
 * moving the rail back to the end edge is an opt-in restoration of 0.2.2.
 */
export const DEFAULT_TURN_NAVIGATION_RIGHT = false
/** Default: every shipped tweak is on. */
export const DEFAULT_CODE_BLOCK_FLUSH_TOP = true
/**
 * Default: on — a long sent message is what crowds the transcript, and the
 * user asked for a collapsed reading by default; the switch is there for
 * anyone who wants every message in full.
 */
export const DEFAULT_COLLAPSE_SENT_MESSAGES = true
/** Default: every shipped tweak is on. */
export const DEFAULT_PROJECT_RUNNING_INDICATOR = true
/** Default: every shipped tweak is on. */
export const DEFAULT_LOCATE_CURRENT_SESSION = true
/** Default: every shipped tweak is on. */
export const DEFAULT_SETTINGS_NAV_SCROLL = true
/**
 * Default: on — both halves of this tweak are navigation repairs rather than a
 * change of taste. The remembered list offset removes a jump the host's own
 * scrollport causes, and the pinned header only means the way back stops
 * scrolling out of reach; a user who prefers the stock layout can turn it off
 * and get DSH's exactly-as-shipped panel back.
 */
export const DEFAULT_PLUGIN_PANEL_SCROLL = true
/**
 * Default: on — middle-click-to-close is the convention users bring from
 * every browser tab strip, and the host itself ships no middle-click route.
 */
export const DEFAULT_SIDEBAR_MIDDLE_CLICK_CLOSE = true
/** Default: off — the legacy stats line is opt-in, the new pills stay. */
export const DEFAULT_LEGACY_STATS_LINE = false
/** Default: off — integer cache-hit percent, as shipped. */
export const DEFAULT_PILLS_CACHE_HIT_DECIMALS = false
/**
 * Default: off — the time pill is the affordance 0.1.7-alpha.1 removed;
 * restoring it (with its dialog) is opt-in, like the other restorations of
 * dropped chrome.
 */
export const DEFAULT_TURN_TIME_PILL = false
/**
 * Default: on — the 0.1.7 elapsed-time label remains and the 0.1.6 tally is
 * restored beside it. Profiles that explicitly set `turnProcessCounts: false`
 * keep the stock header; profiles with no value adopt the restored tally.
 */
export const DEFAULT_TURN_PROCESS_COUNTS = true
/**
 * Default: off — 0.2.0's blue live-tail running row is a deliberate answer to
 * the header drifting away from the composer, so putting 0.1.7's heading back is
 * a preference rather than a repair. Profiles with no value keep 0.2.0's
 * presentation; an explicit `legacyRunningHeader: true` restores it.
 */
export const DEFAULT_LEGACY_RUNNING_HEADER = false
/**
 * Default: off — the translucent frosted material is 0.1.7-alpha.1's shipped
 * look; restoring 0.1.6's opaque fill on the stat dialogs is opt-in.
 */
export const DEFAULT_OPAQUE_STAT_DIALOGS = false
/**
 * Default: off — the context capsule keeps its shipped hover tooltip until
 * the user opts into hiding it.
 */
export const DEFAULT_CONTEXT_PILL_NO_TOOLTIP = false
/**
 * Default: off — the capsule is 0.1.6-alpha.2's shipped presentation; the
 * pre-alpha.2 in-card ring is opt-in.
 */
export const DEFAULT_LEGACY_CONTEXT_METER = false
/**
 * Default: off — hiding a Workspace is a new capability rather than a fix,
 * so the stock list stays complete until the user opts in.
 */
export const DEFAULT_WORKSPACE_CLOSE = false
/**
 * Default: off — the external Settings gear is opt-in, so the host's native
 * More → Settings path remains the default.
 */
export const DEFAULT_DESKTOP_SETTINGS_LAUNCHER = false
/** No Workspace is closed until the user closes one. */
export const DEFAULT_CLOSED_WORKSPACES: readonly string[] = []
/**
 * Default: off — the host keeps its own 45% first-open width until the user
 * opts in, so the plugin never takes over an axis the user did not ask about.
 */
export const DEFAULT_RIGHTBAR_INITIAL_WIDTH = false
/** Right Sidebar first-open width as a percentage of the frame (= the host's 45%). */
export const DEFAULT_RIGHTBAR_WIDTH_PERCENT = 45
/** Minimum configurable percentage — below this the panel is unusably cramped. */
export const MIN_RIGHTBAR_WIDTH_PERCENT = 15
/** Maximum configurable percentage (= the host's `RIGHTBAR_MAX_RATIO`). */
export const MAX_RIGHTBAR_WIDTH_PERCENT = 70

// ── Sidebar session-count constants ─────────────────────────────────────
/**
 * Default: off — DSH's own 5-row fold owns the list until the user opts in,
 * so the stock sidebar is what ships.
 */
export const DEFAULT_SIDEBAR_SESSION_COUNT_ENABLED = false
/**
 * Rows shown at rest once the control is on. 5 is the stock fold, so turning
 * the control on with defaults reproduces DSH's own collapsed list exactly —
 * the value the user is free to move away from.
 */
export const DEFAULT_SIDEBAR_SESSION_INITIAL_COUNT = 5
/**
 * Rows one "show more" press adds. 5 is the host's own step, so the plugin's
 * control moves the list in the same rhythm the host's own button does.
 */
export const DEFAULT_SIDEBAR_SESSION_EXPAND_STEP = 5
/**
 * Floor for the initial count: DSH's own fold is 5, so a lower number would
 * only ever hide rows the user can already see without the tweak.
 */
export const MIN_SIDEBAR_SESSION_INITIAL_COUNT = 5
/**
 * Floor for the expand step — the host's own step, so one press never reveals
 * less than the host's own control would.
 */
export const MIN_SIDEBAR_SESSION_EXPAND_STEP = 5
/** The stepper moves both counts by one row per click. */
export const STEP_SIDEBAR_SESSION_COUNT = 1
/**
 * Default: off — "no animation" is what the list did before the ease existed,
 * and what a reader of the switch expects when it is off; the animations are
 * the opt-in (see the field's doc). Read only while the custom row count is on,
 * so the default and the count feature's default both mean "one frame".
 */
export const DEFAULT_SIDEBAR_SESSION_EXPAND_ANIMATION = false

/**
 * Mark one Config field as live-editable. DSH 0.1.7+ reads the marker to
 * project the entry's own Config into a settings form and to accept writes
 * through `ctx.settings.update` / `mutate` — which is the only way this
 * plugin's settings panel can reach its namespace on that line. Hosts before
 * it have no marker (their namespace comes from `ctx.settings.register`, and
 * the schema is only used for validation), so the field is returned as built
 * instead of failing schema construction with a missing method.
 */
function live<S extends object>(schema: S): S {
  const marker = (schema as { volatile?: () => S }).volatile
  return typeof marker === 'function' ? marker.call(schema) : schema
}

/**
 * Field schemas exactly as declared — deliberately NOT run through `live()`.
 *
 * `live()` sets `meta.volatile`, and `Schema.resolve` treats a volatile schema
 * as a runtime-provided value: it resolves the data and then wraps the result
 * in `createVolatile(...)`, which JSON-encodes as `{}`. Every value read back
 * out of a volatile field is therefore that wrapper, never the submitted
 * value — so `Config.dict` cannot be used to validate or canonicalise a write.
 * (Observed 2026-09-23: each toggle write persisted `{}`, which the browser
 * read as truthy and flipped straight back On.)
 */
const FIELDS = {
  dialogWidth: z.number().min(MIN_DIALOG_WIDTH).max(MAX_DIALOG_WIDTH).default(DEFAULT_DIALOG_WIDTH),
  usePluginWidth: z.boolean().default(DEFAULT_USE_PLUGIN_WIDTH),
  sideMargin: z.number().min(MIN_SIDE_MARGIN).default(DEFAULT_SIDE_MARGIN),
  stableSessionTitle: z.boolean().default(DEFAULT_STABLE_SESSION_TITLE),
  hideSessionHoverActions: z.boolean().default(DEFAULT_HIDE_SESSION_HOVER_ACTIONS),
  keepTurnRail: z.boolean().default(DEFAULT_KEEP_TURN_RAIL),
  turnNavigationRight: z.boolean().default(DEFAULT_TURN_NAVIGATION_RIGHT),
  codeBlockFlushTop: z.boolean().default(DEFAULT_CODE_BLOCK_FLUSH_TOP),
  collapseSentMessages: z.boolean().default(DEFAULT_COLLAPSE_SENT_MESSAGES),
  projectRunningIndicator: z.boolean().default(DEFAULT_PROJECT_RUNNING_INDICATOR),
  locateCurrentSession: z.boolean().default(DEFAULT_LOCATE_CURRENT_SESSION),
  settingsNavScroll: z.boolean().default(DEFAULT_SETTINGS_NAV_SCROLL),
  pluginPanelScroll: z.boolean().default(DEFAULT_PLUGIN_PANEL_SCROLL),
  sidebarMiddleClickClose: z.boolean().default(DEFAULT_SIDEBAR_MIDDLE_CLICK_CLOSE),
  legacyStatsLine: z.boolean().default(DEFAULT_LEGACY_STATS_LINE),
  pillsCacheHitDecimals: z.boolean().default(DEFAULT_PILLS_CACHE_HIT_DECIMALS),
  turnTimePill: z.boolean().default(DEFAULT_TURN_TIME_PILL),
  turnProcessCounts: z.boolean().default(DEFAULT_TURN_PROCESS_COUNTS),
  legacyRunningHeader: z.boolean().default(DEFAULT_LEGACY_RUNNING_HEADER),
  opaqueStatDialogs: z.boolean().default(DEFAULT_OPAQUE_STAT_DIALOGS),
  contextPillNoTooltip: z.boolean().default(DEFAULT_CONTEXT_PILL_NO_TOOLTIP),
  legacyContextMeter: z.boolean().default(DEFAULT_LEGACY_CONTEXT_METER),
  workspaceClose: z.boolean().default(DEFAULT_WORKSPACE_CLOSE),
  desktopSettingsLauncher: z.boolean().default(DEFAULT_DESKTOP_SETTINGS_LAUNCHER),
  closedWorkspaces: z.array(z.string()).default([...DEFAULT_CLOSED_WORKSPACES]),
  rightbarInitialWidth: z.boolean().default(DEFAULT_RIGHTBAR_INITIAL_WIDTH),
  rightbarWidthPercent: z.number().min(MIN_RIGHTBAR_WIDTH_PERCENT).max(MAX_RIGHTBAR_WIDTH_PERCENT).default(DEFAULT_RIGHTBAR_WIDTH_PERCENT),
  sidebarSessionCountEnabled: z.boolean().default(DEFAULT_SIDEBAR_SESSION_COUNT_ENABLED),
  sidebarSessionInitialCount: z.number().min(MIN_SIDEBAR_SESSION_INITIAL_COUNT).default(DEFAULT_SIDEBAR_SESSION_INITIAL_COUNT),
  sidebarSessionExpandStep: z.number().min(MIN_SIDEBAR_SESSION_EXPAND_STEP).default(DEFAULT_SIDEBAR_SESSION_EXPAND_STEP),
  sidebarSessionExpandAnimation: z.boolean().default(DEFAULT_SIDEBAR_SESSION_EXPAND_ANIMATION),
  historyPageSizeEnabled: z.boolean().default(DEFAULT_HISTORY_PAGE_SIZE_ENABLED),
  historyPageSize: z.number().min(MIN_HISTORY_PAGE_SIZE).max(MAX_HISTORY_PAGE_SIZE).default(DEFAULT_HISTORY_PAGE_SIZE),
  historyPageSizeColdStart: z.boolean().default(DEFAULT_HISTORY_PAGE_SIZE_COLD_START),
}

/**
 * Raw field table, carrying no volatile marker: the store backend validates
 * each `set` against this. Its `dict` nodes resolve submitted values normally
 * (`validate(false).value === false`), unlike `Config.dict`. See `FIELDS`.
 *
 * The annotation is load-bearing, not stylistic: without it tsc emits TS2742
 * (since the 0.1.7-rc.1 dependency layout) because the inferred type names a
 * schemastery copy reachable only through a nested node_modules path
 * (`dsh-host-webserver`'s own), which is not portable. `Config` carries the
 * same annotation for the same reason — both describe the same declarations,
 * so both share one type.
 */
export const StyleTweaksFields: Schema<StyleTweaksConfig> = z.object(FIELDS)

/**
 * Configuration schema with documented defaults; every field is user-editable.
 * Declared once in `FIELDS`, then marked live here, so the Loader's projection
 * and the store's validation can never drift apart.
 */
export const Config: Schema<StyleTweaksConfig> = z.object(
  Object.fromEntries(
    Object.entries(FIELDS).map(([key, schema]) => [key, live(schema)]),
  ) as typeof FIELDS,
)

/** Configuration after static validation, with every default materialized. */
export interface ResolvedStyleTweaksConfig {
  /** Dialog width in px (748 = the stock DSH column). */
  dialogWidth: number
  /** Whether the plugin's width control owns the column (vs. native handles). */
  usePluginWidth: boolean
  /** Side margin in px applied to both sides of the conversation column. */
  sideMargin: number
  /** Whether the session titles stay put with their ellipsis on hover. */
  stableSessionTitle: boolean
  /** Whether the archive / pin hover buttons stay off the session rows. */
  hideSessionHoverActions: boolean
  /** Whether the keep-turn-rail tweak is enabled. */
  keepTurnRail: boolean
  /** Whether the turn-navigation rail is put back on the chat's end edge. */
  turnNavigationRight: boolean
  /** Whether the code-block-flush-top tweak is enabled. */
  codeBlockFlushTop: boolean
  /** Whether long sent user messages are collapsed to a short preview. */
  collapseSentMessages: boolean
  /** Whether the project-running-indicator tweak is enabled. */
  projectRunningIndicator: boolean
  /** Whether the locate-current-session tweak is enabled. */
  locateCurrentSession: boolean
  /** Whether the settings-nav-scroll tweak is enabled. */
  settingsNavScroll: boolean
  /** Whether every view of the plugin management panel keeps its scroll offset, and the detail header stays pinned. */
  pluginPanelScroll: boolean
  /** Whether the sidebar middle-click close tweak is enabled. */
  sidebarMiddleClickClose: boolean
  /** Whether the legacy-stats-line tweak is enabled. */
  legacyStatsLine: boolean
  /** Whether the pills-cache-hit-decimals tweak is enabled. */
  pillsCacheHitDecimals: boolean
  /** Whether the removed turn-time pill (with its dialog) is restored. */
  turnTimePill: boolean
  /** Whether the folded process group's header carries the 0.1.6 counts again. */
  turnProcessCounts: boolean
  /** Whether a running turn gets the 0.1.7 process-group heading back. */
  legacyRunningHeader: boolean
  /** Whether the five readout stat dialogs use 0.1.6's opaque fill. */
  opaqueStatDialogs: boolean
  /** Whether the context capsule's hover tooltip is suppressed. */
  contextPillNoTooltip: boolean
  /** Whether the pre-alpha.2 context ring is rendered inside the input card. */
  legacyContextMeter: boolean
  /** Whether the user can close (hide) Workspaces without deleting them. */
  workspaceClose: boolean
  /** Whether the external Settings launcher is enabled. */
  desktopSettingsLauncher: boolean
  /** Ids of the Workspaces currently closed (hidden but fully retained). */
  closedWorkspaces: readonly string[]
  /** Whether the plugin owns the right Sidebar's first-open width. */
  rightbarInitialWidth: boolean
  /** Right Sidebar first-open width as a percentage of the session frame. */
  rightbarWidthPercent: number
  /** Whether the sidebar's session list honours custom row counts. */
  sidebarSessionCountEnabled: boolean
  /** Session rows a Workspace shows before any expansion. */
  sidebarSessionInitialCount: number
  /** Session rows one "show more" press adds. */
  sidebarSessionExpandStep: number
  /**
   * Whether reveals and the locate scroll animate instead of landing at once.
   * Read only while `sidebarSessionCountEnabled` is on; the value is kept.
   */
  sidebarSessionExpandAnimation: boolean
  /** Whether the custom history page size is active. */
  historyPageSizeEnabled: boolean
  /** History page size requested per pagination round (used while enabled). */
  historyPageSize: number
  /** Whether the cold-open first screen uses `historyPageSize` too. */
  historyPageSizeColdStart: boolean
}

/** Resolve a partial config into a fully defaulted value. */
export function resolveConfig(config: StyleTweaksConfig = {}): ResolvedStyleTweaksConfig {
  return {
    dialogWidth: resolveDialogWidth(config.dialogWidth),
    usePluginWidth: config.usePluginWidth ?? DEFAULT_USE_PLUGIN_WIDTH,
    sideMargin: config.sideMargin ?? DEFAULT_SIDE_MARGIN,
    stableSessionTitle: config.stableSessionTitle ?? DEFAULT_STABLE_SESSION_TITLE,
    hideSessionHoverActions: config.hideSessionHoverActions ?? DEFAULT_HIDE_SESSION_HOVER_ACTIONS,
    keepTurnRail: config.keepTurnRail ?? DEFAULT_KEEP_TURN_RAIL,
    turnNavigationRight: config.turnNavigationRight ?? DEFAULT_TURN_NAVIGATION_RIGHT,
    codeBlockFlushTop: config.codeBlockFlushTop ?? DEFAULT_CODE_BLOCK_FLUSH_TOP,
    collapseSentMessages: config.collapseSentMessages ?? DEFAULT_COLLAPSE_SENT_MESSAGES,
    projectRunningIndicator: config.projectRunningIndicator ?? DEFAULT_PROJECT_RUNNING_INDICATOR,
    locateCurrentSession: config.locateCurrentSession ?? DEFAULT_LOCATE_CURRENT_SESSION,
    settingsNavScroll: config.settingsNavScroll ?? DEFAULT_SETTINGS_NAV_SCROLL,
    pluginPanelScroll: config.pluginPanelScroll ?? DEFAULT_PLUGIN_PANEL_SCROLL,
    sidebarMiddleClickClose: config.sidebarMiddleClickClose ?? DEFAULT_SIDEBAR_MIDDLE_CLICK_CLOSE,
    legacyStatsLine: config.legacyStatsLine ?? DEFAULT_LEGACY_STATS_LINE,
    pillsCacheHitDecimals: config.pillsCacheHitDecimals ?? DEFAULT_PILLS_CACHE_HIT_DECIMALS,
    turnTimePill: config.turnTimePill ?? DEFAULT_TURN_TIME_PILL,
    turnProcessCounts: config.turnProcessCounts ?? DEFAULT_TURN_PROCESS_COUNTS,
    legacyRunningHeader: config.legacyRunningHeader ?? DEFAULT_LEGACY_RUNNING_HEADER,
    opaqueStatDialogs: config.opaqueStatDialogs ?? DEFAULT_OPAQUE_STAT_DIALOGS,
    contextPillNoTooltip: config.contextPillNoTooltip ?? DEFAULT_CONTEXT_PILL_NO_TOOLTIP,
    legacyContextMeter: config.legacyContextMeter ?? DEFAULT_LEGACY_CONTEXT_METER,
    workspaceClose: config.workspaceClose ?? DEFAULT_WORKSPACE_CLOSE,
    desktopSettingsLauncher: config.desktopSettingsLauncher ?? DEFAULT_DESKTOP_SETTINGS_LAUNCHER,
    closedWorkspaces: resolveClosedWorkspaces(config.closedWorkspaces),
    rightbarInitialWidth: config.rightbarInitialWidth ?? DEFAULT_RIGHTBAR_INITIAL_WIDTH,
    rightbarWidthPercent: resolveRightbarPercent(config.rightbarWidthPercent),
    sidebarSessionCountEnabled: config.sidebarSessionCountEnabled ?? DEFAULT_SIDEBAR_SESSION_COUNT_ENABLED,
    sidebarSessionInitialCount: resolveSidebarSessionInitialCount(config.sidebarSessionInitialCount),
    sidebarSessionExpandStep: resolveSidebarSessionExpandStep(config.sidebarSessionExpandStep),
    sidebarSessionExpandAnimation: config.sidebarSessionExpandAnimation ?? DEFAULT_SIDEBAR_SESSION_EXPAND_ANIMATION,
    historyPageSizeEnabled: config.historyPageSizeEnabled ?? DEFAULT_HISTORY_PAGE_SIZE_ENABLED,
    historyPageSize: resolveHistoryPageSize(config.historyPageSize),
    historyPageSizeColdStart: config.historyPageSizeColdStart ?? DEFAULT_HISTORY_PAGE_SIZE_COLD_START,
  }
}

/** Normalize a dialog width value (legacy strings included) to px. */
export function resolveDialogWidth(value: number | undefined): number {
  if (typeof value === 'number') {
    return Math.min(MAX_DIALOG_WIDTH, Math.max(MIN_DIALOG_WIDTH, Math.round(value)))
  }
  return DEFAULT_DIALOG_WIDTH
}

/** Normalize a side-margin value (legacy strings included) to px. */
export function resolveSideMargin(value: number | undefined): number {
  if (typeof value === 'number') return Math.max(MIN_SIDE_MARGIN, Math.round(value))
  return DEFAULT_SIDE_MARGIN
}

/** Normalize a right-Sidebar width percentage. */
export function resolveRightbarPercent(value: number | undefined): number {
  if (typeof value === 'number') {
    return Math.min(MAX_RIGHTBAR_WIDTH_PERCENT, Math.max(MIN_RIGHTBAR_WIDTH_PERCENT, Math.round(value)))
  }
  return DEFAULT_RIGHTBAR_WIDTH_PERCENT
}

/**
 * Normalize the history page size to a whole number of messages. Must match
 * `resolveHistoryPageSize` in src/client/tweak-config.ts.
 */
export function resolveHistoryPageSize(value: number | undefined): number {
  if (typeof value === 'number') {
    return Math.min(MAX_HISTORY_PAGE_SIZE, Math.max(MIN_HISTORY_PAGE_SIZE, Math.round(value)))
  }
  return DEFAULT_HISTORY_PAGE_SIZE
}

/**
 * Normalize the sidebar's per-Workspace initial session count. Floored at the
 * host's own 5-row fold and intentionally uncapped: a Workspace with a long
 * history is exactly the case this control exists for.
 */
export function resolveSidebarSessionInitialCount(value: number | undefined): number {
  if (typeof value === 'number') {
    return Math.max(MIN_SIDEBAR_SESSION_INITIAL_COUNT, Math.round(value))
  }
  return DEFAULT_SIDEBAR_SESSION_INITIAL_COUNT
}

/**
 * Normalize the rows one "show more" press adds. Floored at 1 so the control
 * can never become a no-op, and uncapped for the same reason as the count.
 */
export function resolveSidebarSessionExpandStep(value: number | undefined): number {
  if (typeof value === 'number') {
    return Math.max(MIN_SIDEBAR_SESSION_EXPAND_STEP, Math.round(value))
  }
  return DEFAULT_SIDEBAR_SESSION_EXPAND_STEP
}

/**
 * Normalize the closed-Workspace id list. Non-string and empty entries are
 * dropped so a hand-edited settings document cannot leak a non-string into
 * the id comparison; an empty result reuses the shared default array.
 */
export function resolveClosedWorkspaces(value: readonly string[] | undefined): readonly string[] {
  if (!Array.isArray(value)) return DEFAULT_CLOSED_WORKSPACES
  const ids = value.filter((id): id is string => typeof id === 'string' && id !== '')
  return ids.length === 0 ? DEFAULT_CLOSED_WORKSPACES : ids
}
