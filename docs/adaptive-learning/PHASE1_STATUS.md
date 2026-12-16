# Phase 1 rulebook and content inventory

Status: complete for engineering rules, draft inventory, package format and synthetic acceptance design. Phase2 is not started. Real content remains draft-only; academic/content coverage gates remain open as planned.

Both repositories remain on feat/adaptive-learning. Frontend Phase1 starts from e7e544476c8d59740ad8c95c922347e996320f23; backend starts from40da03727cb1f25d092c9569f43f1245c7b96cf8. See PHASE1_VERIFICATION.json and the final chat/local handoff for actual commits and checks.

Completed:

- Frozen versioned v1 engineering policy, with the owner's explicit mastery selection and later client-requirements instruction recorded separately from exact engineering defaults.
- Inventory/hash of56 content files plus3 metadata files;778 source questions,66 Grammar source leaves,30 stimuli,57 concept resources, source locators, keys/ambiguity preserved privately and no originals modified.
- Draft104-node taxonomy (80 proposed leaves), prerequisite proposal review list, cycle/leaf/pool validation and per-skill/tier/pool gap report, including zero-coverage leaves.
- Schema-neutral private authoring JSON/CSV and offline structural/publication-preview tooling. No actual bank or keys in frontend src/public/dev fixtures.
- Synthetic360-item/6-skill/3-branch fixture with90 diagnostic,210 practice and60 mastery items, safe frontend practice preview, and16 explicit acceptance journeys.
- Offline positive/negative boundary checks, source reproducibility/hash checks, rejected draft/synthetic publication and cross-repository policy/plan/preview isolation evidence.

Read DECISIONS_V1.md, RULEBOOK_V1.md, policy-v1.json, PACKAGE_FORMAT_V1.md, CONTENT_GAPS.md and ACCEPTANCE_JOURNEYS_V1.json. Reproduction commands are in PACKAGE_FORMAT_V1.md. Source keys/data live only under backend content/adaptive-learning/step-draft/v1/private; never import them into a frontend/public/runtime bundle.

No runtime module, API, route, UI mount, feature flag, schema/table, package/dependency, original test or shared mode/auth/teacher source was changed. No app startup, production DB connection/write, cloud call, account grant, push or deployment occurred. Later tables remain in the same existing production database. Existing teacher reporting will be extended within the current dashboard/profile in later phases.

Existing Phase0 failing tests remain inherited baseline findings and were not edited/claimed fixed:73 backend HTTP fixture failures,2 frontend NAFS practice-session failures and the historical Arabic-only isolation check. The Phase0-only verifier is a frozen historical check and intentionally cannot validate later plan/tool additions; use the new phase1-check.cjs plus unchanged protected Git object evidence for this phase. Full application builds/regressions need not be repeated when protected runtime/dependency/config sources are byte-identical; Phase1 checks target the new offline tooling/data.

Remaining content gates:944-spec versus778-folder discrepancy;11 missing/ambiguous single-choice keys;9 three-choice items; missing DNA passage; chart/key conflicts; misfiled tense questions; real skill/difficulty/resource/prerequisite review; and enough separate unseen items for full diagnostic/practice/mastery/retries. All real-source approvals remain false and real-source pools null. No calibrated psychometric, actual audio, human-device or teacher acceptance is claimed.

Next Phase2: shared safe API contracts, access/default-off flags, same-database additive model/migration preparation and disposable-provider validation. Do not start application scoring until the frozen rulebook is carried into phase-specific contracts/tests.

Backend .gitattributes adds only the adaptive content byte-preservation rule so inventory checksums survive Windows/CI line endings. Existing attribute rules remain unchanged.
