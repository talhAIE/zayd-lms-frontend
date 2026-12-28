# ZAYD Adaptive Exam & Learning Path Engine

## Implementation plan

Status: Phase 10 review/import preparation implemented; actual content publication and acceptance are BLOCKED, not complete. The real source remains unreviewed/unpartitioned, per-leaf hard-tier coverage is insufficient, and disposable SQL Server acceptance is unavailable. Existing frontend/backend mode code and schemas are unchanged. No publication, production write, push or deployment.

Prepared: 16 December 2026.

Goal: deliver a separate Adaptive Learning mode inside Zayd LMS, initially using STEP English content, with adaptive diagnostics, a personal learning path, points-based skill practice, targeted teaching, mastery verification, and teacher tracking.

User requirements: frontend and backend included; phase-by-phase delivery; frontend should fit the current Zayd STEP UI; existing modes must retain their behavior and data. Build and verify the engine with representative sample content before activating reviewed STEP content.

Clarification: use the same existing Zayd production database and existing authentication/user identities. “Separate storage” in this plan means new `Adaptive*` tables inside that database, not a separate production database/server or another LMS installation. Teacher reporting is integrated into the current teacher dashboard and current student-profile page. Any disposable database mentioned below is only for development/testing, not the production architecture. Planning does not apply production migrations.

Inputs:

- Client specification: `C:/Users/talha/Downloads/ZAYD Adaptive Exam & Learning Path Engine — Technical Specification.docx`.
- Client clarification supplied in chat: difficulty tags drive question selection; all questions/assessments/practice connect to a skill tree; points and high-difficulty performance lead toward mastery; missing skills determine the learning path.
- STEP source folder: `C:/Users/talha/Downloads/STEP_Content`.
- Local architecture reference: `outputs/context/feat-arabic-R/CONTEXT.md` and its frontend/backend source inventories.

The specification describes desired product behavior, not authorization to deploy or alter existing production programs. This file plans the work; it does not apply schemas, publish content, create accounts, enable hosted features, or deploy applications.

## 1. Product boundaries

The new mode will have three cooperating experiences:

| Experience | Purpose | Feedback |
| --- | --- | --- |
| Adaptive diagnostic / benchmark | Estimate ability by branch and locate likely skill gaps | No hints, answer verdicts, explanations, or AI help during the active assessment |
| Adaptive practice | Improve one leaf skill through difficulty adjustments and practice points | Immediate server-confirmed correctness, explanation, and permitted hints |
| Learning and remediation | Explain a concept, revisit a prerequisite, or provide targeted AI help | Teaching resources and guided help; independent mastery requires a separate check |

The engine is generic across programs; STEP is the first content package. Future NAFS/SAT/GAT/SAAT content should fit the same taxonomy and contracts without creating a new table hierarchy for each curriculum. This does not imply those programs are included in the initial release.

The mode uses existing authentication and account identities. It owns its grants, sessions, skill states, path, attempt logs, reports, scoring policy and content versions. Adaptive points are not existing LMS reward points, and adaptive scores are not existing STEP grades.

Initial exclusions: changes to existing STEP/NAFS players or grading, automatic LMS enrollment, normal course completion, rewards/achievements/streaks/leaderboards/certificates, replacement of existing dashboards, official STEP-score equivalence, full calibrated IRT, AI-generated scored questions, and new photo/debate/avatar tutoring interfaces. Start AI remediation with a scoped text tutor; additional interfaces are later extensions.

## 2. Complete learner journey

1. Student opens a separate Adaptive Learning entry and selects STEP.
2. The backend verifies the feature, region, active account, program grant and published content readiness.
3. A first-time student takes a diagnostic; an existing student resumes their path unless reassessment is due.
4. The diagnostic samples eligible questions across major branches. The server updates branch ability after each accepted answer and selects the next appropriate item. The student sees progress but no correctness cues or hints.
5. On valid completion, the student sees a branch profile with evidence coverage and likely gaps. Unmeasured skills remain unknown; a branch estimate alone must not manufacture verified mastery for every descendant.
6. The path generator orders missing foundations first, then other ready/weak skills using exam weight and evidence. Skills above the current prerequisite readiness stay locked. Each assignment has a readable reason.
7. The student opens the next recommended leaf skill, reads a concept page/summary and optionally watches a short video or views a PDF where supplied.
8. Practice begins with immediate feedback. Points, recent accuracy and current difficulty determine eligible next questions. The server records every accepted answer exactly once.
9. Repeated errors/stalled progress trigger relevant explanations, prerequisite review or a tutor scoped to the current skill. The student's existing progress remains saved.
10. When mastery eligibility is reached, a separate independent check uses unseen, reserved questions. The proposed v1 gate is five questions, with four correct required.
11. A pass records verified mastery, updates branch rollups and unlocks eligible dependent skills. A failure returns the student to targeted learning/practice without erasing history.
12. The next path item becomes available. Returning students resume the authoritative server state. At a milestone or configured retest window, a new diagnostic measures growth and revises the path.
13. Teachers see scoped student/cohort results and may apply audited skill/path overrides. The interface distinguishes teacher decisions, diagnostic estimates, practice performance and independently verified mastery.

