# Reading mode device checks

The device runner covers Chrome 1366×768, Edge 1280×720, touch tablets at 768×1024,
1024×768 and 800×1280, a 320×568 phone, and WebKit tablet layouts at 820×1180 and
1180×820. It checks complete reading/incorrect/correct/MCQ/contact/report/PDF
journeys, touch targets, horizontal overflow, visible tablet microphone controls,
portrait-to-landscape rotation, tap-time AudioContext resume, byte-backed audio
recovery, +966 validation, and PDF preparation without replacing the report page.

Chrome/Edge use actual MediaRecorder with a simulated microphone. The Windows
WebKit port has no Web Audio/MediaRecorder, so its recording/playback lifecycle
is simulated. These checks do not certify a physical iPad microphone or native
PDF saving. Try one full lesson on the actual devices before the session.

Run the backend build first in the sibling `arabic-backend` checkout, then start
the isolated frontend Vite server with `dev/public-reading/vite.config.ts`.
Install the matching Playwright WebKit browser (`playwright install webkit`) and
run `node dev/public-reading/device-check.cjs` from the frontend checkout. Chrome
and Edge must be installed. Set `PLAYWRIGHT_BROWSERS_PATH` if browsers are stored
outside the default cache. `DEVICE=webkit` or `DEVICE=tablet` filters cases.
All API/session results are fixtures; no learner records or spreadsheet rows are
created. PDF bytes come from the compiled backend renderer using synthetic data.

For the event: open the HTTPS reading link directly in current Chrome/Edge on
laptops or Safari on iPads, allow microphone access, keep the tab in the foreground,
and verify sound volume and a PDF download. Avoid embedded messaging-app browsers.
