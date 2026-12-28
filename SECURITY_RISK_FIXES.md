# Local session and recording hardening

11 December 2026, `feat/arabic_R`, starting at `6e78bb3`. Local only; no push/deploy.

R-003: pending reading/roleplay audio is separated by account and region. Token
identity must match the user record. Late reads are ignored after account changes,
which also reset the shared session hook. Invalid or older-than-seven-day drafts
are not restored. Legacy ownerless drafts remain stored but are not assigned to
an account without proof of ownership.

R-002: HTTP, sockets and Redux share refresh rotation; Web Locks coordinate tabs
where available. Late refreshes must not overwrite a replacement account.
Existing bearer-token browser storage remains for compatibility; token theft is
not claimed impossible. XSS protection and a future HttpOnly-cookie migration
remain separate work.

Checks: TypeScript/Vite builds and these offline scripts:
`dev/pending-reading-owner-check.cjs`, `dev/auth-cross-tab-refresh-check.cjs`,
`dev/socket-auth-recovery-check.cjs`, `dev/reading-audio-upload-check.cjs`,
`dev/roleplay-upload-recovery-check.cjs`.

The backend companion `SECURITY_RISK_FIXES.md` describes media, scanner,
permissions and concurrency changes, remaining limits and required staging
validation. No production behaviour or cloud permissions are certified by local tests.