## 3. Decisions to freeze before scoring implementation

Phase 1 froze these decisions in `docs/adaptive-learning/DECISIONS_V1.md` and `policy-v1.json`. The owner explicitly selected 80 points plus 4/5 recent hardest-tier unassisted answers followed by a separate 5-item check requiring 4/5, then instructed use of the client requirements. Exact operational defaults inside source ranges are identified as engineering decisions. The original proposal table below is retained for context; use the versioned Phase 1 rulebook for the current implementable values. Source academic approval remains a separate later gate.

| Decision | Proposed v1 behavior | Why it matters |
| --- | --- | --- |
| Mastery definition | Practice score >=80 plus configured hard-tier evidence unlocks a separate 5-item check; 4/5 verifies mastery | Reconciles the written check with the client's emphasis on difficult questions; confirm whether the client wants a different rule |
| Hard-tier evidence | Reviewed per-skill minimum independent hard-tier attempts/accuracy, frozen in policy | Exact count and threshold are not provided; prevent one lucky answer or easy-only points from qualifying |
| Difficulty tiers | Five internal tiers; reviewed A1/A2/B1/B2/C1 labels provide initial mapping only | Source CEFR labels are not empirical question calibration |
| Practice points | One deterministic, published rule per score zone and difficulty, clamped 0–100 | The source gives ranges, not one implementable formula; choose exact gains/penalties in Phase 1 |
| Diagnostic bounds | Configured 30–50 total questions, branch quotas, maximum duration and explicit early/insufficient-content outcomes | Avoid endless diagnostics or false certainty when pools are thin |
| Diagnostic-to-skill translation | Separate estimated readiness from verified mastery; assessed evidence and coverage rules govern any bypass | Do not claim leaf mastery from branch theta alone |
| Initial region | Explicit provisioned pilot region, proposed ROW to match current STEP storage; no region fallback | KSA data-residency deployment requirements must be resolved before any KSA rollout; STEP subject matter does not determine storage region |
| Mastery failure/retry | Keep practice history, require targeted remediation and fresh eligible evidence before a new reserved check | Prevent immediate memorized retries; choose exact eligibility/cooldown in Phase 1 |
| Reassessment | Versioned schedule/milestone policy; no auto-discard of in-flight work | Exact dates/milestones and diagnostic expiry require a product decision |
| Teacher override | Explicit scope, reason and audit; keep prior independent evidence intact | Overrides must not fabricate assessment history |
| Localization | Match existing STEP English UI, support Arabic explanations and correct mixed-direction rendering | Full Arabic interface translation is separately scoped if required |

Do not present v1's custom 100–300 ability estimate as an official STEP score or MAP/RIT-equivalent scale. Do not apply the v2 SEM <0.32 threshold to this uncalibrated v1 scale.

## 4. Existing-mode protection rules

### Code and integration

- Create a dedicated feature branch in each repository from a reviewed, recorded compatible baseline during Phase 0. Do not assume the latest Arabic branch is automatically the intended release base.
- The currently inspected Arabic references are frontend `cb11df77c3d698662d747a2e06c3caa73e2ea7e6` and backend `9e5532bf6f3f49307b154aa251ce487652dd0973`. Record actual chosen base/HEAD and working changes before implementation.
- Use dedicated backend `src/modules/adaptive-learning/` and frontend adaptive directories. No imports from STEP/NAFS business services, reducers, session stores or completion handlers.
- Reuse shared low-level UI primitives and existing auth/API infrastructure through their public interfaces. Match STEP presentation without importing `StepSession`, owner hooks or STEP-specific fetchers. Do not refactor existing shared components merely to style this feature.
- Permit only reviewed additive integration changes: backend module registration, new flag registration, frontend routes, gated Courses entry, an adaptive section in the current teacher dashboard and a section in the current student-profile page.
- Frontend and backend flags default off. Disabled frontend performs no adaptive discovery/polling/media/AI call; disabled backend rejects adaptive work before content/storage side effects.
- The new entry must fail independently: adaptive loading or failure cannot delay normal Courses discovery or hide other course cards.

### Data and runtime side effects

- Use the existing Zayd production database connection for the authorized, provisioned region. Add new `Adaptive*` tables to that same database; do not provision a separate production database or database server for this feature. New media objects/caches also use an adaptive namespace. No reusing or renaming existing STEP/NAFS/Arabic tables.
- Existing User/school/teacher-assignment data may be read for authorization; writes remain in adaptive-owned storage. No normal course enrollment or progress/stat/reward writes.
- Use additive, reviewed migrations applied explicitly. Do not put schema creation, import, publication or grant creation in application startup hooks. Do not run broad `prisma db push` against existing databases for this mode.
- New routes use a feature-owned shell matching the Zayd layout visually. Do not mount StudentLayout's existing engagement effects or existing practice/session providers by default. Existing account-level login tracking remains existing behavior.
- No normal engagement heartbeat, completion events, notifications, certificates or achievement writes from adaptive actions unless a later integration is explicitly scoped and tested.
- Unsupported/unprovisioned regions fail closed before physical client selection; never silently use another region's database or media bucket.
- Every route/media/tutor/report action checks current actor, region, role, program grant and relevant ownership. Teacher access requires explicit permitted students/programs; admin role alone is not an unrestricted tenant bypass.

