# Global Search renderer modules

The operator can compare Card and Table formats without replacing either implementation. GlobalOffer and selectedIds remain the only release/selection state. Filtering, grouping and sorting never submit links.

- src/search/page.ts orchestrates queries and shared selection.
- src/search/display.ts normalizes visual preferences and filters resolutions.
- src/search/results.ts dispatches the renderer and keeps renderer-local view memory per search.
- src/search/views/registry.ts registers label, render function, grouping/sorting capabilities and optional capture/restore hooks.
- src/search/views/cards.ts preserves card grouping.
- src/search/views/table.ts renders nine grouped columns; table-sort.ts orders raw fields, table-state.ts retains scroll/details, and link-count.ts shares host counts with sorting.
- src/domain/video-comparison.ts owns raw/equivalent video rates and total-rate ceiling data.
- src/domain/audio.ts reads tracks; src/ui/audio-summary.ts formats them for both views.

To try a third format, add its renderer module and a registry entry. The format selector and preference validation use that registry. Reuse ResultsInput.selected/onToggle; do not keep a second selection or import workflow inside a renderer. Provide capture/restore hooks if rerendering must preserve local UI state. Remove discarded prototypes only after the operator chooses.

The initial visibility filter is 4K + 1080; unknown/out-of-band resolutions remain visible for verification. Hidden selected releases are counted and still imported. On every result update, default ordering places global recommendations first, followed by site recommendations and alternatives; site groups follow their best current proposal. An explicit table sort remains authoritative. Audio sorting uses the first audio track, while all available tracks are displayed.

The **Stagioni** filter shared with sidebar phase 2 applies to every renderer and excludes versions from comparison, selection and import. Resolution checkboxes continue to control display only.
