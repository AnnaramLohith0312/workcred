# WORKCRED Security Audit & Hardening Report (Module 7.1)

> **Scope & Disclaimer:** This report documents an internal code, configuration, dependency, and automated regression-test review of the WORKCRED Service Provider Portal (`server/` and `client/`). Passing unit/integration tests or production builds does **not** constitute external security certification, penetration-test sign-off, or production compliance approval. Production deployment requires external secrets management, a live AV engine (e.g., ClamAV webhook), a live SMS/OTP provider, TLS termination, and database-level access controls.

---

## 1. Executive Summary & Audit Findings

### Finding 1 — Missing Malware Screening & Pre-Scan Preview Gating on Document Uploads
- **Severity:** High
- **Affected Component:** `server/src/models/WorkerDocument.js`, `server/src/services/document.service.js`
- **Explanation:** Uploaded worker documents (`IDENTITY_PROOF`, `ADDRESS_PROOF`, `SKILL_CERTIFICATE`, etc.) were validated for MIME/magic-bytes and size, then immediately stored in Cloudinary and made available for administrator preview (`getAdminDocumentPreview`) without malware scanning or quarantine gating.
- **Evidence:** Before remediation, `WorkerDocument` had no `malwareScanStatus` field and `getAdminDocumentPreview` did not verify scan status before generating a signed download URL.
- **Recommended Fix:** Screen uploaded buffers before Cloudinary upload, quarantine un-scanned files in production when no external scanner is configured, and block `getAdminDocumentPreview` unless `malwareScanStatus === 'CLEAN'`.
- **Actual Remediation Status:** **Remediated.** Created `server/src/services/malwareScan.service.js` (EICAR signature detection, PDF `/JavaScript`/`/JS`/`/Launch`/`/OpenAction` active-content blocking, SHA-256 hashing, `WEBHOOK` external AV adapter, and `PENDING_SCAN` quarantine in `NODE_ENV=production` when unconfigured). Added `malwareScanStatus` gating in `getAdminDocumentPreview` (`403` unless `CLEAN`) and `DOCUMENT_MALWARE_BLOCKED` audit logging. Verified in `server/tests/securityAudit.test.mjs`.

### Finding 2 — Missing Rate Limiting on Worker Account Mutation Endpoints
- **Severity:** High
- **Affected Component:** `server/src/routes/worker.routes.js`
- **Explanation:** OTP, admin login, agency auth, verifier auth, and public lookup endpoints had `express-rate-limit` protections, while worker `/register`, `PATCH /me`, `POST /me/submit`, and `POST /me/documents` lacked route-level rate limiting.
- **Evidence:** Inspected `server/src/routes/worker.routes.js` lines 71–108; only `/me/work-logs/:workLogId/attestation/request` had a rate limiter.
- **Recommended Fix:** Apply `express-rate-limit` to worker registration, profile mutation, submission, and document upload routes.
- **Actual Remediation Status:** **Remediated.** Added `workerWriteLimiter` (60 requests / 15 min) to `/register`, `PATCH /me`, `POST /me/submit`, and `POST /me/documents` in `server/src/routes/worker.routes.js`.

### Finding 3 — Worker JWT Middleware Missing `ObjectId` Format Validation
- **Severity:** High
- **Affected Component:** `server/src/middleware/auth.middleware.js` (`requireWorkerAccessToken`)
- **Explanation:** Unlike `requireAdminAccessToken`, `requireAgencyAccessToken`, and `requireVerifierAccessToken`, `requireWorkerAccessToken` checked `typeof decoded.workerId === 'string'` without verifying `mongoose.isValidObjectId(decoded.workerId)`, allowing malformed IDs to reach downstream Mongoose queries (`CastError`).
- **Evidence:** Inspected `server/src/middleware/auth.middleware.js` lines 92–108.
- **Recommended Fix:** Validate `mongoose.isValidObjectId(decoded.workerId)` inside `requireWorkerAccessToken` and fail with `401`.
- **Actual Remediation Status:** **Remediated.** Added `mongoose.isValidObjectId(decoded.workerId)` check in `server/src/middleware/auth.middleware.js` and added regression test in `server/tests/securityAudit.test.mjs`.