### Evidence of protection

- Pin the chosen baseline and maintain a reviewed changed-file allowlist. Inspect every integration diff.
- Snapshot representative existing-mode records before and after synthetic adaptive journeys; use repository write spies/SQL-boundary audits to prove no forbidden targets are written.
- Run focused existing STEP, NAFS, Arabic, normal learning/reading, auth and Courses smoke checks. Broaden to Primary/science/avatar/shared UI where touched dependencies warrant it.
- Existing frontend Arabic isolation checks pin an old Arabic-only baseline and currently fail on later intentional shared changes. Record that inherited limitation; create an integration-aware adaptive audit rather than weakening or misreporting the old check.
- Passing isolation checks reduce regression risk; they are not a claim that software changes can never affect other modes.

## 5. Backend architecture

Base API: `/api/v1/adaptive-learning`. Dedicated Nest module with separated access, content, repository, diagnostic, scoring, path, practice, mastery, resources, tutor and reporting services.

The server owns question eligibility, verdicts, point deltas, difficulty, theta updates, path order and mastery. Browser requests never supply trusted correctness, earned points or unlocked status.

### Proposed isolated persistence

Logical names below map to `Adaptive*` models/tables. Final field types, constraints, indexes and SQL Server/PostgreSQL adapters are frozen in Phase 2.

| Entity | Purpose |
| --- | --- |
| Program / ProgramVersion | Program identity, published configuration, scale and package/policy references |
| SkillNode | Versioned arbitrary-depth parent tree, stable code, bilingual title, leaf status and exam weight |
| SkillPrerequisite | Directed hard/soft dependency edges; reject cycles and cross-program edges |
| Question / QuestionTag / AnswerKey | Versioned item body, primary leaf, secondary/error tags, tier, initial b, pool and private key |
| Stimulus / Asset | Reading passage/listening clip, grouping, ownership, transcript visibility and protected storage metadata |
| LearningResource | Skill-linked concept page, PDF, video or reviewed tutor context |
| ProgramGrant / TeacherGrant | Student/program eligibility and optional explicit adaptive capabilities; teacher scope must intersect existing school/student assignments rather than create a parallel teacher roster |
| AssessmentSession / SessionItem | Diagnostic/mastery lifecycle, frozen item order/served items, branch scores, bounds, version and policy |
| BranchAbilityState | Versioned per-student/program/branch estimates and evidence coverage |
| PracticeSession / AttemptLog | Leaf practice and immutable response/verdict/point/difficulty/theta/help telemetry |
| StudentSkillState / SkillEvidence | Current score/status and independently auditable basis for readiness/mastery |
| LearningPath / LearningPathItem | Path versions, ordered assignments, prerequisites, source and readable reason |
| MutationReceipt | Idempotent answer/start/finish/retry handling and stable responses |
| ResourceInteraction / TutorSession / TutorMessage | Mode-owned learning/help events and tutor history with assistance level |
| TeacherOverride / AuditEvent | Actor, scope, before/after values, reason and time; immutable override trail |
| SchemaMigration / ContentPublication | Explicit migration receipts, immutable package hashes, review/publication records |

Unique active-session/active-path constraints prevent conflicting runs where the policy requires one. All owner keys include region and program. Sessions freeze content/taxonomy/scoring policy versions. Publication never silently changes a question or rubric inside an active session.

### Diagnostic v1 algorithm

- Initial branch theta 150 on the provisional 100–300 scale unless a reviewed program anchor is configured.
- Initial tier b anchors: 120, 160, 200, 240, 280. These are starting settings, not measured calibration.
- `P(correct) = 1 / (1 + exp(-(theta - b) / 25))`.
- `thetaNew = clamp(theta + K * (response - P), 100, 300)`; define an exact, versioned K decay from 30 to 10 in Phase 1.
- Choose from diagnostic-only eligible/unseen items near current branch theta, balance under-sampled branches, enforce exposure/stimulus rules, and use stable recorded tie-breaking.
- Decide branch quotas, minimum evidence, v1 stability proxy and maximum bounds explicitly. Report insufficient evidence rather than pretending certainty or falling into practice items.
- An incorrect answer is evidence of a possible gap, not automatic proof that every prerequisite is weak.
- Assessment sessions have active/paused-if-policy-allows/submitted/completed/expired/abandoned states. Server time controls deadlines; accept each answer once, no skip/back/change unless the final policy explicitly allows it.

### Practice, path and mastery

- Practice points use exact policy-versioned gains/penalties by score zone and tier. Clamp at 0–100; retain independent accuracy, assistance and hard-tier evidence separately.
- In a rolling three-answer window, two failures lower the eligible tier; three consecutive correct increase it, within configured bounds. Define boundary behavior and prevent accidental multiple adjustments from overlapping windows.
- Build paths using prerequisite topological order, exam weight, weakness and stable tie-breaks. Soft prerequisites recommend; hard prerequisites gate. Never delete previously completed path/history.
- Failure in a prerequisite may revise the active queue with a new reason; reconcile in-flight items and teacher overrides without duplicating work or auto-submitting sessions.
- Proposed mastery gate: qualifying practice evidence plus five reserved unseen items, feedback off, pass >=4/5. Eligibility and verdict are server-controlled; exact hard-tier composition is frozen in Phase 1.
- Reserve mastery forms atomically. Fresh retries require sufficient unseen content; otherwise show a content-unavailable state and retain progress. Do not substitute previously practised questions.
- Branch progress is a defined rollup over eligible leaf skills, with counts and denominator visible. Never add child point totals into a fake branch mastery score or treat a locked/unknown leaf as mastered.

