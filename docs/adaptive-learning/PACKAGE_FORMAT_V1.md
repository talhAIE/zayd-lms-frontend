# Schema-neutral adaptive authoring package version 1

Package format: UTF-8 JSON, schemaVersion1; IDs are stable opaque strings, not database-generated row IDs. Python structural validator: `scripts/adaptive-learning/validate_package.py`. No Prisma/database/application dependency. Formal wire DTOs belong to Phase2.

| Field | Meaning |
| --- | --- |
| schemaVersion/status | 1; draft, synthetic or reviewed |
| program | STEP code, explicit regions[ROW], versioned policyId |
| academicApproval/reviewRecords | False/empty in source draft and fixtures; future named/hash-bound review evidence needed before publication |
| taxonomy[] | id, parentId or null, title, isLeaf, optional sourceSkillCode and mappingApproved; one root, no cycles, maximum64 safety levels |
| prerequisites[] | leaf skillId, leaf prerequisiteId, hard/soft strength; no self/missing/duplicate/cyclic edges |
| stimuli[] | id, kind, contentSha256, assetSha256[], reviewApproved and source references; original text/image/audio remains private |
| questions[] | id, primarySkillId (null allowed only in draft), difficultyTier1–5 or draft null, initial difficultyB, poolType or draft null, lineageGroup, optional stimulusId |
| question.content | prompt, optional instruction, ordered options with id/label/text; preserve2–4 source choices |
| question.answerKey | Private optionId/basis or null in unkeyed draft; learner projections never contain this field |
| question review flags | reviewApproved, keyReviewApproved and difficultyReviewed; all false in actual source draft |
| question.sourceRef | Original relative path,1-based Word body paragraph and original source skill code; raw extraction remains private for reconciliation |
| resources[] | id, leaf skillId, kind, private rawText/asset reference, stimulusIds and reviewApproved |

Source artifacts: `content/adaptive-learning/step-draft/v1/source-manifest.json`, `summary.json`, `coverage.json`, `checksums.json`; private questions/stimuli/resources/taxonomy/issues/duplicateGroups JSON, authoring package and master-mapping.csv. Only safe counts/coverage/policy are mirrored into frontend docs. No original DOCX/audio copies or private source keys are in frontend, public or app src.

Review CSV includes question ID, source path/paragraph/number, primary skill, source code/level, proposed tier, source-marked answer, choice count, unassigned pool, false review approval, duplicate fingerprint and stimulus ID. It is a private backend authoring artifact, not a learner API response.

Original Word XML is extracted with line breaks and source locators. Each source file has SHA-256 and byte length, including an explicit empty container document and separately identified Windows metadata. The snapshot has778 candidates,767 single source-marked keys,11 missing/ambiguous keys; every draft pool is null. A marked key is not academic approval. No exact normalized prompt/options duplicates were found, but semantic overlap and stimulus equivalence still require review. Source diffs, weak labels and output hashes must be checked before a later import.

The synthetic package contains360 obvious mechanics-only items:90 diagnostic,210 practice,60 mastery across6 leaves. Difficulty is synthetic metadata, not empirical calibration. Listening uses a test double, not real audio; the package is not a client-ready teaching bank. The frontend preview is a safe projection of practice fixtures only, with no private source keys, solution fields or actual STEP content.

From the backend checkout (use Python3 standard library; `-B` avoids cache artifacts):

```text
python -B scripts/adaptive-learning/content_inventory.py --source "C:/Users/talha/Downloads/STEP_Content" --output "<local-output-outside-source>"
python -B scripts/adaptive-learning/validate_package.py --package content/adaptive-learning/step-draft/v1/private/package.json
python -B scripts/adaptive-learning/validate_package.py --package test/adaptive-learning/fixtures/phase1/synthetic-package.json
python -B scripts/adaptive-learning/validate_package.py --package content/adaptive-learning/step-draft/v1/private/package.json --publication-preview
python -B test/adaptive-learning/phase1_test.py
```

The publication preview must exit2 for the real draft and synthetic package; these tools have no apply/publish flag, network API, database or deployment action. Passing a structural preview is never permission to publish. Later publishing must bind review records to exact source/content/policy hashes and independently reauthorize the target/operator. Invalid inputs return a controlled structural error; this is offline authoring tooling, not a public untrusted upload service.