### Finding 4 — External SMS/OTP & AV Scanner Not Configured in Local Workspace
- **Severity:** Medium (Operational / Deployment)
- **Affected Component:** `server/src/services/otp.service.js`, `server/src/services/malwareScan.service.js`
- **Explanation:** No live SMS/WhatsApp credentials (`TWILIO_*` / `OTP_WEBHOOK_URL`) or ClamAV webhook (`MALWARE_SCAN_URL`) are provisioned in this development workspace.
- **Evidence:** `otp.service.js` and `malwareScan.service.js` fail closed in `NODE_ENV=production` (`503` for unconfigured OTP provider; `PENDING_SCAN` quarantine for unconfigured AV).
- **Recommended Fix:** Provision `OTP_DELIVERY_PROVIDER` and `MALWARE_SCAN_PROVIDER=WEBHOOK` in production environment configuration before go-live.
- **Actual Remediation Status:** **Fail-Closed Implemented** (verified by tests); live third-party provider integration remains a deployment prerequisite.

### Finding 5 — DevDependency Moderate Vulnerability (`nodemon` / `minimatch`)
- **Severity:** Low
- **Affected Component:** `server/package.json` (`nodemon` -> `minimatch`)
- **Explanation:** `npm audit --json` reported 2 moderate advisories (`GHSA-g3hv-75wg-m249`, `GHSA-c859-jr93-m5j4`) inside dev-only `nodemon` (`minimatch` 7.0.0–11.0.7). Production dependencies on `server` (126 packages) and all dependencies on `client` (191 packages) reported **0 vulnerabilities**.
- **Evidence:** `npm --prefix .\service-provider-portal\server audit --json` and `npm --prefix .\service-provider-portal\client audit --json`.
- **Recommended Fix:** Update `nodemon` in a future dev-tooling maintenance window; ensure `npm ci --omit=dev` in production containers.
- **Actual Remediation Status:** **Documented / Accepted for Dev-Only Tooling** (not shipped in production).

---

## 2. Control-by-Control Audit Matrix (All 26 Areas)