### Proposed API groups

| Group | Example operations |
| --- | --- |
| Discovery | List granted programs; get program overview/readiness/current action |
| Tree/path | Read safe tree, skill details, active path, assignment reasons and progress |
| Diagnostic | Start/resume, get active item, submit item answer, finish/read report |
| Practice | Start/resume a leaf session, get current item, submit answer, retrieve permitted feedback |
| Mastery | Check eligibility, start/resume, submit answers, finish/read result |
| Learning | Read assigned resources, retrieve authorized asset, record interaction |
| Tutor | Start owned skill-scoped tutoring, send message, read owned history |
| Teacher | Read scoped heatmaps, growth/cohort reports and apply audited overrides |
| Authoring/import | Offline validation, preview, explicit provisioning/publication commands; administrative UI is later scope unless needed |

Each mutation includes stable requestId and expectedRevision where applicable. Validate DTOs and safe response schemas. Return stable codes for disabled/unavailable/content-insufficient/access/revision/request/phase conflicts. Reports and item APIs must not expose private keys or hidden assessment explanations.

### Reliability and assessment integrity

- Persist served item, attempt, score/theta transition, skill/path mutation and receipt atomically. No score credit twice after timeout/retry/double click/concurrent tabs.
- Use short database transactions, unique constraints and compare-and-swap revisions. Call external AI outside transactions and reauthorize/revalidate at persistence boundaries.
- Server state is authoritative after reconnect. Recovery journals are scoped to account/region/program/session; account switches abort old work and cannot replay it into a new account.
- Question pools are strictly separated at source-item lineage and shared-stimulus level, not only by copied question IDs. Reworded duplicates and a familiar passage/clip can leak assessment content.
- During active diagnostics/mastery, block help/explanation endpoints for protected items and inappropriate parallel tutoring; learner payloads, assets, bundles and error details must not leak keys. Independent assessment is unassisted by platform policy, not a claim of remote proctoring.
- Use request bounds, rate limits, private media access, no-store for private assessment responses, bounded telemetry and retention policies. Do not send complete bank/keys to the browser.

## 6. Frontend design and structure

Dedicated folders: `src/components/adaptive-learning/`, `src/pages/student/adaptive-learning/`, `src/pages/teacher/adaptive-learning/`, feature-owned hooks/types/services/utils and local preview/test harnesses.

Proposed student routes:

- `/student/adaptive-learning` — program discovery.
- `/student/adaptive-learning/programs/:programId` — overview/current action.
- `/student/adaptive-learning/programs/:programId/path` — personal path and skill tree.
- `/student/adaptive-learning/diagnostics/:sessionId` — diagnostic player.
- `/student/adaptive-learning/skills/:skillId` — concept/resources and skill summary.
- `/student/adaptive-learning/practice/:sessionId` — adaptive practice player.
- `/student/adaptive-learning/mastery/:sessionId` — independent check player.
- `/student/adaptive-learning/results/:sessionId` — authorized assessment results.

Teacher reporting starts inside the existing `/teacher/dashboard` and `/teacher/student-profile/:studentId` pages. Feature-owned components/services render these additions; do not create a separate teacher dashboard or portal. Deep links, if needed for expanded detail, return to that same teacher workspace. Backend authorization uses the logged-in teacher's existing permitted student/school assignments intersected with adaptive program access; frontend controls are convenience, not authorization.

### Match current Zayd STEP UI

Use the inspected STEP UI as a visual reference: `StepShell.tsx`, `StepCourseCard.tsx`, `StepPlayer.tsx`, `StepPractice.tsx` and current student STEP pages. Reuse presentation primitives; do not reuse their stateful business/session components.

- Outfit typography; white content surfaces; slate text; light blue accents; dark navy primary buttons.
- Match current STEP main-panel width (approximately 1087 px), spacing, rounded desktop panels/cards and edge-to-edge mobile treatment.
- Follow STEP question option styling, passage/audio placement, progress bars, back links, breadcrumbs, loading/errors and completion patterns.
- Program card: distinct “Adaptive Learning — STEP” label so users do not confuse it with existing STEP practice.
- Overview: diagnostic status, branch summary and one clear Start/Continue action.
- Path: ordered skill cards and a collapsible tree; show current task, foundation dependencies, score/difficulty and readable assignment reasons.
- Diagnostic/mastery: calm exam interface, one current question, context passage/audio and progress. No correctness colors, hints, points changes or explanations that reveal the answer during evaluation.
- Practice: current skill, tier, 0–100 practice score, answer feedback, explanation/hint/help action and a visible mastery eligibility state. Show earned points only after server confirmation.
- Learning view: concise lesson/resource list and “Continue practice”; video duration is shown only when known. AI is optional and clearly labelled.
- Result view: distinguish ability estimate, independent check result and practice points; show limited coverage honestly.
- Teacher view: collapsible branch/leaf heatmap, growth chart, intervention list and audited override dialog with required reason.
- Status colors use text/icons as well as color. Keyboard/focus behavior, 44 px touch targets, mobile audio, long passages, Arabic explanations and screen-reader announcements must be checked.
- Feature-only styles must be scoped; avoid global CSS overrides. No redesign of existing Zayd pages is part of this work.

