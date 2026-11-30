# Arabic recording, feedback and reading UI fixes

Verified 2026-11-30 on `feat/arabic_R`. These changes require both frontend and backend deployment. This work did not deploy, change production settings, modify accounts, publish content or write production learning state.

## Recording and sending

- Arabic now accepts the same 180-second / 8 MiB recording bound as normal Reading. The browser stops just before the duration boundary to leave room for final encoder frames. The backend decodes the whole bounded input and rejects excess duration instead of grading a truncated prefix.
- Microphone permission is requested directly from the tap handler. No IndexedDB or HTTP await precedes getUserMedia. Ownership, session revision and chunk are still checked before any recording can be graded; storage must succeed before upload.
- A mobile permission dialog backgrounding the page no longer cancels a pending permission request. Explicit cancel, account changes and unmount still release streams. Backgrounding an active recording stops capture.
- Recorder creation tries supported WebM, MP4 and Ogg containers without imposing a bitrate, then browser defaults. The actual final container bytes determine the upload format. Final recorder data is collected before making Send available.
- Uploads allow 420 seconds for decoding and two bounded recognition passes; individual recognition deadlines scale with decoded duration. Gateway HTML/other unstructured 5xx recording errors retain the exact pending blob and request ID for explicit retry.
- Live synthetic Azure verification exposed a recognition completion bug: SDK disposal can throw after closing resources. Cleanup previously ran after clearing the deadline but before settling the promise, so an exception could leave the HTTP request waiting indefinitely. Cleanup now tolerates already-disposed resources and always settles the result/error. Recognition and synthesis both have regression coverage for throwing cleanup.
- Mobile autoplay rejection keeps the already-authorized audio element for the next direct user tap. Retrying no longer downloads the same audio again and loses user activation. Phase/account changes still dispose it and revoke the object URL.

## Feedback and UI

- Arabic coach feedback now names missing/different words or numbers from independent transcript alignment, and low-scoring words when actual pronunciation evidence supports them. An overall weak score produces a general pronunciation hint without inventing a specific mispronunciation.
- Server grading thresholds and the two-attempt policy are unchanged. AI can still only select a fixed status phrase; it receives no source, recording, transcript or assessment scores and cannot change the verdict.
- The UI follows the normal Reading arrangement: step rail, expandable passage, practice instruction, scrollable coach/learner chat bubbles, current sentence inside the chat and a separate microphone/stop/send composer. Status labels and the feedback dialog remain Arabic and RTL.
- New practice targets are brought into view on mobile; the recorder does not overlay the passage or current prompt. Vocabulary remains disabled.
- The three PDF passages, original choices, provisional pilot keys and ungraded question 6 remain unchanged. Normal LMS progress, English Reading, STEP and NAFS implementations remain unchanged.

## Verification

- Backend: 268 Arabic Jest tests, including generated audio decoded with real ffmpeg (WebM/MP4/Ogg/MP3/WAV), complete 30/60/180-second input, rejection over 180 seconds, speech deadlines, cleanup failures, feedback, quiz, authorization and recovery.
- Offline backend content/schema/publication/isolation checks: 34 tests passed. Runtime write targets remain the four Arabic session/message/mutation/active-session tables.
- Browser integration: 39 scenarios, 130 assertions. Real frontend, JWT guards and Arabic HTTP routes; synthetic accounts/database/speech/device. Covers all three pilot passage completions/retakes, MP4 upload, backgrounded permission, gateway recovery, offline storage, lost responses, multiple tabs, account replacement and direct-tap playback retry.
- Browser layout: 56 scenes, three journeys, 422 assertions across seven viewports; screenshots reviewed. Source characters, RTL, Arabic labels, dialog focus and accessible microphone controls checked.
- Device adapter: 33 assertions covering MIME fallback/defaults, actual container identification, late cancellation, permission denial, size cap and three-minute automatic stop.
- Native Chrome MediaRecorder: generated microphone input with a touch/mobile viewport captured a real WebM Blob and sent it through the Arabic UI to the local HTTP service; six assertions passed. This is not a physical iPhone/Android hardware test.
- Azure smoke: existing configured Arabic speech resource synthesized a generated sentence, which decoded locally and returned matching independent Arabic transcription plus available pronunciation assessment (accuracy/fluency/completeness/pronunciation all 100 for this generated sample). No human recording, learner session or database was used. This does not replace teacher calibration or human-device acceptance.
- Frontend production build and backend TypeScript check passed. Existing Vite large-chunk/pdfjs eval warnings remain. Contract copies match; existing-mode source isolation checks pass.

## Repeat local checks

Frontend: `node dev/arabic-reading/mobile-recorder-check.cjs`, `node dev/arabic-reading/contract-check.cjs`, `node dev/arabic-reading/presentation-check.cjs`, `node dev/arabic-reading/isolation-check.cjs`, `npm run build`.

Start the guarded backend harness with `node -r ts-node/register -r tsconfig-paths/register test/arabic-reading/phase6-local-server.ts --synthetic-local-only`, then the frontend integration Vite config on loopback 5196. Run `node dev/arabic-reading/integration-check.cjs --pilot` and `node dev/arabic-reading/native-recording-check.cjs` sequentially: both reset the same synthetic test server. The integration runner supports `--scenario=<name substring>` for diagnosis.

For layouts, start the separate frontend `dev/arabic-reading/vite.config.ts` harness on loopback 5195 and run `node dev/arabic-reading/browser-check.cjs`. Reports and screenshots stay ignored under `dev/arabic-reading/test-results`.

Backend: `npx jest --runInBand --testPathPattern=modules/arabic-reading --cacheDirectory=tmp/arabic-reading/recording-jest --silent` and `npx tsc --noEmit --incremental false`. Tests need permission to launch local ffmpeg child processes; they do not need cloud credentials or a database.
