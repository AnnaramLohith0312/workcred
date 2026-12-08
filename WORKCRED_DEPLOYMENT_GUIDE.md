# WORKCRED Production Deployment Guide

> **Note:** This guide provides the recommended production architecture and exact setup steps. **Do not deploy** without provisioning real external secrets, MongoDB Atlas, Cloudinary, an OTP provider, and an AV scanner webhook.

---

## 1. Recommended Production Architecture & Hosting Evaluation

```
[Users / Workers / Admins / Agencies / Verifiers]
                     │ HTTPS (TLS 1.3)
        ┌────────────┴────────────┐
        ▼                         ▼
[Vercel / Cloudflare Pages]   [Render / Railway / Cloud Run]
 React + Vite SPA              Express 5 API (`node src/server.js`)
 (CDN + SPA fallback)          ├── Rate limiting + Helmet + CORS allowlist
                               ├── JWT / OTP / Malware Scan Webhook
                               ├── MongoDB Atlas (TLS + IP Allowlist + Backups)
                               └── Cloudinary (Private `authenticated` raw storage)
```

### Hosting Evaluation
| Component | Evaluated Options | Recommended Option | Rationale (Reliability, Cost, Security, Maintainability) |
|---|---|---|---|
| **React / Vite Frontend** | Vercel, Cloudflare Pages, Netlify, AWS S3+CloudFront | **Vercel** or **Cloudflare Pages** | Zero-ops global CDN, automatic TLS, instant atomic rollbacks, built-in SPA rewrite support (`client/vercel.json`, `client/public/_redirects`), generous free/low-cost tier. |
| **Express Backend** | Render, Railway, Google Cloud Run, AWS ECS/EC2 | **Render (Web Service)** or **Google Cloud Run** | Predictable container/Node runtime, managed TLS, zero-downtime deploys, native `/api/health` probing, `SIGTERM` graceful shutdown support (`server/src/server.js`). |
| **Database** | MongoDB Atlas (M10+ dedicated / M0 dev), self-hosted MongoDB | **MongoDB Atlas (M10+ for prod)** | Automated point-in-time/continuous backups, TLS-in-transit, encryption-at-rest, IP allowlisting / VPC peering, and built-in index advisor. |
| **Document Storage** | Cloudinary (`raw` + `authenticated`), AWS S3 private bucket | **Cloudinary (`authenticated` delivery)** | Already integrated (`server/src/services/document.service.js`); enforces `resource_type: 'raw'`, `type: 'authenticated'`, and 60-second signed preview URLs. |

---

## 2. Frontend Deployment Setup (`client/`)

1. **Build Configuration**
   - Root Directory: `service-provider-portal/client`
   - Install Command: `npm ci`
   - Build Command: `npm run build`
   - Output Directory: `dist`
2. **Environment Variable**
   - Set `VITE_API_BASE_URL=https://api.<your-domain>/api` (see `client/.env.example`).
   - **Never** place private secrets in `VITE_*` variables.
3. **SPA Route Fallback**
   - `client/vercel.json` and `client/public/_redirects` are included so deep links (`/verify/:passId`, `/attest-work/:challengeToken`, `/agency/portal`, `/verifier/portal`, `/admin/overview`) resolve to `index.html`.
4. **Asset & Bundle Verification**
   - `App.jsx` uses `React.lazy()` + `Suspense`; `vite.config.js` splits `vendor-react`, `vendor-icons`, and `vendor-utils` (all chunks < 210 kB).

---

## 3. Backend Deployment Setup (`server/`)

1. **Runtime Configuration**
   - Root Directory: `service-provider-portal/server`
   - Install Command: `npm ci --omit=dev` (avoids shipping dev-only `nodemon`)
   - Start Command: `npm start` (`node src/server.js`)
   - Health Check Path: `/api/health` (verifies Express + `mongoose.connection.readyState === 1`)
2. **Startup Guards & Graceful Shutdown**
   - `server/src/server.js` validates required production environment variables (`MONGODB_URI`, `JWT_SECRET`, `OTP_SECRET`, `CLOUDINARY_*`, `CLIENT_URL`/`CORS_ALLOWED_ORIGINS`) before listening and closes HTTP + MongoDB connections cleanly on `SIGTERM`/`SIGINT`.
3. **Security Middleware**
   - `app.set('trust proxy', 1)` in `NODE_ENV=production` ensures `express-rate-limit` uses real client IPs behind the platform reverse proxy.
   - `helmet()` sets security headers.
   - Strict CORS allowlist reads `CORS_ALLOWED_ORIGINS` (or `CLIENT_URL`) and rejects unlisted origins with `403`.

---

## 4. Database, Backup, Restore & Migration Plan (MongoDB Atlas)

1. **Connection Security**
   - Use least-privilege Atlas database user (`readWrite` on `workcred` DB only).
   - Enable TLS (`mongodb+srv://...`) and restrict Network Access to the backend service's static outbound IPs (or VPC peering).
2. **Backup Strategy**
   - Enable Atlas Continuous Backup / Cloud Backups (hourly/daily snapshots with 7–30 day retention) on `M10+`.
   - Test restore to a staging cluster quarterly.
3. **Restore Procedure**
   - Provision a clean staging/recovery cluster -> restore snapshot from MongoDB Atlas Console -> verify collection counts (`workers`, `workerdocuments`, `passes`, `verificationrecords`, `worklogs`, `auditlogs`, `agencies`, `verifierorgs`) -> swap `MONGODB_URI` only after integrity validation.
4. **Index & Data Migration Plan**
   - Ensure Mongoose indexes are built on startup or via an explicit migration/index-sync step (`await Promise.all(Object.values(mongoose.models).map(m => m.syncIndexes()))`) during maintenance windows.
   - For legacy worker skill records, run `POST /api/admin/taxonomy/migrate-workers` (`COMPLIANCE_LEAD` only) after deployment.