### Integration with the current teacher dashboard

The inspected `src/pages/teacher/dashboard.tsx` currently composes `NafsTeacherResults`, `TeacherProgramResults` and `TeacherCurriculumDashboard`. Add a feature-gated `AdaptiveTeacherResults` section to that composition, following the same card/table styling. Keep existing sections, totals, filters and service responses intact. Load adaptive data independently so its error/slow request cannot block the existing teacher dashboard.

Teacher flow:

1. Teacher logs in normally and opens the existing Teacher Dashboard.
2. The new “Adaptive Learning — STEP” section lists only their authorized students with adaptive access. Its own program/class/status/date filters are labelled and do not silently change existing curriculum filters.
3. Show diagnostic status/date, branch ability summary, mastered-leaf count out of the published eligible total, current skill, last activity and needs-help indicators. Students without a completed diagnostic show “Not assessed,” not zero ability or failed mastery.
4. Selecting a student opens the existing student-profile route with an added adaptive section/tab. It shows diagnostic history, tree/leaf evidence, practice points and difficulty reached, mastery-check results, current path/reasons and AI/hint use. Existing profile sections remain available.
5. Expand a branch to see its leaves; expand a leaf to inspect permitted answer history, error patterns, teaching resources and independent-vs-assisted evidence. Reserved active assessment keys are not exposed through the student-facing APIs.
6. Authorized teacher actions can reorder a path, add an eligible skill, unlock a prerequisite or apply an explicit status override, with a reason and before/after audit. A teacher override is labelled and never rewrites a diagnostic answer or claims an independent mastery check was passed.
7. Assessment scoring remains automatic: the student takes diagnostics/mastery checks in the adaptive player; committed results update the adaptive tables in the same database. The dashboard fetches fresh summaries after teacher actions and on refresh/re-entry or a bounded visible-panel refresh; sockets are not required for v1. An old assessment remains available in history after reassessment.

Implement these queries under the feature's teacher API namespace with pagination and scoped aggregates. Do not graft adaptive points onto the current “Total Points,” diagnostic theta onto existing CEFR, or leaf mastery onto ordinary “Completed Lessons.” Existing PDF/bulk-report generation remains intact; inclusion of adaptive detail in exported reports is an explicit later extension unless added to the agreed v1 scope.

## 7. STEP content preparation and later import

Observed source inventory: 16 Grammar Word files (one empty), 20 Reading Word files, 10 Listening Word files and 10 associated audio files. The empty file is `Grammar Topics/1.4 Modals & Semi-Modals.docx`; its Ability/Obligation/Probability subtopics contain content.

Grammar contains numbered subskills, A1/A2/B1/B2/C1-labelled questions, marked keys, concept explanations, bilingual rationales and hints. Reading includes passages and question-type tags such as Detail/Inference with answer-finding guidance. Listening includes clips and question documents; explicit skill/difficulty labels and explanation coverage need review.

The specification's 944-question figure is a target/source claim, not a verified count for this folder. Phase 1 produces the deduplicated count and coverage report; do not count answer markers or worked examples as questions.

### Import pipeline

1. Read source files without modifying originals; assign hashes, source-relative paths and stable question/stimulus identifiers.
2. Extract paragraphs/tables, choices, marked keys, explanations, hints, subskill headings, level labels and audio relationships into a private draft package. Flag empty files, malformed material and ambiguous extraction.
3. Build a master review spreadsheet/JSON mapping source → tree leaf → difficulty tier/b → explanation/hint → usage pool → stimulus lineage → review status.
4. Preserve raw text and source locations. Normalize separately for runtime; never silently rewrite a question or invent an official answer.
5. Map grammar subskills to actual leaf concepts; map reading/listening to comprehension skills, not just passage titles. A passage is a stimulus; “Inference” can be a skill.
6. Have a content reviewer validate keys, ambiguity, intended skill, difficulty, prerequisites, exam weights and resources. Example source questions allow multiple plausible time words; extraction success is not academic validation.
7. Split pools using duplicate/stimulus groups; produce coverage by leaf × difficulty × pool and reserve enough unseen mastery/reassessment forms. Current small per-level samples may require additional reviewed items.
8. Validate and preview an immutable package offline. Publish only reviewed, adequately covered skills; unsupported leaves remain unavailable instead of blocking all existing modes.
9. Explicitly provision new adaptive storage/grants and publish the package in the selected test environment. Import must not touch existing STEP tables or public frontend assets with keys.
10. Keep live sessions pinned to their published version. New package publication applies to new sessions/path policy; map stable skill codes and audit any state migration rather than silently overwriting mastery.

