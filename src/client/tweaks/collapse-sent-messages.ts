/**
 * dsh-style-tweaks — collapse-sent-messages tweak.
 *
 * Collapses a long user message once it has been sent, so a pasted log, a
 * spec, or a long explanation no longer pushes the rest of the conversation
 * off screen. The collapsed bubble keeps an eight-line preview with its last
 * lines fading into the bubble, and a round chevron control sits at the
 * bubble's bottom centre, fully inside it: collapsed, it overlaps the faded
 * preview with only a few px below; expanded, it sits in a strip below the
 * final line. Pressing the control reveals the whole message and flips the
 * chevron upwards; pressing it again folds the message. Short messages are
 * left exactly as DSH draws them.
 *
 * ## Anchor
 *
 * There are two user-message surfaces in the wild, and the tweak covers both:
 *
 *   • the host's own bubble, marked `[data-message-bubble]` by `UserContent`
 *     (`packages/client/ui-chat/src/client/chat/UserContent.tsx`) on the
 *     shared `UserMessageBubble` primitive. That marker is deliberately
 *     narrow: assistant markdown and reasoning carry
 *     `data-text-interaction-source` too, so that attribute alone would catch
 *     every answer. The same marker also covers the local submission echo and
 *     pending steering rows, which render through the same
 *     `UserStyleBubble`; that is intended — a long message is collapsed the
 *     moment it appears after Send, not only when its durable row replaces
 *     the echo.
 *   • the `dsh-easyrewrite` plugin's replacement row. It shadows the host's
 *     `conversation.chat.node` entry and draws its own
 *     `div.dsh-easyrewrite-bubble` (click-to-edit) instead, so on a profile
 *     with that plugin the host's `data-message-bubble` never appears. The
 *     class is a plain, hand-written name rather than a CSS-Modules hash,
 *     and the plugin's editing surface (`[data-dsh-easyrewrite="user-editing"]`)
 *     does not use it, so the editor is never treated as a message.
 *
 * The bubble is a factory-slot render (or another plugin's shadow), so this
 * plugin has no render seat inside it. The preview is therefore DOM work:
 *
 *   • the bubble itself carries `data-cst-msg-collapse` (`collapsed` /
 *     `expanded`) plus this instance's owner token, and its box is clamped
 *     with an inline `max-height` while the stylesheet zeroes the bottom
 *     padding, clips the overflow and paints the bottom fade;
 *   • a `button.cst-msg-collapse-toggle` is inserted directly after it in the
 *     bubble's own stack (`.userStack`, a flex column aligned to the end).
 *     The button is out of flow and absolutely positioned inside the bubble
 *     near its bottom edge, centred on the bubble: a child of the clamped
 *     bubble would be clipped by `overflow: hidden`, and putting it in flow
 *     would add a row. Collapsed, the bubble keeps only a few px below the
 *     control and the control overlaps the faded line; expanded, the bottom
 *     padding is one control plus its gaps tall so the final line stays
 *     clear. Its parent becomes the containing block (made
 *     `position: relative` only if it was static, and restored when this
 *     bubble is released), so the control follows the bubble's real bottom
 *     however tall it is.
 *
 * Neither node is React-managed, so React re-renders do not normally touch
 * them. The MutationObserver re-inserts the button if a commit does drop it,
 * which is why the gate also watches removals of the button's class even
 * though it ignores streaming mutations elsewhere in the transcript.
 *
 * ## Height and threshold
 *
 * The height is computed from the bubble's own computed line box rather than
 * hard-coded: the host draws user text at `line-height: calc(22px + var(--dsh-
 * content-font-delta))` inside a 10 px top/bottom padding (easyrewrite uses
 * 8 px), and a reader may change the content font size. `VISIBLE_LINES` line
 * boxes plus the top padding are clamped; collapsed, the bottom padding is
 * only the few px below the control, so the control overlaps the faded last
 * line as in the reference. With a content-box clamp the first overflow line
 * paints into that strip, so the strip is painted solid above the content and
 * the fade above it hides the cut. Expanded, the bottom padding is one
 * control plus its gaps tall, keeping the final line clear. `box-sizing` is
 * honoured both ways because the bubble has no box-sizing rule of its own —
 * the inline `max-height` means content-box there and border-box on a host
 * that adds the global reset.
 *
 * The decision to decorate at all is measured in CONTENT height, i.e.
 * `scrollHeight` minus both paddings, which stays stable while the bubble is
 * collapsed (the bottom padding is then zero, and `scrollHeight` still
 * reports the full content). A message must exceed `VISIBLE_LINES +
 * COLLAPSE_MARGIN_LINES` lines before a control is worth showing; a message
 * that merely grazes the preview stays untouched. `scrollHeight` is read
 * while collapsed as well, so an expanded bubble that is narrowed (the
 * sidebar opens, the window shrinks) can be re-evaluated without first
 * expanding it.
 *
 * ## State
 *
 * Collapsed is the default every time a bubble is first decorated; the
 * reader's `expanded` choice lives in this instance's `states` map, keyed by
 * the bubble element. A settings change re-mounts every tweak: the host's
 * bubble elements survive, but the map does not, so the new instance decorates
 * them from a clean slate and they read collapsed again. Re-opening a session
 * or reloading the page does the same, which is the "default collapsed" half
 * of the setting. Turning the tweak off restores the inline box and removes
 * every control, with no state kept for the next mount.
 *
 * @module dsh-style-tweaks/client/tweaks/collapse-sent-messages
 */

