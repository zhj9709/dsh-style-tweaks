/**
 * dsh-style-tweaks — turn-navigation-right tweak.
 *
 * Puts DSH's turn-navigation rail (the ladder of turn marks beside the
 * transcript, officially 「轮次导航」 / "turn navigation") back on the chat's
 * END edge — the placement 0.2.2-rc.3 drew.
 *
 * ## What the host changed
 *
 * Through 0.2.2 the slot was full-bleed and the rail sat at `right: 12px`,
 * with its hover preview opening to the LEFT. 0.2.3-alpha.1 moved the rail to
 * the start edge (`left: 12px`, preview to the right) and 0.3.0-alpha.1 also
 * narrowed the slot to the start gutter:
 *
 *   .slot {
 *     left: 0;
 *     width: max(0px, calc((100% - var(--dsh-chat-content-width, 100%)) / 2));
 *     container-type: inline-size;
 *   }
 *   .frame { left: 12px; }                (the rail itself)
 *   .preview { left: calc(100% + 10px); }
 *
 * The right gutter is now reserved for the floating Session panel. This tweak
 * mirrors every horizontal piece of the rail (frame, mark tick, focus ring,
 * preview, preview entrance) to the end edge.
 *
 * ## Why a probe, not just CSS
 *
 * On 0.3.0+ the rail's containing block (the slot's padding box) is only the
 * start gutter, which is 0 px in the common layout — `right: 12px` on the rail
 * would anchor at the frame's LEFT edge. Widening the slot restores the end
 * edge, but the slot is also the host's container-query container: its
 * `@container (width < 48px / < 74px)` decides whether the rail is shown at
 * all. `width: 100%` would blind that rule (the rail would show where the host
 * deliberately hides it), while horizontal padding keeps the CONTENT width —
 * the metric container queries read — at the host's gutter value. So the
 * padding rule must only apply to gutter-shaped hosts: through 0.2.3 the slot
 * is already full-bleed (its own `padding-inline` is the composer clearance +
 * 16 px), and adding padding there would collapse the content width to 0 and
 * hide the rail.
 *
 * The probe therefore reads the shape once, before touching anything:
 *
 *   • full-bleed host (≤0.2.3): slot border-box width == frame width;
 *   • gutter host (0.3.0+): slot width is the start gutter, always narrower
 *     than the frame (at most half of it).
 *
 * The decision latches: the host generation cannot change within a page load,
 * and once it is known the observer disconnects. The `<html>` attribute the
 * probe sets gates the padding rule for every later slot / chat remount.
 *
 * ## Selector stability
 *
 * `[data-chat-flow]` is a hand-written comment-protected attribute on the Chat
 * column (`ChatView.tsx`); the rail slot is the frame's only direct child
 * holding a direct `<nav>` (the back-to-bottom slot holds a button; the column
 * is excluded). `nav` is `TurnNavigator.tsx`'s own element. No CSS-Modules
 * hash, no localized `aria-label` is used.
 *
 * ## Known trade-off
 *
 * With the floating Session panel open, the panel covers the chat's end edge,
 * so the rail (z-index 7, below the panel) hides behind it. That is the reason
 * the host moved the rail in the first place; the user asked for the 0.2.2
 * placement, and the panel is an on-demand overlay.
 */

import { touchesScope } from '../mutation-scope.ts'
import { claimStyleNode, releaseStyleNode } from '../style-node.ts'

/**
 * The rail slot: the Chat frame's direct child that wraps the rail `<nav>`.
 * `[data-chat-flow]` is the column inside that same frame (see the module
 * doc). `:not([data-chat-flow])` keeps a future column-nested `<nav>` out.
 */
const TURN_NAV_SLOT = ':has([data-chat-flow]) > *:has(> nav):not([data-chat-flow])'

/** `<html>` attribute gating the slot-widening rule on gutter-shaped hosts. */
export const TURN_NAV_GUTTER_ATTR = 'data-cst-turn-nav-gutter'

/**
 * `globalThis` key of the gate-token counter. Same reasoning as
 * `style-node.ts`'s adoption token: a fresh bundle instance starts with fresh
 * module state, so a module-scoped counter would hand two instances the same
 * token. The token lives in the attribute's VALUE (the CSS only tests
 * presence), so a disposer can tell whether the gate still belongs to it —
 * during a bundle handover the new instance may mount and re-probe before the
 * old disposer runs, and an unconditional removal there would drop the new
 * instance's gate and leave the rail anchored to the narrow slot.
 */
const GATE_SEQ_KEY = '__cst_turn_nav_gate_seq__'

/** This instance's gate token; see {@link GATE_SEQ_KEY}. */
function nextGateToken(): string {
  const store = globalThis as unknown as Record<string, number | undefined>
  const next = (store[GATE_SEQ_KEY] ?? 0) + 1
  store[GATE_SEQ_KEY] = next
  return String(next)
}

export const TURN_NAVIGATION_RIGHT_CSS_ID = 'cst-turn-navigation-right'

/**
 * All rules target the end edge. The tick and the focus ring mirror so the
 * marks still point away from the transcript, and the preview flips to the
 * rail's left — exactly the 0.2.2-rc.3 arrangement. Values come from that
 * build's TurnNavigator.module.css (12 px edge inset, 20 px tick, 10 px
 * preview gap, +4 px entrance).
 */
