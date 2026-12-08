# WORKCRED Environment Variables Reference

> **Security Rule:** Never commit `.env` files to Git (`.gitignore` excludes `.env` and `.env.*`). Use `server/.env.example` and `client/.env.example` as templates only.

---

## 1. Backend Variables (`server/`)

| Variable | Required in Prod | Description & Format |
|---|---|---|
| `NODE_ENV` | Yes | Set to `production`. Enables `trust proxy`, strict env validation, fail-closed OTP delivery, and AV quarantine. |
| `PORT` | Optional | HTTP port (default `5000`; usually injected by hosting platform). |
| `MONGODB_URI` | Yes | MongoDB Atlas SRV URI (`mongodb+srv://...`). Never commit or log. |
| `CLIENT_URL` | Yes* | Primary frontend origin (e.g. `https://app.workcred.in`). |
| `CORS_ALLOWED_ORIGINS` | Yes* | Comma-separated CORS allowlist (overrides/extends `CLIENT_URL`). |
| `JWT_SECRET` | Yes | 64+ random hex/base64 characters used to sign Worker, Admin, Agency, and Verifier JWTs. |
| `OTP_SECRET` | Yes | Distinct 64+ random characters used for HMAC-SHA256 hashing of OTPs and masked mobile hashes. |
| `CLOUDINARY_CLOUD_NAME` | Yes | Cloudinary cloud name for authenticated private document storage. |
| `CLOUDINARY_API_KEY` | Yes | Cloudinary API key. |
| `CLOUDINARY_API_SECRET` | Yes | Cloudinary API secret (keep server-side only). |
| `OTP_DELIVERY_PROVIDER` | Yes (for live OTP) | `TWILIO` or `WEBHOOK`. In `production`, unconfigured provider returns `503`. |
| `OTP_WEBHOOK_URL` | If `WEBHOOK` | HTTPS endpoint for OTP dispatch. |
| `OTP_WEBHOOK_SECRET` | Recommended | Bearer token sent to `OTP_WEBHOOK_URL`. |
| `TWILIO_ACCOUNT_SID` | If `TWILIO` | Twilio Account SID. |
| `TWILIO_AUTH_TOKEN` | If `TWILIO` | Twilio Auth Token. |
| `TWILIO_FROM_NUMBER` | If `TWILIO` | Verified Twilio sender phone number. |
| `MALWARE_SCAN_PROVIDER` | Recommended | `WEBHOOK` (ClamAV/AV gateway). If unset in `production`, uploads are quarantined as `PENDING_SCAN`. |
| `MALWARE_SCAN_URL` | If `WEBHOOK` | HTTPS endpoint for buffer malware scanning. |
| `MALWARE_SCAN_SECRET` | Recommended | Bearer token sent to `MALWARE_SCAN_URL`. |

\* At least one of `CLIENT_URL` or `CORS_ALLOWED_ORIGINS` is required in `NODE_ENV=production`.

---

## 2. Frontend Variables (`client/`)

| Variable | Required in Prod | Description & Format |
|---|---|---|
| `VITE_API_BASE_URL` | Yes | Public HTTPS backend API base URL (e.g. `https://api.workcred.in/api`). |

> **Warning:** Vite embeds all `VITE_*` variables into the public browser bundle. **Never** place `JWT_SECRET`, `OTP_SECRET`, `MONGODB_URI`, `CLOUDINARY_API_SECRET`, or any private API key in `client/.env*`.
