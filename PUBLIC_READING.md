# Public simplified reading

Current microphone/feedback behavior: model audio plays, then the learner must
click the mic to record. Capture never starts automatically. Wrong readings show
red feedback and stay on the same sentence; correct readings show green feedback
for 1.4 seconds before advancement. `manual-mic-check.cjs` verifies this flow.
The public-mode backend accepts 60% word edit similarity. Earlier automatic-
capture descriptions below are historical. Normal Primary is unchanged.

Current restart behavior: every route visit, logo click or page reload opens the
lesson chooser and clears the tab's previous attempt reference. Starting a selected
lesson creates a new backend session at sentence one. Previous results and PDF
links are preserved server-side, but old quiz/contact/report screens do not resume
automatically. Request retries within the current visit still work. This supersedes
the earlier reload/resume descriptions below. Run
`node dev/public-reading/restart-check.cjs` for regression coverage.

Current client content: the welcome page now offers all three Grade 1–3 Marathon
lessons. Any visitor can choose any grade without login. `GET /lessons` exposes
safe summaries; `POST /sessions` includes `lessonId`. Grade 1 has 6 sentences/3
MCQs, Grade 2 has 8/3, Grade 3 has 10/4. Titles, progress counters and report grade
follow the chosen content. Old sessions retain their own content. Closing a report
returns to the chooser. Deploy with the matching backend update after publication.
Run `node dev/public-reading/marathon-check.cjs` for all three synthetic journeys.

Earlier single-Friends references below are the original pilot history.

Branch: `feat/public-reading-demo`; direct public route: `/reading-demo`.
Deploy with the matching backend branch. No login or normal LMS student layout is
used. Existing Primary and Arabic routes remain intact. There is no engagement
heartbeat or normal learning-progress write from this page.

Frontend configuration uses the existing `VITE_API_BASE_URL`, pointing to the
staging backend. Open `https://YOUR-STAGING-FRONTEND/reading-demo` over HTTPS so
microphone permission works. All Google credentials stay in backend secret settings.

The demo uses one Grade 1 Friends lesson: six image/audio sentences, forgiving
reading assessment with automatic advancement, four picture MCQs, name/phone form,
an Arabic Zayd report, PDF download and Close. One initial tap/permission is needed.
An optional done-speaking control and pause/resume handle device/noise differences.

Anonymous session credentials are tab-scoped. Interrupted mutations/audio are
saved in a separate IndexedDB journal before sending and retried with the original
ID/revision. Refresh restores server progress and reconciles committed requests.
Closing the report releases devices and clears the tab's session/contact inputs.
Report download is a direct server attachment link rather than a cross-origin PDF
fetch. PDF capability links also appear in the private Google spreadsheet.

Validation:

```powershell
npm run build
npx eslint src/pages/public-reading --quiet
# With synthetic-only backend on 5027:
npx vite --config dev/public-reading/vite.config.ts
node dev/public-reading/check.cjs
node dev/public-reading/recovery-check.cjs
node dev/public-reading/automatic-check.cjs
```

The browser runner uses local Chrome, generated microphone input and synthetic
speech/SQL; external services are not used by that test. It covers desktop/mobile,
six readings, quiz, contact, Arabic report, PDF download, refresh and close. Reports
and screenshots are ignored under `dev/public-reading/test-results`. See matching
backend `PUBLIC_READING.md` for production provisioning and staging secrets.
The isolated Vite config proxies only this mode's API to loopback 5027. If the host
cancels native downloads, the runner explicitly reports that limitation and checks
the attachment status, MIME, disposition and PDF bytes through HTTP instead. Set
`PUBLIC_READING_REQUIRE_NATIVE_DOWNLOAD=true` to make native saving mandatory.

Browser translation regression: `REQUIRE_TRANSLATION_PASS=true node
dev/public-reading/translation-check.cjs` checks the form-to-report transition with
normal DOM and with translated text-node replacements. The Arabic mode declares
`lang=ar`, `translate=no` and `notranslate`; keyed screens and stable button label
spans prevent external translation wrappers from breaking React insertions. A
scoped error boundary offers saved-progress recovery instead of a blank app.

Saudi contact form: fixed `+966` prefix with exactly nine digits; the first digit is unrestricted.
Pasting a complete valid local/international Saudi number normalizes the field.
Incomplete numbers cannot be submitted; the backend independently enforces the
same rule and saves `+966XXXXXXXXX` to reports and spreadsheet delivery. Existing
saved finish requests restore contact inputs and offer an explicit edit action
after checking current server state; completed reports remain recoverable.
`node dev/public-reading/phone-check.cjs` covers missing digits, canonical request
format, and editing an interrupted contact request. This validates format, not
ownership of a phone number.