Sample fixtures are clearly marked synthetic, private to test/dev code, and excluded from production content discovery/bundles. They must include several leaves, a prerequisite chain, different difficulty tiers and enough non-overlapping pools to test the full journey.

## 8. Tracking and reporting definitions

| Scope | Stored evidence / UI meaning |
| --- | --- |
| Answer | Question/version/pool/stimulus, owner/session/skill, selected response, correctness, submitted/server times, bounded response duration, points delta, tier, theta before/after and assistance |
| Leaf skill | Practice score, independent accuracy, hard-tier evidence, status, mastery evidence/source/date, last activity and policy/content versions |
| Branch | Eligible/mastered/in-progress/weak/unknown counts and coverage; explicit rollup rule |
| Diagnostic | Branch ability estimates, items served, coverage, completion reason, score version and comparison-compatible historical results |
| Mastery | Frozen form, 5-item verdict, eligibility evidence, attempt history and pass/fail; no manufactured evidence after teacher override |
| Path | Current item, next items, dependency reason, source (diagnostic/practice/teacher), revisions and completed history |
| Learning/help | Resource shown/opened/completed where measurable, hints used and AI assistance level; opening a resource alone does not establish learning |
| Teacher action | Current authorized actor/scope, reason, before/after state and impact on path |

Separate estimated readiness from verified mastery and separate assisted practice from independent checks. Response time alone is not proof of ability; bound invalid client timing and retain server timing. Do not infer mastery merely from video completion or points accumulated with extensive hints.

Historical growth comparisons require compatible scoring/content versions; label changes rather than drawing misleading lines across incompatible scales. Cohort intervention groups need minimum evidence and authorized cohort membership; avoid unsupported conclusions from a single wrong answer.

Define retention/deletion/export of attempt/tutor data and regional storage before release. Compliance targets in the specification are requirements to evaluate; completion of this feature does not by itself certify NELC compliance.

## 9. Phase-by-phase execution

Complete phases in order. Each phase ends with concrete outputs, relevant checks, updated status/evidence, and local commit(s) in each changed repository. Record actual results and inherited failures; do not claim mocked checks prove live SQL/cloud/device behavior. Do not create empty commits for unaffected repositories.

### Phase 0 — Baseline and isolated development setup

- [x] Record compatible frontend/backend baseline commits, working status, relevant guidance and current checks; preserve unrelated changes.
- [x] Prepare dedicated `feat/adaptive-learning` branches/worktrees under `C:/Users/talha/.codex/worktrees/adaptive-learning/` and attach both to the chat.
- [x] Record integration allowlist, forbidden write targets and existing-mode regression baseline, including inherited failing checks.
- [x] Keep a versioned copy of this plan in both implementation repositories and establish phase status/evidence files.

Exit: isolated checkouts and reproducible baseline exist; no mode behavior or production data changed.

### Phase 1 — Freeze rules and inventory content

- [x] Freeze the decisions in section 3 under policy-v1.json, recording the owner's mastery selection, client requirements and exact engineering defaults separately.
- [x] Inventory/hash STEP files and extract a private draft question/stimulus/skill manifest: 778 candidates (660 Grammar, 75 Reading, 43 Listening), with empty/missing/ambiguous content flagged; no source approval or publication fabricated.
- [x] Define taxonomy, prerequisite validation, item pools, states and algorithm policy version 1; real draft pools remain unassigned pending reviewed coverage.
- [x] Design a synthetic 360-item/6-skill/3-branch package and 16 acceptance journeys; freeze the initial ROW/same-database engineering scope and covered Grammar-first real-content pilot.

Exit: implementable rulebook, content gap report, schema-neutral package format and sample acceptance journeys. Academic content approval can continue later; unresolved rules affecting engine behavior cannot be concealed behind fixtures.

### Phase 2 — Contracts, isolated schema and access

- [x] Define shared frontend/backend contracts, errors, phase transitions, ownership, stable IDs and idempotent mutations.
- [x] Add default-off feature flags and explicit regional/program/teacher access policies.
- [x] Prepare adaptive-owned models, additive SQL migrations, constraints, indexes and offline provisioning/rollback previews.
- [ ] Repository adapter and guarded disposable-SQL-Server tests are implemented; actual provider execution remains blocked (no local SQL Server/Docker available). Nullable dates, JSON, CAS concurrency and receipts must pass on that provider before Phase 2 acceptance.
- [x] Freeze versioning/publication, private answer-key projection and media access contracts.

Exit: schemas/contracts/access pass offline and disposable-database checks; no existing table altered; disabled mode causes no feature startup write/connection/import.

### Phase 3 — STEP-style frontend shell and preview

- [x] Create the adaptive shell, routes, account boundary and independently authorized-discovery entry card. Real sessions remain future work; production entry fails closed while backend is unavailable.
- [x] Build synthetic overview, diagnostic player, path/tree, lesson, practice, mastery, result and teacher-preview screens in a local-only harness.
- [x] Match STEP panel/card/typography conventions, controls, passage/audio layout and responsive behavior; desktop/mobile screenshots reviewed.
- [x] Cover disabled, denied, empty/insufficient-content, loading/error, offline/resume and long-text preview states; no claim of real offline persistence/audio/teacher integration yet.

