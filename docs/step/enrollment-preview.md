# STEP enrollment card

Implemented on `feat/step` on 2026-11-30.

On Courses, unenrolled students in Grades 10, 11 and 12 in Saudi, American and the existing American-2025 school categories see a grey STEP card. School category applies across all school IDs; there is no school-name allowlist. Grade and school category come from the existing authenticated profile. This is presentation eligibility, not a course access grant.

The entire grey card is an enabled button. Clicking it, or using Enter/Space, opens the existing accessible dialog with exactly these messages:

> Please contact the school administration to enroll in the course, or reach out via WhatsApp at 0530531170.
>
> يرجي التواصل مع ادارة المدرسة للالتحاق بالدورة او عبر واتساب على الرقم 0530531170

The Arabic paragraph uses RTL with the phone number isolated LTR. Escape and Close dismiss the popup and restore focus to the card. Account replacement removes the previous account's card and popup.

An enrolled course returned by the STEP API always takes precedence and retains its normal Open STEP navigation and progress, including existing testing accounts without a grade. Unenrolled students outside the eligible school categories/grades retain the existing hidden behavior. A disabled STEP response can still display this enrollment notice. Saudi-region students can see the notice when the learning API reports its currently unprovisioned regional storage; it does not provision regional STEP learning. Other discovery failures retain the existing retry UI rather than falsely declaring the student unenrolled.

No backend change, new enrollment, content import, database migration, feature-flag update, progress write or deployment is required by this change. Existing STEP authorization remains authoritative for all learning routes.

Implementation: `StepCourseCard.tsx`, `StepEnrollmentCard.tsx`, `enrollmentPreview.ts` under `src/components/step`. The existing Courses loading/empty-state behavior uses the new `locked` discovery state without altering other course cards.

Browser coverage is in `dev/step/enrollment.spec.ts`: all six Saudi/American grade combinations, American-2025, other grades/school types, missing/malformed grades, enrolled access, disabled/unsupported-region responses, service retry, exact bilingual copy, mobile layout, keyboard/focus and account replacement. Tests use synthetic profiles/API responses and block external requests.

Run `node node_modules/@playwright/test/cli.js test --config dev/step/playwright.config.ts` and `npm run build`. Screenshots and reports remain ignored under the existing STEP QA output directories. A frontend deployment is needed for hosted users to see the change; this task makes a local commit only.

Verification: all 67 browser/transport/session tests passed, including the 20 enrollment-card cases and existing practice, audio, responsive layout and Primary isolation checks. TypeScript and the Vite production build passed; inherited PDF.js eval and large-chunk warnings remain. Mobile popup and desktop card screenshots were reviewed. No production calls or database writes were used for verification.
