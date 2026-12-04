# Provider onboarding and proposal fees

Implemented locally on 3 December 2026. No deployment or real invitation/payment was performed.

## Entry points

- `/services` → **كن مزود خدمة** / Become a provider.
- `/service-providers`: public or invited application; general services use exact service selections. Marketing and legal providers select their department without a general-service requirement.
- `/admin/service-providers`: emailed invitations, delivery status/resend, review, approved service grants, activation invoices and commission controls.
- `/marketing/providers` and `/services/legal/providers`: scoped provider opportunities; authorized department staff can see approved provider members.

## Rules

New applications require admin approval, Nafath identity verification and confirmed activation-invoice payment when the admin charges a fee. Nafath alone never approves an application. Existing approved legacy profiles remain readable. Default platform proposal commission is **0%**; admin can change the default or override it per provider. Activation fees, proposal commission and existing notary-request fees are separate.

Providers submit a required work description and price. The UI previews total, platform fee and net earnings; the server calculates and stores the commercial terms. Submitted offers retain their commission if settings subsequently change. General opportunities exclude marketing and legal requests and permit offers only for approved grants. External department providers receive no staff or admin permissions.

## Before release

Apply backend `migrations/20261203-provider-invitations.sql` before enabling the new API. The migration is additive and rerunnable. Ensure the existing mail transport and `FRONTEND_URL` point at the intended environment. Invitation mail uses the existing scheduler and a durable invitation outbox: seven-day links, email-bound single-use acceptance, transient retries, delivery history and explicit resend. `EMAIL_QUEUE_ENABLED=false` disables automatic dispatch for isolated tests.

Release frontend and backend together. Do not run test-fixture mail/payment code against production. No packages were added.

## Verification

Backend targeted Jest suites: **16 suites / 148 tests passed**. Backend production build passed. Frontend provider/navigation/permission tests and TypeScript checks passed; frontend production build uses `next build --webpack` in the isolated checkout because its node_modules symlink is unsupported by Turbopack.

Run `PROVIDER_TEST_DB=1 node scripts/verify-provider-onboarding-db.cjs` from the backend after building, with a disposable PostgreSQL instance on `127.0.0.1:55439` owned by the current developer. It creates/drops its own database, mocks mail/payment services, checks the migration twice, invitation email binding/single use/concurrent deduplication, review/invoice replacement, wallet activation, earnings, opportunities and department members.

Local browser checks verified the restored entry, OTP return, Arabic/English provider workspace and 1,000 SAR at 0% → 0 SAR fee / 1,000 SAR net preview. Follow-up Chrome checks verified admin sign-in, a synthetic legal invitation queued in the delivery list, exact service grants and activation/commission controls, and scrolling to the review Save button at a 390 × 844 mobile viewport. The review dialog heading contrast and spacing were corrected during that check. These are fixture-backed visual checks, not live end-to-end mail/payment verification. No live email delivery or live payment gateway transaction was exercised.

Existing full-backend tsc failures in older test mocks and historical lint errors in financial/mail services remain. A follow-up lint run including provider test files reported 337 errors, predominantly loose mock typing and async mocks; this broad test-file lint gate is not clean. Focused changed production paths and production builds are checked separately. Frontend changed-file lint passes with 32 warnings.

## Local integration

The 56 reviewed source/documentation files were applied to the actual frontend/backend repositories with base-content collision checks, then compared byte-for-byte with the reviewed checkouts. Unrelated homepage work was preserved. On the integrated repositories, 148 backend tests, 7 frontend test files, backend production build, frontend TypeScript and disposable PostgreSQL workflows passed. Both code graphs were refreshed. No commit, push, production migration, deployment, real email or real payment was performed.
