# Module 2 learner runtime

Module 4 is now integrated at `/student/science/spark-science/unit-4`, with a third course card and independent progress. Its two supplied Kahoot links open in a new tab; its Energy Forms and Changes PhET activity embeds inside Zayd. Modules 1–3 keep their existing provider behavior. The quiz controls support the supplied multi-select, table fill, categorization and matching questions. Lesson 3 Question 2 uses the owner-approved text blank, checked against the original private answer key. Linked table questions show the learner's own saved values. The original question content and answer keys remain unchanged in the backend packages.

`unit4.spec.ts` covers all four quizzes at 1440px/390px, checked-field locking, lost-check recovery, save/reload, result restoration, provider destinations and completion. These tests intercept API traffic and stub provider frames; they do not consume live learner attempts or invoke AI. Fixtures default to the sibling `zayd-lms-backend` checkout; `SPARK_SCIENCE_BACKEND` can select a different checkout. `PLAYWRIGHT_CHANNEL` can select an installed browser.

```powershell
$env:PLAYWRIGHT_CHANNEL='chrome'
node node_modules/@playwright/test/cli.js test --config dev/motion-unit2/playwright.config.ts unit4.spec.ts
```

Module 4 integration was validated locally on `science-spark-content` before publication. Application deployment remains a separate step.

The mounted Science course uses `/student/science/spark-science/unit-2`. Its unit page lists Introduction, three lessons, Unit Kahoot, Unit Quiz and Module Review. Lessons 1/2 contain Interactive Lesson and Lesson Quiz; Lesson 3 additionally contains the supplied Kahoot and one PhET card with both supplied targets. Old unit-1 bookmarks redirect or mount the matching activity.

All course/catalog content and progress come from the authenticated backend. Quizzes use the server-owned immutable attempt, controlled question fields, account/region guards, serialized/coalesced autosave and per-attempt sessionStorage recovery. Revision conflicts require an explicit choice. Saves must be confirmed before final submission. A lost submit response reads the same attempt; unknown outcomes freeze editing until checked. Server grading resumes one written response at a time and does not invent zero marks when AI is unavailable. Submitted attempts show stored marks/feedback and remain read-only.

Figures are fetched through authenticated attempt-owned image endpoints and released on unmount. The HTML player retains the private signed viewer, confines cross-file navigation and completes through the server before returning to the lesson/unit page. Kahoot and PhET now use the shared ScienceEmbedPlayer inside Zayd, with simulation selectors, reload and fullscreen controls. Completion remains explicit; external scores are not imported.

## Embedded activities

`scienceEmbed.ts` derives official player URLs from the supplied catalogs without rewriting immutable production content. The four Module 2/3 Kahoot detail URLs map to `embed.kahoot.it/<quiz-id>`. Friction's supplied information URL maps to its official HTML5 English player. Other approved PhET player URLs retain their language and simulation query. Invalid hosts, credentials and unapproved routes/queries are rejected. Module 1 uses the same player with its existing backend-validated embed configuration.

The frame allows scripts, same-origin provider resources, forms, downloads and pointer lock, plus fullscreen/autoplay. It does not permit provider popups or top-page navigation. No DOM messages, iframe load events or external scores are trusted as LMS completion. Manual completion still calls the existing authenticated server endpoint.

Kahoot share embeds are previews, not assigned playable sessions. The provided links render their official previews inside Zayd; actual in-page assignment gameplay requires owner-generated assignment embed codes. The current code does not fabricate assignments or bypass provider framing restrictions. Module 1 retains its existing assignment configuration support. Module 2/3 assignment integration is pending receipt of the client's four codes.

`embeds.spec.ts` covers Module 1 dialogs and all 11 Module 2/3 provider destinations at desktop/mobile widths using fixtures: internal rendering, selectors, blocked popups, reload and completion. The existing hierarchy tests also verify the new player destinations. `node dev/science-embed-check.cjs` checks all supplied URL mappings and unsafe URL rejection.

Opt-in live review: set `SCIENCE_LIVE_EMBEDS=1` and run `providers-live.spec.ts` with this Playwright config. Only LMS traffic uses fixtures; provider frames are real. The 17 November 2026 review displayed the Motion Kahoot preview, Friction simulation and Gravity Force Lab inside Zayd. Moving Man's CheerpJ frame did not finish loading during the review window. Ladybug playback was not verified. This is not a hosted production deployment or proof of complete Kahoot gameplay.

Verification: `node node_modules/@playwright/test/cli.js test --config dev/motion-unit2/playwright.config.ts`. These tests use intercepted synthetic API responses and the committed learner quiz/figure content in the sibling step-backend checkout. They cover all four quizzes on desktop/mobile, lost-submit recovery, refresh/resume, failed saves, shared course discovery, conditional external-card placement and account replacement. They do not impersonate a production student or invoke live AI.

The separate backend production verification uses the expressly approved dedicated `qa.motion.unit2.verify` account; the main `qa.full.american.g9` account remains unconsumed. Local success does not establish a hosted deployment. Production release must use compatible frontend/backend builds and retain the existing deployment configuration.

Unit 3 is supported at /student/science/spark-science/unit-3, with a second chooser card and separate progress. Lesson 1 has Interactive Lesson, three-link PhET card and Quiz; Lesson 2 adds Kahoot before its single-link PhET card; Lesson 3 has Interactive Lesson, one PhET link and Quiz. Text fields use text keyboards and preserve the existing autosave/submit/grading recovery flow. Numeric Unit 2 inputs retain decimal keyboards.

The shared synthetic fixture is fixtures.ts; unit3.spec.ts adds Unit 3 journeys. All nine browser tests passed, including each unit's four quizzes at 1440px/390px. Live backend grading on the dedicated Science QA account passed 56/56 marks across Unit 3. Hosted deployment is verified separately.

Quiz feedback now uses Check Answer before final submission for both units. Each checked response shows correct/incorrect/partial feedback, the learner answer, correct answer and original content explanation. Only MCQ options receive the shared normal-mode animation. Explanation panels are static. No student-facing scores, marks or numeric result summary are displayed. The backend owns checking and locks revealed responses to preserve first marks. Written answers use Zayd AI at check time. Saved feedback remains visible after refresh and final submission without replaying the animation. Lost check responses recover the server's grade; changed responses from another tab require an explicit conflict choice.

`feedback.spec.ts` covers correct/incorrect animation classes, delayed answer/explanation reveal, locked fields, restored results and lost-check recovery. Together with existing flow/unit3 tests, 12 unique browser tests pass. These feedback changes are local commits only, without a GitHub push or production deployment.
