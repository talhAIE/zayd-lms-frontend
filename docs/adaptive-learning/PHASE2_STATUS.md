# Phase 2 contracts, isolated schema and access

Status: implementation prepared; acceptance BLOCKED on execution against disposable SQL Server. Phase 3 has not started. Do not call Phase 2 fully accepted until that test passes.

Both repositories use feat/adaptive-learning. Added matching safe contracts and frontend default-off gate; backend flag registration, pure access policy, strict answer mutation validation, safe question projection, frozen-version publication checks and owner-scoped SQL Server transaction adapter. No Nest module/controller is mounted and no frontend route or discovery call is added.

Prepared 29 Adaptive* tables in an additive SQL migration for the SAME existing production database, a standalone Prisma design fragment, composite ownership/foreign-key constraints, JSON/range checks, active-session/path uniqueness, immutable published-version/content/key triggers, served-item version constraints and a sealed migration receipt. Existing shared Prisma schemas/clients were not modified or regenerated. SQL is the physical authority: the design Prisma fragment does not express filtered indexes/triggers/composite relationships; its DateTime2 annotation has provider default precision while SQL explicitly uses datetime2(3).

Repository work uses parameterized static SQL, serializable short transactions, bounded conflict retries, compare-and-swap revisions, exact request-hash receipts and explicitly typed nullable-date conversion. Authorization runs before client selection for disabled/unprovisioned/wrong-region requests and again before commit. Teacher access intersects current account, adaptive grants, existing active TeacherStudentAssignment and same school; overrides need capability. Media lookup is scoped to owned session, frozen content version, correct pool and an actually served item's assetIds; callers must reauthorize delivery/cache access. Receipts return unknown internal data and must pass phase-specific response projection before exposure.

All version IDs in a session are frozen; future session orchestration must validate their program/kind/published bundle against the server manifest, not trust client-supplied IDs. Source academic review remains pending. Publication checks bind named review metadata to canonical content/policy/taxonomy digests and require source/key/difficulty/prerequisite/coverage attestations; they are internal checks, not a public publisher or authorization to apply a package.

Validation: focused access/storage/projection/flags tests, frontend/backend no-emit types, standalone Prisma validation, SQL seal/namespace preview and paired contract/source-scope audit. Actual counts/results are in PHASE2_VERIFICATION.json. Existing broad failures from Phase0 were not rerun or edited because their code is unchanged.

BLOCKER: local discovery found PostgreSQL but no SQL Server service, LocalDB executable, Docker, sqlcmd or disposable SQL Server URL. PostgreSQL/mocks cannot prove SQL Server DDL, trigger, parameter-binding or concurrency behavior. No production connection was used. The guarded test below refuses non-loopback URLs, requires a database named adaptive_disposable_* and requires that database be empty. It does not load .env or fall back to DATABASE_URL_MSSQL. It applies only the adaptive migration in that disposable database and exercises nullable dates, Unicode JSON, invalid JSON rejection, ownership, concurrent revision writes, receipts and completion dates. It intentionally leaves the disposable fixture database for inspection; no DROP operation is supplied.

```text
# Set ADAPTIVE_TEST_SQLSERVER_URL explicitly to an empty loopback disposable database.
node test/adaptive-learning/phase2-sqlserver.cjs
node scripts/adaptive-learning/schema-preview.cjs
node scripts/adaptive-learning/phase2-check.cjs
```

No application startup, existing mode changes, production DB/schema/content/grant operation, push or deployment occurred. Flags default off. Rollback preparation disables adaptive access while retaining evidence; no table drops or existing program changes.