import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type { TranslateNS } from '@deepseek-ai/dsh-client-ui-slots'
// Activates the client Context declarations (`ctx.locale`) and this plugin's
// own `style-tweaks` namespace key map.
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '../i18n.ts'
import { touchesScope } from '../mutation-scope.ts'
import { claimNode, claimStyleNode, releaseNode, releaseStyleNode } from '../style-node.ts'

/**
 * The user-message surfaces this tweak decorates (see the module doc):
 * the host's own marker and the `dsh-easyrewrite` replacement's class.
 */
const MESSAGE_BUBBLE = '[data-message-bubble], .dsh-easyrewrite-bubble'

/** This tweak's state attribute on that bubble. */
export const COLLAPSE_STATE_ATTR = 'data-cst-msg-collapse'

/**
 * Owner token on the bubble and on the control. A bubble is a host node, so
 * it cannot go through `claimNode` (whose disposer removes the node); the
 * token is written by hand and checked before the attributes are removed.
 */
const OWNER_ATTR = 'data-cst-msg-owner'

/** `globalThis` key of the ownership counter (same reasoning as `style-node.ts`). */
const OWNER_SEQ_KEY = '__cst_collapse_msg_seq__'

/** The control this tweak inserts after the bubble. */
export const TOGGLE_CLASS = 'cst-msg-collapse-toggle'
const TOGGLE_SELECTOR = `.${TOGGLE_CLASS}`

/** Diameter of the round control, in px. Kept in step with the stylesheet. */
const TOGGLE_SIZE = 26

/**
 * Bottom gap below the control while the message is collapsed. The control
 * deliberately overlaps the faded last line here, so the strip under it is
 * only a few pixels tall — the band is not a separate empty shelf.
 */
const COLLAPSED_TOGGLE_INSET = 4

/** Bottom gap below the control while the message is expanded. */
const EXPANDED_TOGGLE_INSET = 8

/** Bottom padding while collapsed: just the gap below the control. */
const COLLAPSED_BAND = COLLAPSED_TOGGLE_INSET

/** Bottom padding while expanded: the control plus a gap above and below it. */
const EXPANDED_BAND = TOGGLE_SIZE + EXPANDED_TOGGLE_INSET * 2

/** Line boxes kept visible while collapsed. */
const VISIBLE_LINES = 8

