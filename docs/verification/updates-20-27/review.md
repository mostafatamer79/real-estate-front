# Client updates 20–27 — review and local fixes

Date: 2026-12-01 (Africa/Cairo).

Reviewed remote `origin/feature/updates-20-27-door-services` at `6f02ed9` against the current local homepage at `e565145`. Changes are local and uncommitted on `main`; nothing was pushed, merged, or deployed.

## Branch review

- **High: the requested homepage doorway is not updated.** The branch adds `components/services/DoorGateway.tsx` to `/services`, while the screenshot flow is implemented by `components/home/PortalHome.tsx`. Its label, old heading, hall branding and regulatory sentence remain in the actual homepage. Fixed locally in the owning component.
- **High: importing the old branch wholesale would regress the current application.** Its homepage uses `HomeRedirect` instead of the current `PortalHome`. Its page wrapper also retains an outgoing route with AnimatePresence, replacing the current App Router lifecycle and losing the login return destination. Kept the current homepage, wrapper and navigation.
- **Medium: doorway timing/accessibility.** The branch waits 1,250 ms for opening, another 1,500 ms for the interior, plus fades. It does not respect reduced motion or manage focus for the fixed arrival layer. The local homepage now opens the door first, shows the blurred interior message, and reveals the light lobby in approximately 1.6 seconds. Native modal semantics provide background inertness and keyboard containment; exits restore focus after animations and React updates finish. Escape also cancels an opening that has not reached the interior.
- **Build safety: obfuscated executable appendices.** `init` and `postcss.config.mjs` contained large obfuscated executable blocks. Removed only those blocks and unused CommonJS shims, preserving the readable initialization exports and PostCSS plugins. No claim is made about the payload's purpose; it was not executed for this review before removal.

AGY could not implement because its credits were exhausted. The requested OpenCode model `opencode/glm-5.3-flash-free#max` was unavailable. Both returned without edits. Codex implemented and reviewed the changes directly.

## Status by point

| Point | Local result |
| --- | --- |
| 20 | Door rests ajar with no visible text on the leaf. Accessible name and outside entry control retained. |
| 21 | Silent animation: door opens → blurred interior saying «لكل احتياج باب مفتوح.» → light services lobby. Reduced motion bypasses the sequence. |
| 22 | Heading: «حلول خدمية شاملة تدعم عقارك في كل المراحل.» English equivalent included. |
| 23 | Removed both visible hall-label lines and the crossed-out REGA/FAL footer sentence. |
| 24 | Selected service descriptions and request/return actions retained, including availability and admin preview behavior. Replacement descriptions remain pending from the client. |
| 25 | Existing About Us and technical-data content preserved. Final replacement requires the promised source text; no invented company copy added. |
| 26 | Map changes deferred as requested; no global map-size/animation change imported. |
| 27 | Conservative interpretation: existing fixed architectural artwork begins below the homepage hero, then stays fixed behind later sections. Intro/hero and authentication screens keep their own presentation. Login-specific notes remain pending. |

The trailing pasted question about creating a feedback document, point 5 colors and point 6 images was treated as quoted conversation, not a new instruction or an extension of scope.

## Verification

- `npx tsc --noEmit --incremental false`: passed.
- Focused ESLint on changed TSX and PostCSS config: zero errors; two existing `no-img-element` warnings in the homepage.
- `npm run build -- --webpack`: passed, including TypeScript and generation of all 67 static pages. The default Turbopack build stalled in the restricted environment and was stopped; webpack was used for the completed build.
- `node --test tests/*.test.cjs`: 66 test files passed, 8 failed. An isolated checkout of unchanged HEAD with the same dependencies and artwork produces the identical eight failures. These are existing failures, not a green full suite:
  - `details-render.test.cjs`
  - `footer-internal-navigation.test.cjs`
  - `footer-mobile-contact.test.cjs`
  - `login-redesign.test.cjs`
  - `mobile-header-footer-polish.test.cjs`
  - `otp-navigation-cancellation.test.cjs`
  - `parallel-chat01-login-contract.test.cjs`
  - `redesign-subscription-quote.test.cjs`
- Browser scenarios: Arabic/English × desktop 1440/mobile 390 × normal/reduced motion. Checks cover the unlabelled doorway, arrival message and sequence, new heading, removed labels, light lobby even in dark theme, category switching, request actions, no horizontal modal overflow, keyboard containment, Escape, both exit entry-point focus returns, restored page scrolling, and no JavaScript page errors. External API responses are synthetic fixtures; no real service request was sent.
- Generated production service-worker changes were restored so they are not part of the source update.

Run the saved browser verifier against the existing local dev server:

```bash
E2E_BASE=http://localhost:3000 node scripts/verify-door-services-browser.cjs
```

`CHROMIUM_EXECUTABLE` and `PUPPETEER_MODULE` can override the local bundled browser/runtime paths. Screenshots and per-scenario results are stored beside this report. Live deployment, real-account service submission and client approval of pending copy/point 27 remain unverified.
