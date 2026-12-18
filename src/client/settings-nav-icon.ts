/**
 * dsh-style-tweaks - permanent Settings-nav glyph for this plugin's section.
 *
 * Hosts with the `settings.section.icon` slot (DSH 0.2.2+) get the palette
 * glyph through that official list slot: register with the same id as the
 * `settings.section` contribution and the shell renders it inside its own
 * decorative `.navIcon` wrapper, falling back to its default gear when no
 * icon is registered. No DOM observation is needed on those hosts.
 *
 * Older hosts (0.1.7 through 0.2.1) do not declare the icon slot. For them
 * `setupSettingsNavIcon` remains as a DOM fallback: it finds this plugin's
 * labelled nav cell, hides the host SVG and inserts the palette SVG after it.
 * `index.tsx` runs the fallback only while `settings.section.icon` is not
 * declared, and tears it down if the declaration appears later.
 *
 * The shared stylesheet also protects the glyph from `@linxin666/dsh-web-all`'s
 * unconditional eight-cell rail rule, which hides rows 5-8's `.navIcon` and
 * paints a four-square substitute on the cell itself.
 *
 * Size and weight (matched to the gear it replaces): the palette outline is
 * drawn on the 16 grid and scaled by `ICON_SCALE` so its inked diameter lands
 * at 15.05 px; the stroke is divided by the same factor so `STROKE_WIDTH` is
 * the rendered weight while `ICON_SCALE` alone controls the diameter.
 *
 * @module dsh-style-tweaks/client/settings-nav-icon
 */

import { createElement, type ReactNode } from 'react'
import { touchesScope } from './mutation-scope.ts'
import { claimStyleNode, releaseStyleNode } from './style-node.ts'
import { NAV_LIST_SELECTOR, NAV_LIST_WATCH_SELECTOR } from './tweaks/settings-nav-scroll.ts'

/** The label span inside a nav cell (legacy DOM fallback only). */
const NAV_LABEL_SELECTOR = '[class*="_navLabel"]'

/** Marks our glyph; doubles as the stylesheet/fallback removal handle. */
const MARK_ATTR = 'data-cst-nav-icon'
/** Marks a glyph inserted by the legacy DOM fallback (never the slot glyph). */
const LEGACY_MARK_ATTR = 'data-cst-nav-icon-legacy'

/** Marks the displaced DSH glyph, so dispose can un-hide exactly it. */
const HIDDEN_ATTR = 'data-cst-nav-icon-hidden'

/** SVG namespace for the legacy replacement element. */
const SVG_NS = 'http://www.w3.org/2000/svg'

/** Rendered stroke weight of the palette outline. */
const STROKE_WIDTH = 1.25

/** Scale that lands the palette's inked diameter at the host gear's ~15px. */
const ICON_SCALE = 1.0353

/** Centre of the 16 grid, and the pivot the scale is taken about. */
const ICON_CENTER = 8
const ICON_OFFSET = (ICON_CENTER - ICON_CENTER * ICON_SCALE).toFixed(4)
const ICON_STROKE = (STROKE_WIDTH / ICON_SCALE).toFixed(4)
const ICON_TRANSFORM = `matrix(${ICON_SCALE} 0 0 ${ICON_SCALE} ${ICON_OFFSET} ${ICON_OFFSET})`

/** Hand-drawn palette outline on the 16 grid, painted in currentColor. */
const PALETTE_INNER = `<g transform="${ICON_TRANSFORM}">`
  + `<path d="M8 1.333C4.333 1.333 1.333 4.333 1.333 8s3 6.667 6.667 6.667c.617 0 1.099-.497 1.099-1.125 0-.291-.12-.557-.291-.75-.193-.193-.292-.435-.292-.75a1.093 1.093 0 0 1 1.112-1.112h1.331c2.034 0 3.703-1.669 3.703-3.703C14.643 4.008 11.641 1.333 8 1.333z" fill="none" stroke="currentColor" stroke-width="${ICON_STROKE}" stroke-linejoin="round" stroke-linecap="round"/>`
  + '<circle cx="9" cy="4.33" r=".72" fill="currentColor"/>'
  + '<circle cx="11.67" cy="7" r=".72" fill="currentColor"/>'
  + '<circle cx="5.67" cy="5" r=".72" fill="currentColor"/>'
  + '<circle cx="4.33" cy="8.33" r=".72" fill="currentColor"/>'
  + '</g>'

/** Stylesheet id; also the `data-tweak-css` key of the injected node. */
export const SETTINGS_NAV_ICON_CSS_ID = 'cst-settings-nav-icon'

/**
 * The declarations that keep this cell's glyph ours. `!important` outranks
 * `@linxin666/dsh-web-all`'s high-specificity eight-cell blanker:
 * - the glyph itself stays block;
 * - when rendered through the official slot, its `.navIcon` wrapper (hidden
 *   by the other plugin's `> .navIcon { display: none }`) stays flex;
 * - the cell's `::before` substitute is suppressed only for this cell.
 */
