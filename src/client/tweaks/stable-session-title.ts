/**
 * dsh-style-tweaks — stable-session-title tweak.
 *
 * Restores the session-row title behaviour DSH shipped through
 * 0.1.6-alpha.1: an overlong title keeps its resting ellipsis at the start
 * of the text and never moves. 0.1.6-alpha.2 added a hover reveal; 0.2.3-alpha.2
 * replaced its moving parts without changing that intent.
 *
 * ## The host mechanism, per release
 *
 * - **0.1.6-alpha.2 → 0.2.2**: `Rows.tsx`'s `revealClippedTitle` scrolled the
 *   clipping title element to its end (`.sessionRow .title` glided there
 *   through `scroll-behavior: smooth`) and hover dropped the ellipsis; leaving
 *   the row snapped the title back. Two attributes on the title span carried
 *   the marquee's edge fades: `data-scrolled` (left edge) and `data-clipped`
 *   (right edge).
 * - **0.2.3-alpha.2+**: the marquee moved into the primitives package as
 *   `useHoverMarquee` + `MarqueeText`. There is no `scrollLeft` any more: the
 *   hook stamps `data-marquee` on the title span and publishes the measured
 *   travel as the `--dsh-marquee-range` / `--dsh-marquee-duration` custom
 *   properties, and `Marquee.module.css` turns that into a `transform`
 *   animation on the inner `_travel` span plus a two-edge `mask-image` on the
 *   title span. `data-scrolled` / `data-clipped` are gone.
 *
 * Both mechanisms are written down here because this file has to hold the
 * tweak on either host; the two attribute blocks below are independent and
 * matching one of them is enough.
 *
 * ## Mechanism
 *
 * The first rule keeps the title at its resting look: `text-overflow:
 * ellipsis` (and `overflow: clip`, a no-op on the new host but still what
 * disables the old host's `scrollLeft` assignment) — both `!important`, so a
 * specificity tie with the host's own hover rules resolves this way.
 *
 * The `data-marquee` block pins the new host's travel in place: dropping the
 * animation on the title span removes the mask's keyframe, and cancelling the
 * inner span's `transform` keeps the text where it rests. `text-overflow`
 * has to be restated because `Marquee.module.css` swaps it to `clip` while
 * `data-marquee` is present — that is exactly the "ellipsis disappears on
 * hover" behaviour this tweak removes.
 *
 * The `data-scrolled` / `data-clipped` block is the pre-0.2.3 host: the title
 * never moves there, so neither edge has a legitimate fade to draw. They are
 * also stamped from the position the marquee *asked* for rather than the
 * element's actual `scrollLeft`, so with the title pinned the left fade would
 * land on its own first characters and stay for as long as the row is hovered.
 *
 * ## Selector safety
 *
 * The scoping is structural: session rows are the workspace browser's
 * `role="treeitem"` elements WITHOUT `aria-expanded` (workspace rows carry
 * it), and the title is the span whose CSS-Modules class ends in `_title`
 * (hashed as `<hash>_title`; the `hoverTitle` of the row's hover card ends
 * in a different local name and does not match). On 0.2.3-alpha.2 the same
 * span is `clsx(css.text, css.title)`, so it still ends in `_title`. An
 * `overflow: clip` box lays out identically to the shipped `overflow: hidden`
 * (both clip in place), so rows whose titles never scroll — the majority —
 * are visually untouched, and on hosts without any marquee the declarations
 * change nothing.
 */

import { claimStyleNode, releaseStyleNode } from '../style-node.ts'

const STABLE_SESSION_TITLE_CSS = `
[role="treeitem"]:not([aria-expanded]) [class$="_title"] {
  overflow: clip !important;
  text-overflow: ellipsis !important;
}

[role="treeitem"]:not([aria-expanded]) [class$="_title"][data-marquee] {
  text-overflow: ellipsis !important;
  mask-image: none !important;
  animation: none !important;
}

[role="treeitem"]:not([aria-expanded]) [class$="_title"][data-marquee] > * {
  animation: none !important;
  transform: none !important;
}

[role="treeitem"]:not([aria-expanded]) [class$="_title"][data-scrolled],
[role="treeitem"]:not([aria-expanded]) [class$="_title"][data-clipped] {
  mask-image: none !important;
}
`

export const STABLE_SESSION_TITLE_CSS_ID = 'cst-stable-session-title'

export function injectStableSessionTitleStyles(): () => void {
  let style = document.querySelector<HTMLStyleElement>(`style[data-tweak-css="${STABLE_SESSION_TITLE_CSS_ID}"]`)
  if (style === null) {
    style = document.createElement('style')
    style.dataset.tweak = 'cst'
    style.dataset.tweakCss = STABLE_SESSION_TITLE_CSS_ID
    document.head.appendChild(style)
  }
  const owner = claimStyleNode(style, STABLE_SESSION_TITLE_CSS)
  return () => { releaseStyleNode(style, owner) }
}