| # | Audit Area | Observed Control & Status |
|---|---|---|
| 1 | Worker authentication | **Pass.** OTP-verified `WORKER_REGISTRATION` -> `WORKER_ACCESS` JWTs; `requireWorkerAccessToken` validates issuer, audience, HS256, purpose, and `ObjectId`. |
| 2 | Admin authentication | **Pass.** `bcryptjs` password verification, `status === 'ACTIVE'` check, `ADMIN_ACCESS` JWT with DB lookup in `admin.middleware.js`. |
| 3 | Agency authentication | **Pass.** `bcryptjs` password verification, `AgencyUser.status === 'ACTIVE'` and `Agency.verificationStatus` (`SUSPENDED`/`REVOKED` blocked `403`) in `agency.middleware.js`. |
| 4 | Verifier authentication | **Pass.** `bcryptjs` password verification, `VerifierUser.status === 'ACTIVE'` and `VerifierOrg.status` (`SUSPENDED`/`REVOKED` blocked `403`) in `verifier.middleware.js`. |
| 5 | JWT validation | **Pass.** Separate `purpose` and `audience` per actor (`workcred-worker-registration`, `workcred-worker-access`, `workcred-admin-access`, `workcred-agency-access`, `workcred-verifier-access`), `HS256` pinned, `issuer: 'workcred-api'`. |
| 6 | OTP security | **Pass.** `randomInt(100000, 1000000)`, HMAC-SHA256 hashed (`otpHash` `select: false`), `timingSafeEqual`, 5-attempt cap, TTL expiry, atomic `consumedAt` replay block, self-attestation block (`403`). |
| 7 | Rate limiting | **Pass (Hardened).** `express-rate-limit` on `/api/auth/*`, `/api/admin/login`, `/api/agency/*` auth, `/api/verifier/*` auth & scan, `/api/public/*`, `/api/workers/register`, `PATCH /me`, `POST /me/submit`, `POST /me/documents`, and attestation requests. |
| 8 | Role-based access | **Pass.** Enforced via `requireAdminRole`, `requireAgencyRole`, and `requireVerifierRole` across all routes. |
| 9 | Worker ownership validation | **Pass.** Worker routes scope queries by `req.auth.workerId` and verify `mobileNumber`; cross-worker edits/reads return `403`/`404`. |
| 10 | Mass assignment | **Pass.** Zod `.strict()` schemas reject unknown/privileged fields (`verificationTier`, `passStatus`, `applicationStatus`, `evidenceLevel`, `consent`). |
| 11 | Zod validation | **Pass.** `validateRequest` / `validateQuery` applied across worker, admin, agency, verifier, work-log, taxonomy, and bulk onboarding endpoints. |
| 12 | MongoDB query safety | **Pass.** Mongoose schemas with `strict: true`, explicit `ObjectId` checks, regex escaping in search queries, and no raw `$where` or user-supplied query operators. |
| 13 | CORS | **Pass.** `cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173', credentials: true })` in `app.js`. |
| 14 | Helmet | **Pass.** `helmet()` enabled globally in `app.js`. |
| 15 | Document upload security | **Pass (Hardened).** `multer` memory limit (5 MB), magic-byte (`file-type`) + extension + MIME match validation, plus `scanUploadedBuffer` malware screening before storage. |
| 16 | Cloudinary authenticated storage | **Pass.** `resource_type: 'raw'`, `type: 'authenticated'`; `cloudinaryPublicId` / `cloudinaryAssetId` never returned in worker/public/agency/verifier responses. |
| 17 | Temporary preview URL expiry | **Pass.** Signed URLs expire in 60 seconds (`PREVIEW_URL_VALIDITY_SECONDS = 60`), gated behind `malwareScanStatus === 'CLEAN'` and `DOCUMENT_PREVIEWED` audit logging. |
| 18 | Sensitive information exposure | **Pass.** `permanentAddress`, `adminReviewNote`, `passwordHash`, `otpHash`, `mobileHash`, `stagedRows` marked `select: false`; public/agency/verifier endpoints strip `mobileNumber`, Aadhaar/PAN, and internal notes. |
| 19 | Session storage | **Pass.** Frontend stores short-lived tokens in `sessionStorage`; no secrets or identity files in `localStorage`. |
| 20 | Application state transitions | **Pass.** State machine enforced in `applicationDecision.service.js` and `correction.service.js`; workers cannot edit `SUBMITTED`/`APPROVED`/`REJECTED` records. |
| 21 | Verification state transitions | **Pass.** Evidence-backed tier matrix (`verification.service.js`) with `COMPLIANCE_LEAD` escalation/resolution gates; no automatic tier upgrades. |
| 22 | Pass issuance | **Pass.** Dedicated `Pass` model with explicit admin issuance (`TIER_1+` required); application approval never auto-issues a Pass. |
| 23 | Public Pass enumeration | **Pass.** Non-guessable `WCP-YYYY-<12-hex>` IDs, rate limiting, and identical `404` for nonexistent Pass IDs and `selectiveDisclosurePass === false`. |
| 24 | Audit log integrity | **Pass.** Transaction-aware `AuditLog` with `SENSITIVE_KEY_PATTERN` metadata sanitization and non-admin actor support. |
| 25 | Error message leakage | **Pass.** `errorMiddleware` suppresses stack traces and returns generic `'Internal server error'` for `statusCode >= 500`. |
| 26 | Dependency vulnerabilities | **Pass (with 2 low-impact dev advisories).** `client`: 0 vulnerabilities; `server` prod: 0 vulnerabilities; `server` dev (`nodemon`/`minimatch`): 2 moderate. |