/**
 * Extra lines a message must hold beyond the preview before collapsing is
 * worth a control. Two lines keeps a message that just grazes the preview
 * exactly as the host drew it.
 */
const COLLAPSE_MARGIN_LINES = 2

/** CSS node id (the plugin's `cst-` namespace). */
export const COLLAPSE_SENT_MESSAGES_CSS_ID = 'cst-collapse-sent-messages'

/** HMR duplicate-setup guard (same pattern as the other DOM-patching tweaks). */
const GLOBAL_KEY = '__cst_collapse_sent_messages_cleanup__'
function getGlobalCleanup(): (() => void) | undefined {
  return (window as unknown as Record<string, unknown>)[GLOBAL_KEY] as (() => void) | undefined
}
function setGlobalCleanup(fn: (() => void) | undefined): void {
  ;(window as unknown as Record<string, unknown>)[GLOBAL_KEY] = fn
}

/**
 * This instance's owner token. A fresh bundle instance starts with fresh
 * module state, so the counter lives on `globalThis` (the same reason
 * `style-node.ts` keeps its adoption counter there).
 */
function nextOwnerToken(): string {
  const store = globalThis as unknown as Record<string, number | undefined>
  const next = (store[OWNER_SEQ_KEY] ?? 0) + 1
  store[OWNER_SEQ_KEY] = next
  return String(next)
}

/** One decorated bubble. */
interface BubbleState {
  /** Whether the reader opened this message. */
  expanded: boolean
  /** The injected control (recreated only when the host drops it). */
  toggle: HTMLButtonElement
  /** Claim token stamped on `toggle` by this instance. */
  toggleToken: string
  /** Inline values the host had before the first collapse. */
  originalMaxHeight: string
  /** The bubble's parent, which is the control's containing block. */
  parent?: HTMLElement
  /** Whether this instance changed that parent's inline `position`. */
  parentPositionSet: boolean
  /** The parent's inline `position` value to put back. */
  originalParentPosition: string
  /** Click listener, kept so cleanup can detach it from an adopted node. */
  onClick: (event: MouseEvent) => void
}

/**
 * The control's skin: a small round chevron button pinned to the centre of
 * the bubble's bottom edge, plus the fade that lets the preview dissolve
 * instead of ending on a hard cut. The button itself is out of flow (its
 * `left` / `top` are written by {@link positionToggle} from the bubble's
 * measured box), so it never adds a row to the host's layout.
 */
const COLLAPSE_SENT_MESSAGES_CSS = `
/* The two states reserve different bottom strips. Collapsed keeps only the
   few pixels below the control: the control overlaps the faded last line, as
   in the reference. Expanded reserves the control plus a gap above and below
   it, so it never covers the final line. The important flag is load-bearing
   for easyrewrite's inline padding shorthand. */
[${COLLAPSE_STATE_ATTR}="collapsed"] {
  position: relative;
  overflow: hidden !important;
  padding-bottom: ${COLLAPSED_BAND}px !important;
}
[${COLLAPSE_STATE_ATTR}="expanded"] {
  padding-bottom: ${EXPANDED_BAND}px !important;
}
/* The preview's last two line boxes dissolve into the bubble's own colour.
   The fade stops at the top of the collapsed strip; that strip is painted
   solid below, which also hides the first overflow line that runs into the
   bottom padding (content-box max-height clips the content box, not the
   padding box). The colour is written by the tweak: it is the bubble's
   computed background composited over the page, because easyrewrite's bubble
   fill is translucent. */
[${COLLAPSE_STATE_ATTR}="collapsed"]::before {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: ${COLLAPSED_BAND}px;
  height: calc(2 * (22px + var(--dsh-content-font-delta, 0px)));
  background: linear-gradient(to bottom, transparent 0%, var(--cst-msg-fade, transparent) 82%);
  pointer-events: none;
}
[${COLLAPSE_STATE_ATTR}="collapsed"]::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: ${COLLAPSED_BAND}px;
  background: var(--cst-msg-fade, transparent);
  pointer-events: none;
}

.${TOGGLE_CLASS} {
  position: absolute;
  z-index: 3;
  display: grid;
  place-items: center;
  width: ${TOGGLE_SIZE}px;
  height: ${TOGGLE_SIZE}px;
  padding: 0;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 50%;
  background: var(--dsw-alias-bg-layer-1, #fff);
  color: var(--dsw-alias-label-secondary);
  box-shadow: 0 1px 4px rgba(0, 0, 0, .16);
  cursor: pointer;
  transform: translateX(-50%);
  user-select: none;
}
.${TOGGLE_CLASS}::before {
  content: '';
  width: 5px;
  height: 5px;
  margin-top: -3px;
  border-right: 1.5px solid currentColor;
  border-bottom: 1.5px solid currentColor;
  transform: rotate(45deg);
}
.${TOGGLE_CLASS}[aria-expanded="true"]::before {
  margin-top: 0;
  transform: rotate(225deg);
}
.${TOGGLE_CLASS}:hover {
  color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1, #fff));
}
.${TOGGLE_CLASS}:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 2px;
}
`

