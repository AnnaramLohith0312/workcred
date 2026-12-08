# WORKCRED Production Readiness Checklist

Use this checklist before approving and executing a production deployment.

## 1. Secrets & Repository Hygiene
- [ ] Confirm `.env` and `.env.*` (except `.env.example`) are untracked in Git (`git status`).
- [ ] Generate fresh, distinct 64+ character `JWT_SECRET` and `OTP_SECRET` values in the backend host's secret manager.
- [ ] Verify `client/` environment defines only `VITE_API_BASE_URL` and contains zero backend secrets.

## 2. Database & Storage
- [ ] Provision MongoDB Atlas `M10+` cluster with TLS enabled, IP allowlist / VPC peering, and automated backups enabled.
- [ ] Verify database user has least-privilege (`readWrite` on `workcred` database only).
- [ ] Configure Cloudinary private `authenticated` storage credentials (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`).
- [ ] Verify Cloudinary presets/access controls keep `workcred/documents` private (`authenticated` delivery only).

## 3. External Providers & Security Controls
- [ ] Configure live `OTP_DELIVERY_PROVIDER` (`TWILIO` or `WEBHOOK`) and verify OTP delivery end-to-end.
- [ ] Configure live `MALWARE_SCAN_PROVIDER=WEBHOOK` (e.g. ClamAV REST service) and verify `CLEAN` vs `INFECTED` responses.
- [ ] Set `NODE_ENV=production`, `CLIENT_URL`, and `CORS_ALLOWED_ORIGINS` to exact HTTPS production origins.
- [ ] Verify `/api/health` returns `200` with `database: "connected"`.
- [ ] Confirm `npm ci --omit=dev` is used on backend so devDependencies (`nodemon`) are excluded.

## 4. Post-Deploy Smoke Checks
- [ ] Verify SPA deep-link routing (`/verify/WCP-...`, `/agency/login`, `/verifier/login`, `/admin/login`) returns `200` (`index.html`).
- [ ] Verify CORS rejects an unauthorised origin (`403`).
- [ ] Seed initial `COMPLIANCE_LEAD` admin account securely (never hardcode default passwords).
- [ ] Run `POST /api/admin/taxonomy/migrate-workers` (`COMPLIANCE_LEAD`) if migrating legacy worker skill records.