const TURN_NAVIGATION_RIGHT_CSS = `
/* The rail's frame: anchor to the frame's end edge instead of its start. */
${TURN_NAV_SLOT} > nav {
  left: auto;
  right: 12px;
}

/* 0.3.0+ gives the slot only the start gutter. Widening the slot's horizontal
   PADDING restores the frame's end edge as the rail's containing block while
   the content box — the value the host's container query measures — keeps the
   gutter it had, so DSH's own show/hide rule still decides whether the rail
   exists. Each side takes (frame − gutter) / 2: the slot's content already
   spans the gutter, so a plain 50% would overshoot the frame by that gutter
   (measured: a 56.5 px gutter put the rail 44.5 px outside the chat frame).
   The gutter expression restates the host's own width formula; this rule only
   applies to hosts where that formula is in use. Full-bleed hosts (≤0.2.3)
   must not get this: the attribute is only set after the probe measured a
   gutter-shaped slot. */
html[${TURN_NAV_GUTTER_ATTR}] ${TURN_NAV_SLOT} {
  padding-inline: calc((100% - max(0px, calc((100% - var(--dsh-chat-content-width, 100%)) / 2))) / 2);
}

/* The mark tick (20 px) hugs the end edge, and the focus ring follows it. */
${TURN_NAV_SLOT} > nav button::before {
  left: auto;
  right: 0;
  transform-origin: right center;
}
${TURN_NAV_SLOT} > nav button:focus-visible::after {
  inset: 0 0 0 auto;
}

/* The turn preview opens to the LEFT of the rail and enters from the right. */
${TURN_NAV_SLOT} > nav > [role="tooltip"] {
  left: auto;
  right: calc(100% + 10px);
  animation-name: cst-turn-nav-preview-enter-right;
}

@keyframes cst-turn-nav-preview-enter-right {
  from { opacity: 0; transform: translateX(4px); }
  to { opacity: 1; transform: translateX(0); }
}
`

/** Injected stylesheet, owned like every other tweak's. */
export function injectTurnNavigationRightStyles(): () => void {
  let style = document.querySelector<HTMLStyleElement>(`style[data-tweak-css="${TURN_NAVIGATION_RIGHT_CSS_ID}"]`)
  if (style === null) {
    style = document.createElement('style')
    style.dataset.tweak = 'cst'
    style.dataset.tweakCss = TURN_NAVIGATION_RIGHT_CSS_ID
    document.head.appendChild(style)
  }
  const owner = claimStyleNode(style, TURN_NAVIGATION_RIGHT_CSS)
  return () => { releaseStyleNode(style, owner) }
}

/**
 * Whether the mounted slot is the 0.3.0+ gutter shape. `undefined` means "no
 * measurable slot yet", which leaves the decision open for the next mutation.
 */
function probeGutterHost(slot: Element): boolean | undefined {
  const frame = slot.parentElement
  if (frame === null) return undefined
  const frameWidth = frame.getBoundingClientRect().width
  // A hidden frame (background tab, collapsed layout) measures 0; deciding
  // from that would misclassify every host.
  if (frameWidth <= 0) return undefined
  // ≤0.2.3: the slot is absolutely positioned left/right 0, so its border box
  // spans the frame. 0.3.0+: it is only the start gutter (at most half).
  return slot.getBoundingClientRect().width < frameWidth - 1
}

/**
 * Mount the right-side placement. Returns a disposer that removes the
 * stylesheet, the `<html>` gate and the observer.
 */
export function setupTurnNavigationRight(): () => void {
  const cleanupStyle = injectTurnNavigationRightStyles()
  const root = document.documentElement
  // A previous instance may have left the gate on (hot reload, settings
  // remount); measure the host's own layout, not our padding. Keep the value
  // in case the probe has nothing measurable yet — restoring it leaves a live
  // older instance working until a later slot lets this one decide.
  const token = nextGateToken()
  const previousGate = root.getAttribute(TURN_NAV_GUTTER_ATTR)
  root.removeAttribute(TURN_NAV_GUTTER_ATTR)

  let decided = false
  let observer: MutationObserver | undefined

  const probe = (): void => {
    const slot = document.querySelector(TURN_NAV_SLOT)
    if (slot === null) return
    const gutter = probeGutterHost(slot)
    if (gutter === undefined) return
    decided = true
    if (gutter) root.setAttribute(TURN_NAV_GUTTER_ATTR, token)
    else root.removeAttribute(TURN_NAV_GUTTER_ATTR)
    observer?.disconnect()
    observer = undefined
  }

  // An open chat settles synchronously; a later one is caught when its rail
  // slot (or the nav inside it) lands. The scope only lets rail-region
  // batches through, so streaming transcript mutations stay cheap.
  observer = new MutationObserver((records) => {
    if (!touchesScope(records, ':has(> nav)')) return
    probe()
  })
  probe()
  if (!decided) {
    if (previousGate !== null) root.setAttribute(TURN_NAV_GUTTER_ATTR, previousGate)
    observer.observe(document.body, { childList: true, subtree: true })
  }

  return () => {
    observer?.disconnect()
    observer = undefined
    // Only while this instance still owns the gate: a newer instance may have
    // re-adopted the attribute first (see GATE_SEQ_KEY).
    if (root.getAttribute(TURN_NAV_GUTTER_ATTR) === token) root.removeAttribute(TURN_NAV_GUTTER_ATTR)
    cleanupStyle()
  }
}
