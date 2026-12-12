/**
 * dsh-style-tweaks — tweak registry.
 *
 * Central catalogue of all CSS tweaks the plugin can inject. Each tweak is
 * described once here; the client iterates this list to (a) render Settings
 * panel toggles and (b) mount / unmount the corresponding styles live.
 */

export interface TweakDescriptor {
  /** Unique id, e.g. "keep-turn-rail". Doubles as the DOM data-tweak id. */
  readonly id: string
  /** Settings document field name, e.g. "keepTurnRail". */
  readonly settingKey: string
  /** Default value when the field is absent from the settings document. */
  readonly defaultEnabled: boolean
  /** i18n key for the toggle label in the Settings panel. */
  readonly titleKey: string
  /** i18n key for the one-line description shown next to the toggle. */
  readonly descriptionKey: string
  /**
   * Optional Settings-row gate: while the named field holds this value, the
   * row is not rendered at all (hidden, never greyed out — the same rule the
   * dependent numeric fields follow). The stored value keeps working: the
   * live mount still keys off `settingKey`, only the row disappears.
   */
  readonly hiddenWhen?: {
    readonly field: string
    readonly value: boolean
  }
}

/** All tweaks, in display order. Add new entries here. */
export const TWEAKS: readonly TweakDescriptor[] = [
  {
    id: 'stable-session-title',
    settingKey: 'stableSessionTitle',
    // Off: the hover reveal is 0.1.6-alpha.2's shipped affordance; opting
    // back into the pre-alpha.1 always-ellipsis resting title is opt-in.
    defaultEnabled: false,
    titleKey: 'tweak.stableSessionTitle.title',
    descriptionKey: 'tweak.stableSessionTitle.description',
  },
  {
    id: 'hide-session-hover-actions',
    settingKey: 'hideSessionHoverActions',
    // Off: the archive / pin hover buttons are the host's shipped affordance;
    // taking them off the row is opt-in.
    defaultEnabled: false,
    titleKey: 'tweak.hideSessionHoverActions.title',
    descriptionKey: 'tweak.hideSessionHoverActions.description',
  },
  {
    id: 'keep-turn-rail',
    settingKey: 'keepTurnRail',
    defaultEnabled: false,
    titleKey: 'tweak.keepTurnRail.title',
    descriptionKey: 'tweak.keepTurnRail.description',
  },
  {
    id: 'turn-navigation-right',
    settingKey: 'turnNavigationRight',
    // Off: the start-edge placement is what 0.2.3-alpha.1+ ships; putting the
    // 0.2.2 right-edge arrangement back is opt-in.
    defaultEnabled: false,
    titleKey: 'tweak.turnNavigationRight.title',
    descriptionKey: 'tweak.turnNavigationRight.description',
  },
  {
    id: 'code-block-flush-top',
    settingKey: 'codeBlockFlushTop',
    defaultEnabled: true,
    titleKey: 'tweak.codeBlockFlushTop.title',
    descriptionKey: 'tweak.codeBlockFlushTop.description',
  },
  {
    id: 'collapse-sent-messages',
    settingKey: 'collapseSentMessages',
    // On: the user asked for long sent messages to read collapsed by default;
    // short messages are untouched and the switch restores the stock view.
    defaultEnabled: true,
    titleKey: 'tweak.collapseSentMessages.title',
    descriptionKey: 'tweak.collapseSentMessages.description',
  },
  {
    id: 'project-running-indicator',
    settingKey: 'projectRunningIndicator',
    defaultEnabled: true,
    titleKey: 'tweak.projectRunningIndicator.title',
    descriptionKey: 'tweak.projectRunningIndicator.description',
  },
  {
    id: 'locate-current-session',
    settingKey: 'locateCurrentSession',
    defaultEnabled: true,
    titleKey: 'tweak.locateCurrentSession.title',
    descriptionKey: 'tweak.locateCurrentSession.description',
  },
  {
    id: 'settings-nav-scroll',
    settingKey: 'settingsNavScroll',
    defaultEnabled: true,
    titleKey: 'tweak.settingsNavScroll.title',
    descriptionKey: 'tweak.settingsNavScroll.description',
  },
  {
    id: 'plugin-panel-scroll',
    settingKey: 'pluginPanelScroll',
    defaultEnabled: true,
    titleKey: 'tweak.pluginPanelScroll.title',
    descriptionKey: 'tweak.pluginPanelScroll.description',
  },
  {
    id: 'sidebar-middle-click-close',
    settingKey: 'sidebarMiddleClickClose',
    defaultEnabled: true,
    titleKey: 'tweak.sidebarMiddleClickClose.title',
    descriptionKey: 'tweak.sidebarMiddleClickClose.description',
  },
  {
    id: 'legacy-stats-line',
    settingKey: 'legacyStatsLine',
    defaultEnabled: false,
    titleKey: 'tweak.legacyStatsLine.title',
    descriptionKey: 'tweak.legacyStatsLine.description',
  },
  {
    id: 'pills-cache-hit-decimals',
    settingKey: 'pillsCacheHitDecimals',
    defaultEnabled: false,
    titleKey: 'tweak.pillsCacheHitDecimals.title',
    descriptionKey: 'tweak.pillsCacheHitDecimals.description',
  },
  {
    id: 'turn-time-pill',
    settingKey: 'turnTimePill',
    // Off: the pill is the affordance 0.1.7-alpha.1 removed; putting it back
    // is opt-in, like the other restorations of dropped chrome.
    defaultEnabled: false,
    titleKey: 'tweak.turnTimePill.title',
    descriptionKey: 'tweak.turnTimePill.description',
  },
  {
    id: 'turn-process-counts',
    settingKey: 'turnProcessCounts',
    // On: the header's elapsed time is 0.1.7-alpha.1's shipped label; this
    // restores the 0.1.6 tally next to it by default, so Desktop and Web
    // expose the same process-group counts.
    defaultEnabled: true,
    titleKey: 'tweak.turnProcessCounts.title',
    descriptionKey: 'tweak.turnProcessCounts.description',
  },
  {
    id: 'legacy-running-header',
    settingKey: 'legacyRunningHeader',
    // Off: 0.2.0's blue live-tail row is the shipped answer to the header
    // drifting away from the composer, so putting 0.1.7's mid-turn heading
    // back is a reading preference, not a repair. Older hosts already draw it.
    defaultEnabled: false,
    titleKey: 'tweak.legacyRunningHeader.title',
    descriptionKey: 'tweak.legacyRunningHeader.description',
  },
  {
    id: 'opaque-stat-dialogs',
    settingKey: 'opaqueStatDialogs',
    // Off: the translucent frosted material is 0.1.7-alpha.1's shipped look;
    // restoring 0.1.6's opaque fill on the stat dialogs is opt-in.
    defaultEnabled: false,
    titleKey: 'tweak.opaqueStatDialogs.title',
    descriptionKey: 'tweak.opaqueStatDialogs.description',
  },
  {
    id: 'legacy-context-meter',
    settingKey: 'legacyContextMeter',
    // Off: the capsule is 0.1.6-alpha.2's shipped affordance; the pre-alpha.2
    // in-card ring is opt-in.
    defaultEnabled: false,
    titleKey: 'tweak.legacyContextMeter.title',
    descriptionKey: 'tweak.legacyContextMeter.description',
  },
  {
    id: 'context-pill-no-tooltip',
    settingKey: 'contextPillNoTooltip',
    defaultEnabled: false,
    titleKey: 'tweak.contextPillNoTooltip.title',
    descriptionKey: 'tweak.contextPillNoTooltip.description',
    // Dependent row: the switch names the capsule, which the legacy ring
    // replaces (and hides) — with the ring on there is no capsule left to
    // govern, so the row is hidden. The stored value still applies: it
    // suppresses the ported ring's hover reading too, and comes back into
    // view (with that value) the moment the ring is turned off.
    hiddenWhen: { field: 'legacyContextMeter', value: true },
  },
  {
    id: 'workspace-close',
    settingKey: 'workspaceClose',
    defaultEnabled: false,
    titleKey: 'tweak.workspaceClose.title',
    descriptionKey: 'tweak.workspaceClose.description',
  },
]