Exit: desktop/mobile/keyboard walkthrough is reviewable and visually consistent with Zayd STEP; fixtures stay out of production imports; existing Courses cards/routes remain functional.

### Phase 4 — Adaptive diagnostic engine

- [x] Implement owned start/resume, frozen item serving, pool/exposure isolation and branch balancing.
- [x] Implement deterministic theta/K rules, answer transactions, bounds/stopping and limited-evidence outcomes.
- [x] Connect the real frontend transport with hidden-feedback assessment UI and recovery after uncertain submissions.
- [x] Produce branch profile and evidence-qualified initial skill classifications.

Exit: synthetic correct/wrong/mixed journeys adapt predictably, terminate correctly and resume without duplicated answers; no key/hint leaks or false leaf-mastery claims.

### Phase 5 — Personal path and tree tracking

- [x] Implement prerequisite traversal, hard/soft dependency rules, priority ordering, readable reasons and versioned active path.
- [x] Implement skill state and branch rollups with evidence/source distinctions.
- [x] Connect path/tree/current-task screens and foundation-first navigation.
- [x] Test cycles, missing prerequisites, unknown/locked skills, path exhaustion, completed path and safe regeneration.

Exit: different synthetic weakness profiles produce explainable different paths; a student can leave and resume the correct task; existing program progress remains unchanged.

### Phase 6 — Adaptive practice and points

- [x] Implement practice-only item serving, score-zone policy, rolling difficulty adjustments and immediate feedback.
- [x] Save immutable attempts, assisted/unassisted evidence and exactly-once point changes.
- [x] Connect score/tier/feedback UI and relevant hints, plus 3-error/stall remediation triggers.
- [x] Handle scarce tiers, repeated exposures, duplicate submits, concurrent tabs and network recovery.

Exit: score and difficulty behave according to the frozen rules, cannot be manipulated by the browser and do not change LMS rewards or STEP grades.

### Phase 7 — Learning resources and scoped AI help

- [x] Implement skill-linked concept pages/PDF/audio/video access and mode-owned resource interactions.
- [x] Implement remediation selection and prerequisite detours with a reliable return to the path.
- [x] Add optional, default-off scoped text tutoring using current skill/reviewed teaching context and permitted failed-practice evidence.
- [x] Block independent-assessment help/key access, enforce actor/region scope, bound AI calls and provide deterministic resource fallback on provider failure.

Exit: struggle journeys reach appropriate teaching and return to practice; provider failure does not erase progress; AI cannot award points/mastery or retrieve reserved answers.

### Phase 8 — Mastery checks and progression

- [x] Implement confirmed eligibility, atomic unseen-form reservation, feedback-off check and server grading.
- [x] Pass creates independent mastery evidence and unlocks eligible dependents; failure assigns remediation/retry requirements.
- [x] Connect eligible/check/result/next-skill states and accurate branch rollups.
- [x] Test insufficient unseen items, refresh, double finish, expiry, grant revocation, stale forms and account replacement.

Exit: all representative sample journeys run diagnostic → path → learn/practice → check → mastery → next skill, with no duplicate score or historical evidence loss.

### Phase 9 — Teacher reporting and reassessment

- [x] Add the independently loaded, feature-gated adaptive section to the current teacher dashboard and adaptive detail to the current student-profile page; retain current NAFS/program/curriculum results and report exports.
- [x] Build scoped leaf/branch heatmaps, student detail, comparable growth history and evidence-based intervention groups using existing teacher/student assignments plus adaptive permissions.
- [x] Add audited status/unlock/path overrides with dependency/in-flight-session conflict handling.
- [x] Implement versioned diagnostic expiry/milestone triggers and path revision while retaining old results and override provenance.
- [x] Add teacher/student access and report privacy tests; show counts/evidence gaps and assistance clearly.

Exit: teachers can inspect and adjust only permitted students; report totals reconcile to attempts and skill evidence; reassessment changes recommendations without rewriting history.

### Phase 10 — Reviewed STEP content import and acceptance

- [ ] Finalize the master mapping, keys/rationales/difficulties/prerequisites and pool/stimulus splits with content review.
- [ ] Publish a small Grammar pilot package first in the disposable/test environment using explicit import tools.
- [ ] Run actual-content sessions, verify Arabic/English rendering and answer explanations; evaluate coverage and adaptive progression with a teacher.
- [ ] Expand to additional Grammar, then Reading/Listening as each has sufficient reviewed coverage and private media readiness.
- [x] Record remaining question/resource gaps rather than inventing a ready 944-item bank or enabling inadequate skills.

Exit: at least the agreed pilot scope has reviewed usable content and enough unseen items for the promised flow; publication is reproducible and leaves existing STEP content untouched.

Engineering preparation: private review CSV and deterministic runtime UUID mapping, reviewed runtime candidate validator and additive SQL preview are available. Academic approval, sufficient pool coverage, actual test publication and teacher-led actual-content/frontend acceptance remain pending. See docs/adaptive-learning/PHASE10_STATUS.md.

### Phase 11 — Isolation, regression and release preparation

