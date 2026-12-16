# Adaptive STEP rulebook version 1

Normative machine-readable values: policy-v1.json. This document specifies behavior and edge cases for later implementation. The reference Python functions are offline expectation calculators, not the deployed engine.

## Diagnostic selection and completion

Freeze program/content/taxonomy/policy and seed in each assessment. Pick the least sampled eligible major branch, then an unseen diagnostic item nearest to that branch's theta. Stable branch-code/item-ID seeded tie-breaking is persisted. Never take a practice/mastery item to fill a diagnostic gap. Evaluate only accepted responses; duplicate UUID replay returns the recorded result and cannot move theta again.

Min30 total and10 per branch for STEP's three branches. Branch windows use theta values AFTER each of its last5 answers. Once minima are met and every window's maximum−minimum<=15, complete normally. At50 stop, with coverage/stability explicitly reported; after the45minute server deadline or pool exhaustion, retain evidence and report insufficient coverage honestly. A result with missing quotas is not a valid complete placement. This is a provisional v1 stability heuristic, not 2PL/EAP/SEM or an official exam score. No hints, correctness, keys, rationale, AI, skip or answer changes during an assessment. Resume the same session before its deadline; a disconnected clock does not pause.

Track item AND stimulus exposure for each student/program. Multiple unseen items on one stimulus can belong to the same active form; do not use that stimulus again for a later independent form or any practice pool. Item lineage, normalized duplicate fingerprint, stimulus digest and media hashes all participate in the pool partition. Learning resources containing a reserved stimulus are forbidden. The sampler must account for remaining branch quotas and form capacity; inability to fit content produces an explicit gap, never overflows50 or crosses pools.

## Readiness and path

Use separate readiness (unknown/weak/ready/locked), learning status (not_started/in_progress/proficient/mastered/teacher_placed), assistance and evidence provenance. A branch estimate alone cannot establish leaf mastery. At least3 direct independent leaf responses are needed for a readiness judgment; accuracy below60% suggests weakness. A hard prerequisite can lock dependent work; b more than40 above theta is an additional pending-readiness signal only when a confirmed hard prerequisite is unresolved. Otherwise unmeasured skills remain unknown and get a low-stakes practice placement, not a fictitious failure.

With >=3 direct leaf observations all correct and all b<=theta−25, a diagnosed-strength bypass is allowed. Record that evidence/source; it does not add an independently verified mastery to the teacher's verified count. Teacher placements are likewise distinct from independent passes.

Tree containment and prerequisite dependencies are separate graphs. Source code1.2.1.2 contains both Past Simple questions and more-specific descendants; create a core leaf for its direct questions rather than make an operational leaf also have children. Reject missing parents, duplicate IDs, disconnected/cyclic trees, self/foreign/duplicate prerequisites and hard/soft cycles. Topologically order hard foundations, then exam weight, weakness and stable skill code. Soft prerequisites recommend. Proposed source edges are not live hard gates until reviewed. New path revisions retain history, in-flight work and audited teacher decisions.

## Practice and assistance

Start score0; apply the zone containing the score BEFORE the answer. Example69 correct →79,89 correct →94,90 wrong →83. After scoring, clamp difficulty to the new zone:1–3 below70,3–4 at70–89,5 at90–100. Within a zone, begin at its lowest eligible tier and use a rolling window of up to3 newly credited answers:2 wrong lower one tier,3 correct raise one; consume/reset that window after an adjustment to avoid double changes from overlapping windows. Assistance/review answers do not create independent tier evidence. Every answer is logged even if it cannot earn credit.

Hint/tutor assistance is stamped before delivery and remains attached to the owned attempt across refresh/retry. Assisted correct gain0; assisted wrong has the normal zone penalty. Repeating the same question lineage never earns more points, tier movement or mastery evidence for that student/skill/content version. A failed mastery check resets the eligibility epoch, not exposure. Pure transport replay is the same immutable attempt, not a new answer or penalty.

Three consecutive wrong credited answers, or10 credited answers with no positive net score gain, triggers remediation. Missing authored resources are shown as unavailable; do not generate an authoritative solution/key. Use the reviewed concept then short video/PDF if supplied, then scoped AI/prerequisite support. AI cannot choose the verdict, award points, alter theta or retrieve reserved answer keys. Feedback is immediate during practice only.

## Qualification, checks and retries

The learner normally reaches tier5 at score90. Eligibility requires score>=80 and the latest5 unique credited post-remediation/failed-check answers all tier5/unassisted with>=4 correct. A lower-tier or assisted answer breaks the qualifying5-answer window; review must be followed by fresh independent evidence. No score-only bypass. The independent check reserves5 fresh questions atomically, all tier>=4 with at least3 tier5, using previously unexposed stimuli/items. No hint/tutor/answer feedback during the10minute check.

At4/5 or5/5 record verified mastery, update eligible-leaf rollups, unlock appropriate dependents and retain the form/result. At0–3/5 or non-completed expiry, do not mark mastery; retain history, cap practice score79 and require remediation plus new qualifying evidence and an unused form. Do not automatically resubmit or start a fresh check on refresh. At least2 disjoint forms are required for a published leaf offering one retry. If content is exhausted, preserve progress and display content unavailable. Never borrow another pool or reuse a learnt check.

Assuming one failed check then a retry, a leaf needs at least10 fresh tier5 practice answers across two qualification epochs AND6 tier5 mastery questions across two forms (plus other practice/diagnostic/form items). A source leaf with only2 C1 questions cannot meet this policy just by adding metadata. Coverage reports expose the gap; more reviewed items are needed.

## Reporting, reassessment and isolation

Branch verified progress is verified mastered eligible leaves divided by published eligible leaves. Show denominator, unknown/locked skills, diagnosed-strength bypasses and teacher placements separately. Never sum children practice points into a branch ability or existing LMS rewards. Report diagnostic estimate, practice score and independent check result as different measures. Use server timing and bounded client active time; time alone never proves competence.

Reassessment becomes due at30days or10 new verified leaf masteries since the last complete diagnostic and starts only at a safe entry/milestone. Retain every previous result and scoring version. Comparisons across incompatible versions are labelled. Teacher access intersects existing assignments with adaptive program permission; override actions require reasons/audit and cannot rewrite an answer or create a fictitious independent pass.

All future mutations are transactional/idempotent and owner+region+program bound; Phase2 defines exact contracts. No source/schema/auth/STEP/NAFS/Arabic/teacher runtime change is made in Phase1. Default-off routes/tables/access controls arrive later. The existing production database remains the intended database, with new Adaptive* tables only upon authorized later provisioning.
