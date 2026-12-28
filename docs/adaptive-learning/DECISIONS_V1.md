# Phase 1 decisions and authority

Status: frozen for v1 engineering implementation; real source academic approval is pending.

The owner instructed us to implement the client requirements. In this turn the owner explicitly selected: 80 practice points plus at least 4 of the latest 5 hardest-tier unassisted answers correct, followed by a separate 5-question check requiring 4 correct. The follow-up was “use what is intended in the client requirements.” This supersedes treating that mastery choice as unresolved.

The client specification supplies the architecture, 5-level difficulty anchors, 30–50-item diagnostic aim, logistic formula, K range, practice point ranges, three-answer adaptation, 3-error remediation, five-item check, and teacher oversight. Its ranges and missing operational details need deterministic engineering choices. The exact values below are engineering defaults within that scope, not numbers purportedly dictated by the client. They are recorded in policy-v1.json and must be versioned rather than changed silently in an active session.

| Decision | Frozen v1 implementation rule | Authority |
| --- | --- | --- |
| Difficulty | 5 internal tiers; proposed A1/A2/B1/B2/C1 → 1/2/3/4/5; b=120/160/200/240/280 | Spec anchors; source label mapping requires academic review/calibration |
| Practice points | Score before answer 0–69: +10/−3; 70–89: +5/−5; 90–100: +2/−7; clamp 0–100 | Exact engineering choice within client's ranges |
| Assistance/repeats | Assisted correct answers earn no positive points; repeats/replays cannot earn points/difficulty/hard evidence again for the same student/skill/content version | Independent mastery integrity; source did not define precise hint credit |
| Diagnostic | Branch theta starts150, clamp100–300, logistic scale25, K=max(10,30−min(prior branch responses,20)), round theta to6 decimals | Spec formula/range plus exact decay choice |
| Stopping | Min30, max50, min10 per major branch; after minimums require last5 branch theta range<=15 for every branch; max/deadline/exhaustion bounded | Engineering defaults; stability proxy is not calibrated SEM |
| Timing | Diagnostic45minutes and mastery10minutes, server deadline continues across disconnect | Configurable engineering defaults, not official STEP test timing |
| Mastery qualification | Score>=80, latest5 distinct credited answers all tier5, all unassisted, >=4 correct | Explicit owner selection; hardest-tier questions normally reached at score90 |
| Independent check | 5 unseen questions, all tier>=4 and at least3 tier5; pass4/5; feedback/help off | Spec gate plus operational form composition |
| Failure/retry | Preserve history, cap score79; require remediation acknowledgement and5 fresh qualifying hard answers after failure, then fresh form | Engineering retry policy; no exposed items/stimuli reused |
| Reassessment | 30days or10 newly independently mastered skills; evaluated at next safe entry/milestone | Configurable engineering defaults; preserves old results and active assessments |
| Pilot | Generic STEP engine with Grammar/Reading/Listening; first reviewed real-content rollout starts with covered Grammar leaves in Parts of Speech/Tenses/Modals | Engineering staging consistent with reviewed plan, not a claim all content is ready |
| Database/region | Same existing production database; initial provisioned ROW only, no region fallback; no DB operation in Phase1 | Owner's same-database requirement and existing STEP compatibility |
| UI/teacher | STEP-style English interface with Arabic explanations; added adaptive section in current teacher dashboard/profile | Owner request |

No inferred source key, difficulty calibration, prerequisite, official exam-domain weight or source academic approval is asserted. Proposed source prerequisites stay separate from the operative synthetic graph. Unreviewed exam weights default equally for development; reviewers provide real weights later. Client-specific changes to these engineering defaults can be made as a new policy before rollout without changing existing modes.

The earlier Phase0 plan's unresolved-decision list remains useful history; for current implementation use this document and policy-v1.json. Phase2 must create safe API/access/storage contracts. Phase1 introduces no mounted engine, database table, feature flag, route, or application UI.