/** One computed colour, split into channels so fills can be composited. */
interface Rgba {
  r: number
  g: number
  b: number
  a: number
}

/** Parse the `rgb()` / `rgba()` form Chromium returns from getComputedStyle. */
function parseColor(value: string): Rgba | undefined {
  const match = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)$/i.exec(value)
  if (match === null) return undefined
  const [, r, g, b, a] = match
  return {
    r: Number(r),
    g: Number(g),
    b: Number(b),
    a: a === undefined ? 1 : Number(a),
  }
}

/**
 * The opaque colour a bubble actually paints: its own fill composited over
 * the nearest opaque ancestor fill.
 *
 * The fade overlay needs this because easyrewrite's bubble background is a
 * translucent hover fill (`rgba(38, 49, 72, 0.06)` in the light theme) — a
 * gradient ending in that colour would leave the text 94% visible. Compositing
 * the bubble over its ancestor chain gives the solid colour the eye sees, so
 * the last two lines can dissolve into the bubble itself. The host bubble's
 * fill is already opaque and comes back unchanged.
 * @param element - The message bubble.
 * @returns A CSS `rgb(...)` colour (or the raw fill when it cannot be parsed).
 */
function effectiveBackground(element: HTMLElement): string {
  const styles = getComputedStyle(element)
  const own = parseColor(styles.backgroundColor)
  if (own === undefined || own.a >= 1) return styles.backgroundColor
  const layers: Rgba[] = []
  let base: Rgba = { r: 255, g: 255, b: 255, a: 1 }
  let node = element.parentElement
  while (node !== null) {
    const color = parseColor(getComputedStyle(node).backgroundColor)
    if (color !== undefined && color.a > 0) {
      if (color.a >= 1) {
        base = color
        break
      }
      layers.push(color)
    }
    node = node.parentElement
  }
  let { r, g, b } = base
  // `layers` is nearest-first; paint from the farthest translucent layer.
  for (let index = layers.length - 1; index >= 0; index -= 1) {
    const layer = layers[index]
    if (layer === undefined) continue
    r = layer.r * layer.a + r * (1 - layer.a)
    g = layer.g * layer.a + g * (1 - layer.a)
    b = layer.b * layer.a + b * (1 - layer.a)
  }
  r = own.r * own.a + r * (1 - own.a)
  g = own.g * own.a + g * (1 - own.a)
  b = own.b * own.a + b * (1 - own.a)
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`
}

/** Inject (or adopt) this tweak's stylesheet. */
function injectStyles(): () => void {
  let style = document.querySelector<HTMLStyleElement>(`style[data-tweak-css="${COLLAPSE_SENT_MESSAGES_CSS_ID}"]`)
  if (style === null) {
    style = document.createElement('style')
    style.dataset.tweak = 'cst'
    style.dataset.tweakCss = COLLAPSE_SENT_MESSAGES_CSS_ID
    document.head.appendChild(style)
  }
  const owner = claimStyleNode(style, COLLAPSE_SENT_MESSAGES_CSS)
  return () => { releaseStyleNode(style, owner) }
}

/**
 * Mount the collapse behaviour on every user message bubble the host renders.
 * @param ctx - Client context; used only for this plugin's own locale seat.
 * @returns The disposer, which restores every bubble to its stock box.
 */
export function setupCollapseSentMessages(ctx: ClientContext): () => void {
  const previous = getGlobalCleanup()
  if (typeof previous === 'function') {
    previous()
    setGlobalCleanup(undefined)
  }

  const t: TranslateNS<'style-tweaks'> = ctx.locale.bind('style-tweaks')
  const token = nextOwnerToken()
  const removeStyles = injectStyles()

  let disposed = false
  const states = new Map<HTMLElement, BubbleState>()
  const observed = new Set<HTMLElement>()

  /**
   * Re-evaluate one bubble with the CURRENT layout. The bubble is measured
   * while it may still be collapsed: `scrollHeight` reports the full content
   * even behind `overflow: hidden`, and subtracting the current paddings
   * gives the same content height in both states.
   */
  const syncBubble = (bubble: HTMLElement): void => {
    if (disposed) return
    if (!bubble.isConnected) {
      dropState(bubble)
      unobserve(bubble)
      return
    }
    if (!observed.has(bubble)) {
      observed.add(bubble)
      resizeObserver.observe(bubble)
    }
    const styles = getComputedStyle(bubble)
    const lineHeight = Number.parseFloat(styles.lineHeight)
    // `normal` (NaN) means the host stopped giving this box a usable line
    // height; leave it alone rather than inventing a crop.
    if (!Number.isFinite(lineHeight) || lineHeight <= 0) return
    const paddingTop = Number.parseFloat(styles.paddingTop) || 0
    const paddingBottom = Number.parseFloat(styles.paddingBottom) || 0
    const contentHeight = bubble.scrollHeight - paddingTop - paddingBottom
    // A bubble inside a hidden session view has no layout yet; the first
    // non-zero ResizeObserver entry will run this again.
    if (contentHeight <= 0) return
    const long = contentHeight > (VISIBLE_LINES + COLLAPSE_MARGIN_LINES) * lineHeight
    let state = states.get(bubble)
    if (!long) {
      if (state !== undefined) dropState(bubble)
      return
    }
    state ??= adoptState(bubble)
    ensureToggle(bubble, state)
    if (state.expanded) expandBubble(bubble, state)
    else collapseBubble(bubble, styles.boxSizing, lineHeight, paddingTop, effectiveBackground(bubble))
    syncToggle(state)
    // Last: the bubble's height is final after the collapse/expand above, so
    // the control lands on its real bottom edge.
    positionToggle(bubble, state)
  }

  /** The initial ResizeObserver delivery only schedules the same sync. */
  const resizeObserver = new ResizeObserver((entries) => {
    if (disposed) return
    for (const entry of entries) {
      const target = entry.target
      if (target instanceof HTMLElement) scheduleBubble(target)
    }
  })

  /**
   * Capture the host's inline box and create this bubble's control. A
   * leftover collapse from an instance whose cleanup never ran is unwound
   * first, so `originalMaxHeight` is the host's value rather than the stale
   * clamp.
   */
  const adoptState = (bubble: HTMLElement): BubbleState => {
    if (bubble.hasAttribute(COLLAPSE_STATE_ATTR) && bubble.getAttribute(OWNER_ATTR) !== token) {
      // A previous version of this tweak wrote these inline; clear them so
      // the host's own box is what gets captured below.
      bubble.style.maxHeight = ''
      bubble.style.paddingBottom = ''
      bubble.style.overflow = ''
    }
    bubble.setAttribute(OWNER_ATTR, token)
    const toggle = document.createElement('button')
    toggle.type = 'button'
    toggle.className = TOGGLE_CLASS
    const state: BubbleState = {
      expanded: bubble.getAttribute(COLLAPSE_STATE_ATTR) === 'expanded',
      toggle,
      toggleToken: '',
      originalMaxHeight: bubble.style.maxHeight,
      parentPositionSet: false,
      originalParentPosition: '',
      onClick: () => {},
    }
    state.onClick = (event: MouseEvent): void => {
      event.stopPropagation()
      const current = states.get(bubble)
      if (current === undefined) return
      current.expanded = !current.expanded
      syncBubble(bubble)
    }
    toggle.addEventListener('click', state.onClick)
    states.set(bubble, state)
    return state
  }

  /**
   * Make sure the control is the bubble's immediate next sibling. Keeping the
   * button out of the clamped box is what makes it clickable while collapsed;
   * a React commit that drops or moves it is repaired here, and the adoption
   * token is refreshed so a stale disposer cannot delete the node this
   * instance now owns.
   */
  const ensureToggle = (bubble: HTMLElement, state: BubbleState): void => {
    const next = bubble.nextElementSibling
    if (next !== null && next !== state.toggle && next.matches(TOGGLE_SELECTOR)) next.remove()
    const inPlace = state.toggle.parentElement === bubble.parentElement
      && state.toggle.previousElementSibling === bubble
    if (!inPlace) bubble.insertAdjacentElement('afterend', state.toggle)
    state.toggleToken = claimNode(state.toggle)
  }

  /**
   * Put the round control on the centre of the bubble's bottom edge.
   *
   * The button is out of flow, so its containing block is the bubble's parent
   * (the host's `.userStack` or easyrewrite's row) — the same flex column the
   * bubble lives in. `offsetLeft` / `offsetTop` are measured after making that
   * parent `position: relative` when it was static, so both the offsets and
   * the absolute `left` / `top` use the same padding box. `translateX(-50%)`
   * in the stylesheet turns `left` into the bubble's horizontal centre. The
   * parent's inline position is restored when this bubble is released; an
   * already-positioned parent is left alone.
   * @param bubble - The decorated bubble.
   * @param state - Its control state.
   */
  const positionToggle = (bubble: HTMLElement, state: BubbleState): void => {
    const parent = bubble.parentElement
    if (parent === null) return
    if (state.parent !== parent) {
      if (state.parentPositionSet && state.parent !== undefined) {
        state.parent.style.position = state.originalParentPosition
      }
      state.parent = parent
      state.parentPositionSet = getComputedStyle(parent).position === 'static'
      state.originalParentPosition = parent.style.position
      if (state.parentPositionSet) parent.style.position = 'relative'
    }
    const left = `${Math.round((bubble.offsetLeft + bubble.offsetWidth / 2) * 100) / 100}px`
    // Collapsed: overlap the faded last line, a few px above the bottom edge.
    // Expanded: sit in the reserved strip below the final line.
    const inset = state.expanded ? EXPANDED_TOGGLE_INSET : COLLAPSED_TOGGLE_INSET
    const top = `${Math.round((bubble.offsetTop + bubble.offsetHeight - inset - TOGGLE_SIZE) * 100) / 100}px`
    if (state.toggle.style.left !== left) state.toggle.style.left = left
    if (state.toggle.style.top !== top) state.toggle.style.top = top
  }

  /** Clamp the bubble to the preview height, honouring its current box model. */
  const collapseBubble = (
    bubble: HTMLElement,
    boxSizing: string,
    lineHeight: number,
    paddingTop: number,
    backgroundColor: string,
  ): void => {
    const contentHeight = VISIBLE_LINES * lineHeight
    // Border-box max-height has to carry the collapsed strip as well; in the
    // content-box model the strip lives in the padding, outside the max-height.
    const maxHeight = boxSizing === 'border-box'
      ? contentHeight + paddingTop + COLLAPSED_BAND
      : contentHeight
    const maxHeightPx = `${Math.round(maxHeight * 100) / 100}px`
    if (bubble.style.maxHeight !== maxHeightPx) bubble.style.maxHeight = maxHeightPx
    // The fade is the bubble's own computed fill, so it dissolves into the
    // surface instead of assuming one theme token.
    if (bubble.style.getPropertyValue('--cst-msg-fade') !== backgroundColor) {
      bubble.style.setProperty('--cst-msg-fade', backgroundColor)
    }
    if (bubble.getAttribute(COLLAPSE_STATE_ATTR) !== 'collapsed') {
      bubble.setAttribute(COLLAPSE_STATE_ATTR, 'collapsed')
    }
  }

  /** Put the host's box back while keeping the row decorated. */
  const expandBubble = (bubble: HTMLElement, state: BubbleState): void => {
    if (bubble.style.maxHeight !== state.originalMaxHeight) bubble.style.maxHeight = state.originalMaxHeight
    if (bubble.style.getPropertyValue('--cst-msg-fade') !== '') bubble.style.removeProperty('--cst-msg-fade')
    if (bubble.getAttribute(COLLAPSE_STATE_ATTR) !== 'expanded') {
      bubble.setAttribute(COLLAPSE_STATE_ATTR, 'expanded')
    }
  }

  /** Keep the control's tooltip and ARIA state in step with the bubble. */
  const syncToggle = (state: BubbleState): void => {
    const label = state.expanded
      ? t('tweak.collapseSentMessages.collapse')
      : t('tweak.collapseSentMessages.expand')
    if (state.toggle.getAttribute('aria-label') !== label) state.toggle.setAttribute('aria-label', label)
    if (state.toggle.title !== label) state.toggle.title = label
    // The visible mark is the stylesheet's chevron; an older build left a
    // text label in the button, so clear it when adopting one.
    if (state.toggle.textContent !== '') state.toggle.textContent = ''
    const expanded = String(state.expanded)
    if (state.toggle.getAttribute('aria-expanded') !== expanded) {
      state.toggle.setAttribute('aria-expanded', expanded)
    }
  }

  /** Forget a bubble this instance decorated and restore the host's box. */
  const dropState = (bubble: HTMLElement): void => {
    const state = states.get(bubble)
    if (state === undefined) return
    state.toggle.removeEventListener('click', state.onClick)
    releaseNode(state.toggle, state.toggleToken)
    if (bubble.getAttribute(OWNER_ATTR) === token) {
      bubble.style.maxHeight = state.originalMaxHeight
      bubble.style.removeProperty('--cst-msg-fade')
      if (state.parentPositionSet && state.parent !== undefined) {
        state.parent.style.position = state.originalParentPosition
      }
      bubble.removeAttribute(COLLAPSE_STATE_ATTR)
      bubble.removeAttribute(OWNER_ATTR)
    }
    states.delete(bubble)
  }

  const unobserve = (bubble: HTMLElement): void => {
    if (!observed.delete(bubble)) return
    resizeObserver.unobserve(bubble)
  }

  // ── coalesced sweeps ───────────────────────────────────────────────────
  // A mutation batch or a burst of ResizeObserver entries runs one microtask
  // later, so a streamed answer's hundreds of child-list records never turn
  // into hundreds of layout reads. `fullScan` wins over the small batch: a
  // mount (or a control dropped by a commit) needs the whole document walk.
  let fullScan = false
  let scheduled = false
  const pending = new Set<HTMLElement>()

  const flush = (): void => {
    scheduled = false
    if (disposed) {
      pending.clear()
      fullScan = false
      return
    }
    if (fullScan) {
      fullScan = false
      pending.clear()
      for (const bubble of document.querySelectorAll<HTMLElement>(MESSAGE_BUBBLE)) syncBubble(bubble)
    } else {
      const batch = [...pending]
      pending.clear()
      for (const bubble of batch) syncBubble(bubble)
    }
    // A row the host unmounted keeps its state and observer entry otherwise.
    for (const bubble of [...states.keys()]) if (!bubble.isConnected) dropState(bubble)
    for (const bubble of [...observed]) if (!bubble.isConnected) unobserve(bubble)
  }

  const scheduleBubble = (bubble: HTMLElement): void => {
    if (disposed) return
    pending.add(bubble)
    if (scheduled) return
    scheduled = true
    queueMicrotask(flush)
  }

  const scheduleAll = (): void => {
    if (disposed) return
    fullScan = true
    if (scheduled) return
    scheduled = true
    queueMicrotask(flush)
  }

  /**
   * Whether a mutation batch can have touched a decorated region. The
   * transcript streams assistant markdown constantly; those records must be
   * dropped without a document-wide query. `touchesScope` covers bubbles
   * mounted, removed, or edited; the extra pass is the one case it cannot
   * see: React removing the control itself, whose target is the bubble's
   * stack rather than the bubble.
   */
  const touchesMessages = (records: readonly MutationRecord[]): boolean => {
    if (touchesScope(records, MESSAGE_BUBBLE)) return true
    for (const record of records) {
      for (const node of record.removedNodes) {
        if (!(node instanceof Element)) continue
        if (node.matches(TOGGLE_SELECTOR) || node.querySelector(TOGGLE_SELECTOR) !== null) return true
      }
    }
    return false
  }

  const observer = new MutationObserver((records) => {
    if (disposed) return
    if (touchesMessages(records)) scheduleAll()
  })
  observer.observe(document.body, { childList: true, subtree: true })

  /**
   * The fade colour is the bubble's fill composited over the page, so a theme
   * switch (light ↔ dark, or the system preference while the host follows it)
   * makes every cached colour stale. The host writes `color-scheme` on
   * `<html>`; the same style attribute also carries layout variables, so only
   * a real colour-scheme change schedules a sweep. `data-ds-theme-source`
   * changes are taken as a theme switch as well.
   */
  let colorScheme = document.documentElement.style.colorScheme
  const themeObserver = new MutationObserver((records) => {
    if (disposed) return
    const next = document.documentElement.style.colorScheme
    const sourceChanged = records.some((record) => record.attributeName === 'data-ds-theme-source')
    if (next === colorScheme && !sourceChanged) return
    colorScheme = next
    scheduleAll()
  })
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['style', 'data-ds-theme-source'],
  })

  /**
   * A content-font change rewrites the body's font variables. The collapsed
   * bubble's clamp is an inline px value derived from the old line box, and a
   * width-neutral font change would not deliver a ResizeObserver entry, so
   * compare just the two font variables after a body style mutation and
   * rescan when they actually move.
   */
  const readFontSignature = (): string => {
    const styles = getComputedStyle(document.body)
    return `${styles.getPropertyValue('--dsh-content-font-size')}|${styles.getPropertyValue('--dsh-content-font-delta')}`
  }
  let fontSignature = readFontSignature()
  const fontObserver = new MutationObserver(() => {
    if (disposed) return
    const next = readFontSignature()
    if (next === fontSignature) return
    fontSignature = next
    scheduleAll()
  })
  fontObserver.observe(document.body, { attributes: true, attributeFilter: ['style'] })

  // Rows already on screen when the tweak mounts (opening a session, toggling
  // the setting, or a bundle reload). A hidden view is measured again by its
  // first ResizeObserver entry.
  scheduleAll()

  const cleanup = (): void => {
    if (disposed) return
    disposed = true
    observer.disconnect()
    themeObserver.disconnect()
    fontObserver.disconnect()
    resizeObserver.disconnect()
    pending.clear()
    fullScan = false
    for (const bubble of [...states.keys()]) dropState(bubble)
    states.clear()
    observed.clear()
    removeStyles()
    if (getGlobalCleanup() === cleanup) setGlobalCleanup(undefined)
  }
  setGlobalCleanup(cleanup)
  return cleanup
}