const SETTINGS_NAV_ICON_CSS = `
svg[data-cst-nav-icon] { display: block !important; }
[class*="_navCell"]:has(svg[data-cst-nav-icon])::before { content: none !important; }
[class*="_navCell"]:has(> [class*="_navIcon"] > svg[data-cst-nav-icon]) > [class*="_navIcon"] { display: flex !important; }
`

/**
 * Mount the palette glyph through the official `settings.section.icon` slot.
 * @param props.size - requested square edge in pixels (host passes 16).
 * @returns the decorative SVG glyph.
 */
export function SettingsNavGlyph({ size = 16 }: { size?: number }): ReactNode {
  return createElement('svg', {
    'data-cst-nav-icon': '',
    viewBox: '0 0 16 16',
    width: size,
    height: size,
    fill: 'none',
    'aria-hidden': 'true',
    dangerouslySetInnerHTML: { __html: PALETTE_INNER },
  })
}

/**
 * Install {@link SETTINGS_NAV_ICON_CSS} for as long as the caller lives.
 * @returns The disposer that drops the stylesheet when the caller disposes.
 */
export function installSettingsNavIconStyles(): () => void {
  let style = document.querySelector<HTMLStyleElement>(`style[data-tweak-css="${SETTINGS_NAV_ICON_CSS_ID}"]`)
  if (style === null) {
    style = document.createElement('style')
    style.dataset.tweak = 'cst'
    style.dataset.tweakCss = SETTINGS_NAV_ICON_CSS_ID
    document.head.appendChild(style)
  }
  const owner = claimStyleNode(style, SETTINGS_NAV_ICON_CSS)
  return () => { releaseStyleNode(style, owner) }
}

/**
 * HMR duplicate-setup guard for the legacy fallback.
 */
const GLOBAL_KEY = '__cst_settings_nav_icon_cleanup__'

function getGlobalCleanup(): (() => void) | undefined {
  return (window as unknown as Record<string, unknown>)[GLOBAL_KEY] as (() => void) | undefined
}

function setGlobalCleanup(fn: (() => void) | undefined): void {
  ;(window as unknown as Record<string, unknown>)[GLOBAL_KEY] = fn
}

/**
 * Legacy DOM fallback for hosts without the `settings.section.icon` slot.
 * The caller installs the shared stylesheet for the plugin's lifetime.
 *
 * @param label - Resolves this plugin's current localized `nav` string.
 * @returns disposer restoring the host's own glyph.
 */
export function setupSettingsNavIcon(label: () => string): () => void {
  const previous = getGlobalCleanup()
  if (typeof previous === 'function') {
    previous()
    setGlobalCleanup(undefined)
  }

  /** The rail cells whose label is this plugin's section. */
  const cells = (): Element[] => {
    const list = document.querySelector(NAV_LIST_SELECTOR)
    if (list === null) return []
    const wanted = label()
    if (wanted === '') return []
    return Array.from(list.children).filter((cell) => {
      const text = cell.querySelector(NAV_LABEL_SELECTOR)?.textContent?.trim()
      return text === wanted
    })
  }

  /** Swap in the palette for every cell that does not have one yet. */
  const swap = (): void => {
    for (const cell of cells()) {
      if (cell.querySelector(`svg[${MARK_ATTR}]`) !== null) continue
      const original = cell.querySelector('svg')
      if (original === null) continue
      const own = document.createElementNS(SVG_NS, 'svg')
      own.setAttribute(MARK_ATTR, '')
      own.setAttribute(LEGACY_MARK_ATTR, '')
      own.setAttribute('viewBox', '0 0 16 16')
      own.setAttribute('width', '16')
      own.setAttribute('height', '16')
      own.setAttribute('fill', 'none')
      own.setAttribute('aria-hidden', 'true')
      const className = original.getAttribute('class')
      if (className !== null) own.setAttribute('class', className)
      own.innerHTML = PALETTE_INNER
      if (original instanceof SVGElement) original.style.display = 'none'
      original.setAttribute(HIDDEN_ATTR, '')
      original.after(own)
    }
  }

  /** Drop the replacement and hand the rail back to DSH untouched. */
  const restore = (): void => {
    for (const own of document.querySelectorAll(`svg[${LEGACY_MARK_ATTR}]`)) own.remove()
    for (const original of document.querySelectorAll(`svg[${HIDDEN_ATTR}]`)) {
      if (original instanceof SVGElement) original.style.display = ''
      original.removeAttribute(HIDDEN_ATTR)
    }
  }

  let disposed = false
  let queued = false
  const observer = new MutationObserver((records) => {
    if (disposed || queued) return
    if (!touchesScope(records, NAV_LIST_WATCH_SELECTOR)) return
    queued = true
    queueMicrotask(() => {
      queued = false
      if (disposed) return
      if (cells().length === 0) return
      swap()
    })
  })
  observer.observe(document.body, { childList: true, subtree: true })
  swap()

  const cleanup = (): void => {
    if (disposed) return
    disposed = true
    observer.disconnect()
    restore()
    if (getGlobalCleanup() === cleanup) setGlobalCleanup(undefined)
  }
  setGlobalCleanup(cleanup)
  return cleanup
}