- [ ] Run frontend/backend type checks/builds and focused engine/access/recovery/reporting tests.
- [ ] Run actual-provider disposable DB tests for concurrency/idempotency/null date/publishing behavior, plus relevant existing-mode regressions.
- [ ] Browser-check desktop/mobile, keyboard/screen reader states, audio, long passages, teacher flows and feature-off behavior.
- [ ] Audit no private bank/key leakage, no forbidden table/event writes, default-off boot behavior, package versions and media access.
- [ ] Exercise expected pilot load; cap expensive tree/report queries and AI usage, add suitable indexes and fix observed bottlenecks.
- [ ] Prepare exact commit/config/migration/package/grant checklist, operational metrics, rollout order, disable procedure and rollback rehearsal.

Exit: evidence supports a test-ready release; limitations and content/speech/calibration gaps are explicit. This phase prepares release and does not itself authorize hosted deployment.

### Phase 12 — Controlled pilot release and tuning

- [ ] After explicit release authorization, provision only adaptive-owned storage/content/grants in the selected target; deploy compatible backend/frontend and enable scoped flags.
- [ ] Verify real login, region, item selection, save/resume, scoring, independent checks, teacher scope and unchanged existing modes with test accounts.
- [ ] Run a small teacher-supervised pilot, inspect item ambiguity/coverage, difficulty distributions, completion/drop-off and false mastery signals.
- [ ] Tune only through new versioned policies/packages; preserve comparable history and in-flight sessions.
- [ ] Expand access only after pilot acceptance and adequate content coverage; keep v2 psychometric calibration a separate workstream.

Exit: actual pilot acceptance and rollback evidence, distinct from synthetic engineering acceptance. Any production operation is recorded with actual target/versions and bounded scope.

## 10. Verification matrix

| Area | Required proof |
| --- | --- |
| Access | Missing/expired/revoked grants, inactive account, wrong role/student/teacher/program/region and cross-owner IDs denied |
| Diagnostic | Branch coverage, adaptive movement, repeat avoidance, stopping/expiry/exhaustion, no platform help and server answer ownership |
| Practice | Exact point/range rules, tier boundaries, assistance, rolling windows, struggle detection and no duplicated score |
| Path | Acyclic prerequisite ordering, missing foundations first, safe regeneration, readable reasons and consistent rollups |
| Mastery | Confirmed eligibility, independent unseen pool, 4/5 proposed gate, immutable result, retries and insufficient-content behavior |
| Recovery | Refresh/offline/lost reply, stable request replay, concurrent tabs, account replacement and changed content/policy/grant |
| Content | Source integrity, keys private, duplicate/stimulus leakage prevention, real counts and sufficient per-skill/tier/pool coverage |
| AI/media | Owned scoped context, private assets, provider failures/deadlines, no hidden answer retrieval and no grading authority |
| Reports | Teacher scope, assisted vs independent distinction, evidence/source labels, compatible growth and audit trail |
| Existing modes | Additive integration diff, forbidden-write assertions, normal STEP/NAFS/Arabic/learning/auth/Courses checks and disabled-feature independence |

## 11. Rollout and rollback

Proposed flags: backend `LMS_ENABLE_ADAPTIVE_LEARNING=false`, frontend `VITE_LMS_ENABLE_ADAPTIVE_LEARNING=false`; separate AI-help opt-in and explicit provisioned-region configuration. Freeze exact names/contracts in Phase 2.

Rollout order: reviewed additive migration creating `Adaptive*` tables inside the existing production database → verified private content package → compatible backend → compatible frontend → explicit tester grants → flags for the scoped pilot → real acceptance. No separate production database is created. A frontend flag is build-time configuration and may require rebuilding; it is not the security boundary.

Rollback: disable backend adaptive access and hide its frontend entry, stop only adaptive jobs if introduced, retain evidence/history/content versions and revert feature code as needed using compatible schema. No table drops, existing content resets, shared user resets or program-wide grading rewrites. Do not modify old STEP/NAFS/Arabic flags to disable this mode.

Operational metrics: adaptive-only error/conflict rates, latency, answer retry/duplicate prevention, content exhaustion, branch coverage, tier distribution, score/mastery eligibility rates, provider usage/failure and report query cost. Do not log keys, signed media URLs, credentials or unrestricted tutor messages in shared application logs.

## 12. Working agreement and initial deliverable

Phases 0–9 engineering changes are on the dedicated frontend and backend feat/adaptive-learning branches. Phase 2 actual SQL Server acceptance is explicitly still blocked. Diagnostic, path, practice, resource/tutor, mastery and teacher/reassessment checks have synthetic acceptance; these are not live release acceptance. Phase 10 adds reviewed actual STEP content import and acceptance. The same existing production database remains the intended target for additive Adaptive* tables; no database migration or production operation was executed during these phases.

At every phase handoff report: what changed, affected repositories/files, checks actually run, existing-mode isolation evidence, remaining blockers and local commit IDs. Stop at unresolved behavior that affects correctness rather than guessing client decisions. Routine implementation choices within the agreed rules do not require repeated approval.

The source document's eight-week schedule is indicative, not a delivery commitment. Estimate implementation after Phase 1 establishes content coverage, required pilot region, scoring/mastery decisions and teacher-report scope. Track engineering completion separately from content approval, live release, academic calibration and regulatory assessment.
