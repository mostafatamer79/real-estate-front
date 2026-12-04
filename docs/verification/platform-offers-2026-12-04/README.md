# Platform offerings showcase — 4 December 2026

Homepage `#platform-offer` now uses a two-column screenshot and numbered accordion layout based on the supplied visual reference. Selecting a row expands its description and changes the corresponding product screenshot. Arabic uses RTL text while preserving the screenshot-left desktop composition; mobile stacks the screenshot above the controls. Reduced motion and keyboard selection are supported.

The four views are the department overview, the neighborhood atlas, the service directory, and property offers. Screenshots show actual local application pages with a synthetic demo account and existing local fixtures; they contain no production customer data. The map uses OpenStreetMap tiles. The department overview uses synthetic summary counts and one demo request to show the existing workspace without exposing private data. Website layouts are retained.

## Capture and optimization

Each view has Arabic/English and light/dark versions. Native 4K captures are 3840 × 2880. Native 8K captures are 7680 × 5760, rendered at a 1920 × 1440 viewport with device scale factor 4. Each image is encoded separately as WebP at quality 84, in four batches of four views. The 4K delivery image is regenerated from the native 8K screenshot before encoding, avoiding recompression of an already lossy image. The screenshot component exposes both resolutions through `srcset` and switches language and theme through the existing application contexts.

Per-file dimensions and before/after byte counts are recorded in this directory’s `optimization.json`. The department replacement details are recorded in `department-replacement.json`; these supersede the original property-management capture route.

## Verification

- TypeScript: `npx tsc --noEmit --incremental false` passed.
- Focused ESLint: new component passed; homepage has one existing image-element warning and no errors.
- Browser matrix: 1440px and 390px, Arabic and English, light and dark. All eight combinations passed keyboard selection, a single expanded panel, image loading, theme/language matching, live SettingsContext theme switching, responsive column order, overflow checks, and no page exceptions. Results and section screenshots are stored alongside this note.
- Every delivery asset's dimensions are checked during optimization.

Implementation was completed by Codex after AGY returned an exhausted-credit error and the configured free OpenCode model returned unavailable. Neither worker produced implementation files. Existing concurrent homepage changes were preserved. The department overview’s dark theme had low-contrast slate labels; a scoped CSS correction now keeps its headings, summary values, and labels readable. The dark captures assert the corrected heading color in the browser. No production build, commit, push, or deployment was performed.

## Animated shadcn reference follow-up

Matched the public behavior described for https://shadcnuikit.com/blocks/marketing/how-it-works#how-it-works-8: three-second automatic advancement, filling progress line, expanded active description, and fading matching screenshot. Description expansion uses a CSS grid transition; screenshots fade and gently settle into place. Playback starts when the section is visible, pauses on hover/focus and while the document is hidden, and includes a persistent pause/play control. Reduced-motion preferences disable automatic playback and transitions. Manual selection restarts the selected step's progress. The current section's intentionally inverted theme, introduced concurrently, is preserved.

Verification after animation: focused ESLint, TypeScript, and git diff whitespace checks passed. Local Chrome checks passed automatic advancement, hover pause, persistent pause, keyboard selection, description expansion, and reduced-motion opt-out. No new dependencies or production release.
