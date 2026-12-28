# Phase 0 — Baseline and isolated development setup

Status: complete for setup and baseline recording. Phase 1 is not started. Baseline regressions below remain open; this is not an all-green release declaration.

## Dedicated branches and checkouts

| Repository | Branch | Starting commit | Worktree |
| --- | --- | --- | --- |
| Frontend | feat/adaptive-learning | cb11df77c3d698662d747a2e06c3caa73e2ea7e6 | C:/Users/talha/.codex/worktrees/adaptive-learning/zayd-ai-frontend |
| Backend | feat/adaptive-learning | 9e5532bf6f3f49307b154aa251ce487652dd0973 | C:/Users/talha/.codex/worktrees/adaptive-learning/zayd-lms-backend |

Both Git-created worktrees are attached to this chat. Existing frontend/backend checkouts remain on their original branches. No remote fetch/push/merge, application start, account operation, schema apply, production database connection or deployment occurred.

## Baseline selection and preservation

The known paired Arabic branch commits were selected after reviewing shared auth, recording, STEP/NAFS contracts and teacher UI. Backend contains the locally recorded origin/main; frontend is 28 commits behind and 5 ahead of the locally recorded origin/main, so it is intentionally not represented as the latest merged release. No remote state was refreshed and no unrelated merge was attempted. Release-base integration is a later reviewed decision.

Both Arabic source worktrees and both new adaptive worktrees were initially clean. The main frontend checkout was clean. The main backend checkout has unrelated tracked edits in `.env.example`, `package.json`, `package-lock.json` and `src/app.module.ts`, plus untracked content/contact/output files. Those were preserved, not imported, stashed, reset or committed. Fingerprints/status are captured in BASELINE.json. No tracked AGENTS.md or AGENTS.md at the inspected workspace/worktree ancestor paths was found.

Ignored node_modules junctions point to existing installed dependencies. No npm/pnpm install, package update, Prisma generation or environment-file copy was run. Dependencies are shared read-only for checks; use the pinned compatible dependency setup before future upgrades. Node v24.18.0/npm 11.16.0 were used locally, while the existing backend Dockerfile targets Node 20. Outputs/logs are outside both checkouts in the original workspace under `outputs/adaptive-learning/phase0`.

## Current baseline checks

| Check | Actual result |
| --- | --- |
| Frontend app and Vite TypeScript | Both pass |
| Frontend Vite production bundle | Pass after approved retry for the sandbox's temporary-config EPERM; inherited pdfjs eval/large-chunk warnings |
| Backend no-emit TypeScript | Pass |
| Backend production source JS/declaration emit | Pass with preserveSymlinks=true for linked dependencies; this is not a fresh default Nest/Docker build claim |
| Existing Arabic/STEP/STEP-practice/NAFS-practice contract/privacy scripts | All pass |
| Existing auth cross-tab, pending recording owner, socket auth, reading upload and roleplay recovery scripts | All pass |
| Arabic presentation / device adapter | 32 / 33 checks pass; synthetic and offline |
| Existing STEP/NAFS transport/session suite | 58 pass, 2 fail out of 60 |
| Existing backend regression | 792 pass, 73 fail, 26 skipped; 52 suites pass, 3 fail, 1 skipped |
| Offline backend TCP guard | Zero nonlocal attempts |
| Existing Arabic isolation script | Fails its historical Arabic-only baseline allowlist |
| New Phase 0 source/setup verification | Reproduce with the command below; captures the exact result in the local audit log |

The 73 backend failures are in Arabic, STEP and NAFS HTTP fixtures: their test Nest module omits the TokenService now required by JwtAccessStrategy. Their application source is unchanged from the pinned baseline. The initial unprivileged regression had one additional local-media fixture EPERM; an approved rerun removes that environment failure. Raw logs/results retain both runs.

The two frontend failures are existing NAFS practice-session expectations at lines 235 and 260: earnedMarks expected 1 vs returned 0, and canFinish expected false vs returned true. Phase 0 records these; it does not change existing grading/tests to force a green result. Existing Arabic isolation pins c6b4701 and rejects integrated auth/practice edits already present at the selected baseline; it is not an adaptive regression.

Cross-repository normalized contract hashes, exact commands, counts, failed-test titles and raw-log SHA-256 values are in PHASE0_VERIFICATION.json. No grading keys, credentials, signed links or user recordings are included. Inherited failures must be triaged separately before later release acceptance; do not label the current baseline fully green.

## Changes in this phase

Only the shared root implementation plan, this status, BASELINE.json, PHASE0_VERIFICATION.json, ISOLATION_POLICY.json, an additive .gitignore exception and the Phase 0-only verifier are added/changed. No src, public, prisma, package/lockfile, existing test, auth, route, teacher component, media or deployment file changes are permitted. No Adaptive tables/flags/endpoints exist yet.

The plan explicitly uses new Adaptive* tables inside the SAME existing production database; no separate production database/server. Teacher reporting will be an additive section in the CURRENT teacher dashboard/profile, implemented later under the recorded allowlist. Existing STEP scoring and normal progress/rewards remain forbidden write targets.

## Reproduce Phase 0 audit

From either adaptive worktree:

```text
node scripts/adaptive-learning/phase0-check.cjs
```

The paired sibling worktree can alternatively be passed as the first argument. This checks the branch/baseline, protected Git objects, staged/unstaged paths, the exact additive ignore exception, identical frontend/backend plans and status, and disclosure of inherited failing checks. It is a Phase 0-only audit: once later phases add runtime files it must not be misrepresented as the complete feature isolation check. Keep its historic evidence and add phase-appropriate runtime/write checks.

## Commit and next-phase handoff

Phase 0 commits are local only and can be identified without embedding a self-referential commit hash:

```text
git log -1 --format="%H %s" -- docs/adaptive-learning/PHASE0_STATUS.md
git status --short
```

Actual commit IDs and final clean-status/source-tree verification are also recorded in the external `outputs/adaptive-learning/phase0/HANDOFF.json` after committing, and in the chat handoff. Refer to ISOLATION_POLICY.json before any runtime integration. Phase 1 next: freeze scoring/mastery decisions and produce the source/skill/content coverage inventory. No Phase 1 work was performed here.
