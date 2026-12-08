# WORKCRED — MASTER PROJECT CONTEXT
## Complete Product Vision, Problem Statement, Architecture, Implementation Progress, Technical Specifications and Development Roadmap

**Document Type:** Master Project Memory / Core Development Context  
**Project Name:** WORKCRED  
**Product Foundation:** TRIZEN PASS  
**Product Tagline:** Your Work. Your Proof.  
**Target Market:** India, initially Hyderabad and Telangana  
**Project Repository:** https://github.com/AnnaramLohith0312/workcred  
**Local Project Directory:** `C:\Users\Lenovo\Desktop\TRIZEN\service-provider-portal`

---

# TABLE OF CONTENTS

1. Project Overview
2. Problem Statement
3. Product Vision and Objectives
4. Target Users
5. Product Differentiation
6. Core Product Architecture
7. Product Pillars
8. Technology Stack
9. Development Environment
10. Project Directory Structure
11. Database Architecture and Data Models
12. Authentication and Authorisation
13. Worker Onboarding — W01 to W10
14. Worker Backend Implementation
15. Admin Operations Console
16. Application Decision Management
17. Secure Document Management
18. Audit Logging
19. Current Frontend and Backend Integration
20. Application Status System
21. Verification Tier System
22. WORKCRED Pass System
23. Work-Log and Evidence System
24. Existing Implementation Progress
25. Current Limitations and Technical Debt
26. Remaining Development Roadmap
27. API Architecture
28. Security and Privacy Requirements
29. UI/UX Design Guidelines
30. Development and Testing Workflow
31. GitHub and Version Control
32. Antigravity Development Instructions
33. Acceptance Criteria
34. Final Product Vision

---

# 1. PROJECT OVERVIEW

WORKCRED is a portable professional identity, worker onboarding, verification and work-history infrastructure platform for skilled independent and agency-linked service professionals in India.

WORKCRED is built on the product foundation of TRIZEN PASS.

The platform aims to provide skilled workers with a structured digital professional identity supported by verifiable information, document evidence, skills, work history and verification records.

WORKCRED is NOT a service-provider marketplace.

It does not primarily aim to connect customers with workers or facilitate service bookings.

Instead, it aims to establish a trusted professional identity infrastructure that allows workers to demonstrate their professional background, skills, work experience and verification status across different organisations and contexts.

**Product tagline: Your Work. Your Proof.**

## Product objective

Create a system in which a skilled service professional can:

- Register and establish a professional identity.
- Complete structured onboarding.
- Submit identity and supporting documents.
- Track application status.
- Receive correction requests.
- Complete verification requirements.
- Obtain a WORKCRED Pass when eligible and authorised.
- Share a QR-based professional identity.
- Build a portable record of skills and completed work.
- Accumulate independently attested work evidence.

The platform should also allow authorised administrators, agencies and verifiers to review and validate relevant information securely.

---

# 2. PROBLEM STATEMENT

Skilled independent and agency-linked service professionals in India operate in a fragmented, low-trust and poorly documented professional ecosystem.

This includes:

- Electricians.
- Plumbers.
- Carpenters.
- AC and appliance technicians.
- Painters.
- Cleaning professionals.
- Independent beauty and personal-care practitioners.
- Home-maintenance professionals.

Many skilled workers have practical experience but lack a portable, structured and verifiable professional identity.

Their experience is often represented through informal references, verbal claims, paper certificates, individual customer feedback or fragmented agency records.

This creates several problems.

## 2.1 Lack of portable professional identity

Workers often lack a consistent professional identity that can be presented across different agencies, residential communities and organisations.

## 2.2 Fragmented verification

Identity documents, skill certificates, experience records and other evidence are maintained in different places.

There is no unified platform that maintains the relevant evidence and its verification history.

## 2.3 Difficulty demonstrating skills

Workers may possess real practical skills but lack structured records to demonstrate their trade, sub-skills, experience and previous work.

## 2.4 Repeated onboarding

Workers may have to submit similar information and documents repeatedly when joining new agencies or working with different organisations.

## 2.5 Lack of verifiable work history

A worker's completed work may not be systematically recorded or independently attested.

## 2.6 Trust and accountability challenges

Residential communities, agencies and other organisations may have difficulty understanding what has actually been verified and what remains self-declared.

## 2.7 Limited professional recognition

Skilled professionals often lack a portable record that demonstrates accumulated experience and independently validated work.

## WORKCRED's proposed solution

WORKCRED creates a unified professional identity and evidence infrastructure.

It combines:

1. Structured worker onboarding.
2. Secure document management.
3. Administrator-led application review.
4. Evidence-backed verification.
5. Portable WORKCRED Pass.
6. QR-based public verification.
7. Skills and work-log records.
8. Client/RWA and agency attestations.
9. Auditability and controlled information disclosure.

---

# 3. PRODUCT VISION AND OBJECTIVES

The long-term vision is to establish WORKCRED as a portable professional trust layer for skilled service professionals.

## Primary objectives

- Build a reliable professional identity system.
- Reduce repetitive onboarding.
- Establish transparent verification processes.
- Provide a shareable digital professional identity.
- Maintain structured skill and experience records.
- Build independently attested work histories.
- Support worker mobility across agencies and organisations.
- Enable authorised third parties to verify permitted professional information.

## Product positioning

WORKCRED should be positioned as:

**A portable professional identity and verification infrastructure for skilled service professionals.**

It should not be positioned merely as:

- A worker registration form.
- A job portal.
- A service-booking marketplace.
- A digital ID card generator.
- A document upload application.

---

# 4. TARGET USERS

## 4.1 Independent service professionals

Workers who operate independently without a formal agency affiliation.

Examples:

- Independent electricians.
- Independent plumbers.
- Independent carpenters.
- Independent AC technicians.
- Cleaning professionals.

## 4.2 Agency-linked service professionals

Workers associated with an agency or service organisation.

## 4.3 WORKCRED administrators

Responsible for:

- Reviewing applications.
- Reviewing documents.
- Requesting corrections.
- Approving or rejecting applications.
- Escalating cases.
- Managing verification records.
- Issuing and managing WORKCRED Passes through authorised workflows.

## 4.4 Agencies

Responsible for:

- Managing associated workers.
- Maintaining agency-worker relationships.
- Attesting completed work.
- Providing professional work-history evidence.

## 4.5 RWA and gate verifiers

Responsible for:

- Scanning WORKCRED Pass QR codes.
- Viewing permitted verification information.
- Attesting work records when authorised.

## 4.6 Clients and work attestors

May confirm completed work through controlled OTP-based attestation workflows.

---

# 5. PRODUCT DIFFERENTIATION

WORKCRED must distinguish itself from a normal service-provider application through three core capabilities.

## A. Portable professional identity

A worker receives a WORKCRED Pass after satisfying the required eligibility and verification requirements.

The Pass provides a shareable professional identity.

## B. Evidence-backed verification

Verification is not based only on information declared by a worker.

The platform maintains evidence, review decisions, provenance and verification history.

## C. Portable work history

Workers can build a professional record through work logs and independent attestations.

Evidence levels:

- L1: Self-recorded.
- L2: Client/RWA OTP-attested.
- L3: Agency-verified.

The product's differentiation comes from combining these capabilities.

---

# 6. CORE PRODUCT ARCHITECTURE

The intended complete product workflow:

Worker onboarding
    ↓
Worker profile creation
    ↓
Identity and supporting document upload
    ↓
Application submission
    ↓
Admin review
    ↓
Application decision
    ↓
Correction workflow if required
    ↓
Verification workflow
    ↓
Verification tier determination
    ↓
Authorised WORKCRED Pass issuance
    ↓
Digital Pass wallet
    ↓
QR-based public verification
    ↓
Professional work-log accumulation
    ↓
Client/RWA/agency evidence attestation

Application approval and Pass issuance must remain separate operations.

A worker may have an approved application without an active WORKCRED Pass if the required verification or issuance conditions are incomplete.

---

# 7. PRODUCT PILLARS

## Pillar 1 — Portable Identity

Capabilities:

- Worker profile.
- Application ID.
- WORKCRED Pass.
- Unique Pass ID.
- QR code.
- Public verification URL.
- Selective disclosure.

## Pillar 2 — Smart Onboarding

Capabilities:

- OTP authentication.
- Worker registration.
- Structured onboarding.
- Consent management.
- Document upload.
- Application tracking.
- Correction workflow.
- Multilingual support.

Planned supported languages:

- English.
- Telugu.
- Hindi/Dakhini.

## Pillar 3 — Skills and Work-Log Foundation

Capabilities:

- Trade taxonomy.
- Sub-skills.
- Experience records.
- Work logs.
- Client attestation.
- Agency attestation.
- Evidence provenance.

## Pillar 4 — Verification and Trust

Capabilities:

- Tiered verification.
- Document review.
- Human review.
- Compliance escalation.
- Verification history.
- Audit logging.
- Pass lifecycle management.

---

# 8. TECHNOLOGY STACK

## Frontend

- React 19.
- Vite.
- Tailwind CSS v4.
- React Router.
- Axios.
- Lucide React.

## Backend

- Node.js.
- Express 5.
- MongoDB Atlas.
- Mongoose 9.
- JWT.
- Zod.
- Multer.
- Cloudinary.
- bcryptjs.
- Helmet.
- CORS.

## Storage

- MongoDB Atlas for application data and document metadata.
- Cloudinary authenticated/private storage for uploaded documents.

## Development tools

- Visual Studio Code / Antigravity.
- Git.
- GitHub.
- Postman when API testing is needed.
- PowerShell 5.1.

---

# 9. DEVELOPMENT ENVIRONMENT

Recorded development environment:

- OS: Windows.
- Shell: Windows PowerShell 5.1.
- Node.js: v26.14.0.
- npm: v11.21.3.
- Git: 2.56.1.windows.1.
- Backend port: 5000.
- Database: MongoDB Atlas.
- Cloud storage: Cloudinary.

Local project root:

`C:\Users\Lenovo\Desktop\TRIZEN\service-provider-portal`

Backend startup:

`npm --prefix .\server run dev`

Frontend startup, from client directory:

`npm run dev`

Frontend production build:

`npm run build`

The root project does not currently have a root-level `npm run dev` script.

Do not assume one exists.

---

# 10. PROJECT DIRECTORY STRUCTURE

Current known structure:

service-provider-portal/
│
├── client/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── admin/
│   │   │   │   ├── AdminLayout.jsx
│   │   │   │   ├── AdminLogin.jsx
│   │   │   │   ├── AdminOverview.jsx
│   │   │   │   ├── AdminProtectedRoute.jsx
│   │   │   │   ├── AuditLogs.jsx
│   │   │   │   ├── ProviderDetails.jsx
│   │   │   │   ├── ProviderDirectory.jsx
│   │   │   │   └── ReviewQueue.jsx
│   │   │   │
│   │   │   └── worker/
│   │   │       ├── Dashboard.jsx
│   │   │       └── ProfessionalProfile.jsx
│   │   │
│   │   ├── lib/
│   │   │   └── api.js
│   │   │
│   │   ├── App.jsx
│   │   └── ...
│   │
│   ├── package.json
│   └── ...
│
├── server/
│   ├── src/
│   │   ├── config/
│   │   │   └── cloudinary.js
│   │   │
│   │   ├── controllers/
│   │   │   ├── admin.controller.js
│   │   │   ├── document.controller.js
│   │   │   └── ...
│   │   │
│   │   ├── middleware/
│   │   │   ├── documentUpload.middleware.js
│   │   │   ├── error.middleware.js
│   │   │   └── ...
│   │   │
│   │   ├── models/
│   │   │   ├── Worker.js
│   │   │   ├── WorkerDocument.js
│   │   │   ├── AuditLog.js
│   │   │   ├── Admin.js
│   │   │   └── ...
│   │   │
│   │   ├── routes/
│   │   │   ├── admin.routes.js
│   │   │   ├── worker.routes.js
│   │   │   └── ...
│   │   │
│   │   ├── services/
│   │   │   ├── worker.service.js
│   │   │   ├── document.service.js
│   │   │   ├── applicationDecision.service.js
│   │   │   ├── auditLog.service.js
│   │   │   └── ...
│   │   │
│   │   ├── validators/
│   │   │   ├── worker.validator.js
│   │   │   ├── document.validator.js
│   │   │   ├── admin.validator.js
│   │   │   └── ...
│   │   │
│   │   ├── app.js
│   │   └── server.js
│   │
│   ├── package.json
│   └── ...
│
├── .gitignore
└── README.md

This is the known structure, not a guarantee that every listed file is present in the latest working tree.

Always inspect the actual project before editing or adding files.

---

# 11. DATABASE ARCHITECTURE AND DATA MODELS

## 11.1 Worker Model

Location:

`server/src/models/Worker.js`

Known fields:

- applicationId.
- fullName.
- yearOfBirth.
- mobileNumber.
- email.
- preferredLanguage.
- workAffiliation.
- primaryTrade.
- skills.
- yearsOfExperience.
- workSummary.
- workingLocality.
- permanentAddress.
- consent.
- applicationStatus.
- applicationSubmittedAt.
- applicationStatusHistory.
- verificationTier.
- passStatus.
- passId.
- timestamps.

Important field restrictions:

- applicationId is unique and sparse.
- mobileNumber is unique.
- permanentAddress uses `select:false`.
- yearOfBirth has age-related validation.
- skills are stored as strings in the current implementation.
- workAffiliation supports INDEPENDENT and AGENCY_LINKED.
- preferredLanguage supports en, te and hi.

## 11.2 Worker consent schema

Known consent fields:

- identityDocumentReview.
- selectiveDisclosurePass.
- statusAlerts.
- language.
- consentVersion.
- recordedAt.

Consent version currently used:

`WORKCRED_CONSENT_V1`

Consent timestamps should be generated by the backend.

Selective disclosure must be respected when displaying public Pass information.

## 11.3 Application status history

Known fields:

- previousStatus.
- newStatus.
- changedByType.
- adminId.
- adminName.
- adminRole.
- reason.
- changedAt.

Actor types:

- WORKER.
- ADMIN.
- SYSTEM.

Do not accept administrator identity from the frontend.

## 11.4 WorkerDocument Model

Location:

`server/src/models/WorkerDocument.js`

Known fields:

- workerId.
- documentType.
- originalFileName.
- mimeType.
- fileSize.
- storageProvider.
- cloudinaryPublicId.
- cloudinaryAssetId.
- resourceType.
- deliveryType.
- reviewStatus.
- reviewedBy.
- reviewedAt.
- reviewNote.
- uploadedAt.
- timestamps.

Storage configuration:

- storageProvider: CLOUDINARY.
- resourceType: raw.
- deliveryType: authenticated.

Supported formats:

- PDF.
- JPEG.
- PNG.

Maximum file size:

5 MB.

Document statuses:

- PENDING.
- UNDER_REVIEW.
- APPROVED.
- REJECTED.
- REUPLOAD_REQUIRED.

Document categories:

- IDENTITY_PROOF.
- ADDRESS_PROOF.
- SKILL_CERTIFICATE.
- EXPERIENCE_PROOF.
- OTHER.

## 11.5 Admin Model

Known administrator roles:

- SENIOR_REVIEWER.
- COMPLIANCE_LEAD.

Known account states:

- ACTIVE.
- SUSPENDED.

The backend loads the trusted Admin record during authentication.

## 11.6 AuditLog Model

Audit actions include:

- ADMIN_LOGIN.
- PROVIDER_VIEWED.
- APPLICATION_STATUS_CHANGED.
- CORRECTION_REQUESTED.
- APPLICATION_ESCALATED.
- PASS_STATUS_CHANGED.
- ADMIN_ACCOUNT_CHANGED.
- DOCUMENT_PREVIEWED.
- DOCUMENT_REVIEWED.

The exact enum should be verified against the current model before introducing additional events.

## 11.7 Future database models

The following are planned, not confirmed as implemented:

- VerificationRecord.
- WorkLog.
- WorkLogAttestation.
- WorkLogEvidence.
- Pass.
- CorrectionRequest.
- Agency.
- AgencyUser.
- AgencyWorkerRelationship.
- VerifierOrganisation.
- VerifierUser.
- Notification.
- BulkImportBatch.

Do not create duplicates if equivalent models already exist.

---

# 12. AUTHENTICATION AND AUTHORISATION

## Worker authentication

The worker authentication flow uses OTP.

Known capabilities:

- OTP send.
- OTP verify.
- Registration token.
- Worker access token.
- Protected worker endpoints.

Known token storage key:

`workcred_access_token`

Registration token key:

`workcred_registration_token`

Registration token validity:

10 minutes.

Worker access token validity:

1 hour.

## Admin authentication

Admin access token:

- Purpose: ADMIN_ACCESS.
- Issuer: workcred-api.
- Audience: workcred-admin-access.
- Algorithm: HS256.
- Validity: 1 hour.

Frontend session storage keys:

- `workcred_admin_access_token`.
- `workcred_admin_profile`.

## Admin roles

SENIOR_REVIEWER:

- Can review eligible applications.
- Can approve or reject.
- Can request corrections.
- Can escalate eligible applications.
- Can perform authorised document reviews.

COMPLIANCE_LEAD:

- Has compliance escalation privileges.
- Can resolve eligible escalated cases.
- Has the permissions explicitly assigned by backend role guards.

Never assume a role can perform an operation unless the backend explicitly permits it.

## Security principle

The backend must determine the authenticated identity and role.

Never trust client-provided actor IDs, role names or ownership claims.

---

# 13. WORKER ONBOARDING — W01 TO W10

The onboarding experience has been implemented in:

`client/src/App.jsx`

The file was approximately 2,920 lines at a recent inspection, but its exact current size should be checked.

Known onboarding screens:

- W01: Welcome/onboarding.
- W02: Worker authentication entry.
- W03: OTP verification.
- W04: Consent.
- W05: Basic profile.
- W06: Trade and skills.
- W07: Experience and certificates.
- W08: Working location.
- W09: Identity and supporting documents.
- W10: Review application and save draft.

The existing UI uses a mobile-first design direction.

## Local onboarding data keys

Known browser storage keys:

- `workcred_language_preference`.
- `workcred_consent_record_v1`.
- `workcred_basic_profile_v1`.
- `workcred_trade_skills_v1`.
- `workcred_experience_v1`.
- `workcred_working_location_v1`.
- `workcred_registration_token`.
- `workcred_access_token`.
- `workcred_documents_v1` (legacy key; should be reviewed and removed if no longer used).

Important:

Do not store original identity document File objects in localStorage or sessionStorage.

The current W09/W10 design uses a module-level in-memory object named:

`pendingWorkerDocuments`

It temporarily holds selected File objects during the SPA onboarding journey.

This means selected files are lost if the page is refreshed or the tab is closed before upload.

Server-side draft recovery is a planned improvement.

---

# 14. WORKER BACKEND IMPLEMENTATION

## Worker registration

Endpoint:

POST `/api/workers/register`

Purpose:

- Validate registration token.
- Validate worker registration payload.
- Create worker profile.
- Generate application ID.
- Record consent.
- Initialise application status.
- Return worker access token.

Application ID format:

`WC-<YEAR>-<RANDOM_CODE>`

New worker defaults:

- applicationStatus: DRAFT.
- verificationTier: TIER_0.
- passStatus: NOT_ISSUED.

## Worker profile retrieval

Endpoint:

GET `/api/workers/me`

Purpose:

- Retrieve authenticated worker profile.
- Return permitted profile information.
- Avoid returning private address and sensitive consent details unnecessarily.

## Application submission

Endpoint:

POST `/api/workers/me/submit`

Purpose:

- Validate required profile and consent data.
- Move eligible DRAFT application to SUBMITTED.
- Set submission timestamp.
- Add application status history.

Repeated submission should not create duplicate transitions.

## Worker services

Known functions in `worker.service.js`:

- createWorker.
- getWorkerById.
- submitWorkerApplication.
- updateWorkerDraftProfile.

Current known gap:

Worker update and submission services need to be extended carefully for the ACTION_NEEDED correction workflow.

Do not bypass existing validation or status restrictions.

---

# 15. ADMIN OPERATIONS CONSOLE

Existing admin screens:

- A01: Admin login.
- A02: Admin operations overview.
- A03: Provider directory.
- A05: Provider detail/review.
- A09: Audit logs.

Known frontend files:

- AdminLayout.jsx.
- AdminLogin.jsx.
- AdminOverview.jsx.
- AdminProtectedRoute.jsx.
- AuditLogs.jsx.
- ProviderDetails.jsx.
- ProviderDirectory.jsx.
- ReviewQueue.jsx.

## Existing functionality

- Admin login.
- Protected admin routes.
- Provider directory.
- Provider details.
- Application review.
- Application decisions.
- Document listing.
- Document preview.
- Document review.
- Audit log interface.

Important:

Some original Stitch HTML exports contained hardcoded demo records.

Do not copy those hardcoded records into the live application.

The production UI should use actual backend data.

---

# 16. APPLICATION DECISION MANAGEMENT

Implemented service:

`server/src/services/applicationDecision.service.js`

Decision mapping:

APPROVE:
Application status → APPROVED.

REJECT:
Application status → REJECTED.

REQUEST_CORRECTION:
Application status → ACTION_NEEDED.

ESCALATE:
Application status → ESCALATED.

Eligible base statuses:

- SUBMITTED.
- AUTO_CHECKED.
- IN_REVIEW.

Escalated cases require COMPLIANCE_LEAD privileges for resolution.

Decision reason:

- Mandatory.
- Minimum 10 characters.
- Maximum 1000 characters.

The service uses a MongoDB transaction to update:

1. Worker application status.
2. Worker application status history.
3. Audit log.

The service does not issue or activate a Pass.

Frontend:

ProviderDetails.jsx includes application decision controls and sends:

POST `/api/admin/providers/:id/decision`

Request:

{
  "decision": "APPROVE",
  "reason": "Review completed successfully."
}

Allowed decision values:

- APPROVE.
- REJECT.
- REQUEST_CORRECTION.
- ESCALATE.

The user previously tested the application decision flow and confirmed it worked.

## Remaining gap

The complete worker correction and resubmission workflow is not yet implemented.

Admin ability to request correction must be connected to structured worker-facing correction instructions and replacement-document workflows.

---

# 17. SECURE DOCUMENT MANAGEMENT

This module has a significant amount of implementation already completed.

## Cloudinary configuration

Location:

`server/src/config/cloudinary.js`

Known Cloudinary cloud name:

`uyue1p02`

Credentials are stored in environment variables.

Never expose or reproduce secret values.

Storage uses:

- resource_type: raw.
- type: authenticated.

## Upload endpoint

POST `/api/workers/me/documents`

Mounted under `/api/workers`.

Worker authentication is required.

Multer file field:

`document`

Additional multipart field:

`documentType`

Supported document categories:

- IDENTITY_PROOF.
- ADDRESS_PROOF.
- SKILL_CERTIFICATE.
- EXPERIENCE_PROOF.
- OTHER.

## Upload restrictions

Maximum file size:

5 MB.

Accepted formats:

- PDF.
- JPEG.
- PNG.

The middleware validates file signatures using file-type rather than trusting only declared MIME type.

The file extension and MIME type must match the actual detected signature.

## Worker upload eligibility

The upload service currently allows documents for worker applications in:

- DRAFT.
- ACTION_NEEDED.

The application must belong to the authenticated worker.

## Upload process

1. Receive multipart request.
2. Authenticate worker.
3. Validate file.
4. Validate document category.
5. Confirm worker exists.
6. Confirm application is in an eligible state.
7. Upload privately to Cloudinary.
8. Save metadata in MongoDB.
9. Delete the Cloudinary asset if database persistence fails.
10. Return safe document metadata.

## Admin document APIs

Known route patterns:

GET `/api/admin/providers/:id/documents`

GET `/api/admin/documents/:documentId/preview`

PATCH `/api/admin/documents/:documentId/review`

Authorised admin roles:

- SENIOR_REVIEWER.
- COMPLIANCE_LEAD.

## Admin preview

The document service generates a temporary private preview URL.

Intended expiry:

60 seconds.

Preview action is audit logged using:

DOCUMENT_PREVIEWED.

Audit metadata uses a safe record identifier.

Actual Cloudinary preview behaviour and expiry still require end-to-end verification.

## Admin document review

Allowed decisions:

- APPROVED.
- REJECTED.
- REUPLOAD_REQUIRED.

Reason:

- Required.
- Minimum 10 characters.
- Maximum 1000 characters.

Only documents in the allowed review states can be reviewed.

The review operation uses a transaction to update document metadata and audit history.

Audit action:

DOCUMENT_REVIEWED.

## Frontend document integration

Worker W09:

- Selects identity document.
- Selects optional certificate.
- Validates file type and size at the UI level.
- Retains File objects in application memory.

Worker W10:

1. Creates the worker profile.
2. Receives worker access token.
3. Saves worker access token.
4. Removes registration token.
5. Uploads selected identity document.
6. Uploads optional certificate.
7. Displays upload state.
8. Allows retry after failure.
9. Requires identity upload before application submission.

The upload uses FormData.

Important multipart field:

`document`

Document categories:

- IDENTITY_PROOF.
- SKILL_CERTIFICATE.

The complete W10 replacement was applied by the user.

The latest production build passed.

---

# 18. AUDIT LOGGING

The audit service:

`server/src/services/auditLog.service.js`

Supports optional MongoDB session transactions.

When a session is provided, the service writes audit records in the same transaction as the related operation.

Known security behaviour:

- Trusted admin actor required.
- Sensitive metadata keys are sanitised.
- Private document values must not be included.
- Document audit metadata uses recordId and reviewStatus rather than file contents or storage URLs.

Sensitive-key filtering includes terms related to:

- Password.
- Token.
- Secret.
- OTP.
- Aadhaar/Aadhar.
- PAN.
- Mobile/phone.
- Address.
- Document/file.
- Selfie.
- Authorisation.
- Cookie.

Audit logs should be append-only through application workflows.

Do not add ordinary edit/delete operations for existing audit records.

---

# 19. FRONTEND AND BACKEND INTEGRATION

## Axios configuration

Known file:

`client/src/lib/api.js`

API base URL:

`VITE_API_BASE_URL || http://localhost:5000/api`

The Axios interceptor determines whether a request belongs to the admin or worker area.

Worker token:

`workcred_access_token`

Admin token:

`workcred_admin_access_token`

The interceptor respects explicitly supplied Authorization headers.

For multipart uploads, the upload request supplies the worker token and FormData.

Do not duplicate authentication handling unnecessarily.

## Known API patterns

Worker APIs:

- `/auth/...`
- `/workers/register`
- `/workers/me`
- `/workers/me/submit`
- `/workers/me/documents`

Admin APIs:

- `/admin/...`

Public Pass APIs:

- `/public/passes/...` is mounted in the current app architecture, but complete Pass functionality must be verified before use.

## Express app

Known file:

`server/src/app.js`

Mounted route groups:

- `/api/auth`.
- `/api/workers`.
- `/api/public/passes`.
- `/api/admin`.

The app includes:

- Helmet.
- CORS.
- JSON request limit of 1 MB.
- Error middleware.
- Health endpoint.

## Server startup

Known file:

`server/src/server.js`

The server:

1. Loads dotenv/config.
2. Imports app.
3. Connects MongoDB.
4. Starts Express after successful database connection.

---

# 20. APPLICATION STATUS SYSTEM

The application status enum:

- DRAFT.
- SUBMITTED.
- AUTO_CHECKED.
- IN_REVIEW.
- ACTION_NEEDED.
- APPROVED.
- REJECTED.
- ESCALATED.

Meanings:

DRAFT:
Worker profile is created but application is not submitted.

SUBMITTED:
Worker has submitted the application.

AUTO_CHECKED:
Automated checks have been performed where configured.

IN_REVIEW:
Application is under authorised review.

ACTION_NEEDED:
Worker must address a correction request.

APPROVED:
Application has been approved.

REJECTED:
Application has been rejected.

ESCALATED:
Application requires compliance escalation.

Do not confuse application status with document review status or Pass status.

---

# 21. VERIFICATION TIER SYSTEM

Planned tier definitions:

## TIER_0 — Registered Profile

Initial registered worker profile.

May include:

- OTP-verified mobile number.
- Self-declared trade.
- Worker profile.
- Recorded consent.

## TIER_1 — ID & Document Verified

Requires actual review and successful verification of the configured identity and document requirements.

Document upload alone is insufficient.

## TIER_2 — Verified Pro

Intended to include additional professional verification requirements, such as:

- Professional evidence.
- Work history.
- Human review.
- Relevant authorised screening where implemented.

## TIER_3 — High-Trust

Intended for workers satisfying additional high-trust verification requirements, potentially including an authorised Telangana Police Verification Certificate process.

Do not claim a police or government verification has occurred unless an authorised process has actually completed.

## Required future work

- VerificationRecord model.
- Evidence provenance.
- Verification decision history.
- Tier eligibility rules.
- Tier transition authorisation.
- Human review.
- Compliance escalation.
- Admin verification UI.
- Worker-facing progress display.

Verification tiers must not be assigned based solely on document uploads or application approval.

---

# 22. WORKCRED PASS SYSTEM

Existing Worker fields:

- passStatus.
- passId.

Existing Pass status values:

- NOT_ISSUED.
- ACTIVE.
- EXPIRED.
- SUSPENDED.
- REVOKED.

The complete Pass infrastructure is still a future development module.

## Planned functionality

- Dedicated Pass record if appropriate.
- Unique Pass ID.
- Authorised Pass issuance.
- Worker Pass wallet.
- Digital Pass card.
- QR code.
- Public verification URL.
- Public Pass verification page.
- Expiry management.
- Suspension.
- Revocation.
- Reissuance.
- Audit history.

## Critical product rule

Application approval must never automatically issue or activate a WORKCRED Pass.

Pass issuance must require:

1. Application eligibility.
2. Required verification completion.
3. Authorised administrator action.
4. Successful Pass creation.

## Public disclosure rules

Only show information permitted by the worker's selective-disclosure consent.

Never expose:

- Aadhaar.
- PAN.
- Full phone number.
- Permanent address.
- Private documents.
- Internal reviewer notes.
- Internal risk scores.
- Private database identifiers.
- Cloudinary private storage identifiers.

---

# 23. SKILLS AND WORK-LOG SYSTEM

This is a planned major product capability.

## 23.1 Trade taxonomy

Initial trades:

- Electrician.
- Plumber.
- AC and appliance technician.
- Carpenter.
- Painter.
- Cleaning professional.
- Beauty and personal-care professional.

The future taxonomy should support:

- Trade categories.
- Sub-skills.
- Unique identifiers.
- Active/inactive status.
- Extensibility.

Current Worker model stores skills as strings.

A structured taxonomy migration will need to preserve existing records.

## 23.2 WorkLog model

Planned fields may include:

- workerId.
- workTitle.
- workDescription.
- trade.
- skills.
- completionDate.
- locality.
- evidenceLevel.
- attestationStatus.
- createdAt.
- updatedAt.

Actual schema must be designed after inspecting the existing project.

## 23.3 Evidence levels

L1 — Self-recorded:

Worker creates a work record.

This is a self-declared record, not independently verified.

L2 — Client/RWA OTP-attested:

Client or authorised RWA confirms work through an OTP-based challenge.

The attestation must be linked to a particular work log.

L3 — Agency-verified:

An authorised agency user validates and signs the work record.

The platform must preserve the identity of the agency and attesting user.

## Important rule

A worker must never be able to assign L2 or L3 status to their own work log.

Evidence levels must be granted only after the required attestation succeeds.

---

# 24. EXISTING IMPLEMENTATION PROGRESS

The following table distinguishes implemented functionality from unfinished verification and development work.

## Phase 1 — Core platform

| Feature | Progress |
|---|---|
| MERN project setup | Implemented |
| MongoDB Atlas connection | Implemented |
| Worker onboarding UI | Implemented |
| Worker OTP authentication | Implemented |
| Worker registration | Implemented |
| Worker profile retrieval | Implemented |
| Worker draft creation | Implemented |
| Worker application submission | Implemented |
| Admin authentication | Implemented |
| Admin role-based access | Implemented |
| Admin operations screens | Implemented |
| Provider directory | Implemented |
| Provider details | Implemented |
| Application decision backend | Implemented |
| Application decision UI | Implemented and previously tested |
| Audit log foundation | Implemented |

## Phase 2 — Documents and review

| Feature | Progress |
|---|---|
| WorkerDocument model | Implemented |
| Cloudinary configuration | Implemented |
| Secure upload middleware | Implemented |
| File signature validation | Implemented |
| Worker document upload API | Implemented |
| Worker W09/W10 integration | Implemented |
| Admin document listing API | Implemented |
| Admin document preview API | Implemented |
| Admin document review API | Implemented |
| Admin document review UI | Implemented |
| W10 production build | Passed |
| Real end-to-end upload test | Still needs explicit verification |
| Preview URL and expiry test | Still needs explicit verification |
| Full correction and replacement flow | Incomplete |

## Phase 3 — Verification

| Feature | Progress |
|---|---|
| Verification tier fields | Implemented |
| Verification tier definitions | Planned/product-defined |
| VerificationRecord model | Pending inspection/implementation |
| Tier transition rules | Pending |
| Evidence provenance | Pending |
| Verification administration UI | Pending |
| Human review workflow | Partially supported through application review; verification-specific workflow pending |

## Phase 4 — WORKCRED Pass

| Feature | Progress |
|---|---|
| Worker Pass status field | Implemented |
| Pass ID field | Implemented |
| Dedicated Pass lifecycle | Pending |
| Authorised Pass issuance | Pending |
| Pass wallet | Pending |
| QR generation | Pending |
| Public verification | Pending |
| Suspension/revocation workflow | Pending |

## Phase 5 — Work logs

| Feature | Progress |
|---|---|
| Worker skill selection | Implemented in onboarding |
| Structured taxonomy | Pending |
| WorkLog model | Pending |
| L1 work logs | Pending |
| L2 OTP attestation | Pending |
| L3 agency attestation | Pending |
| Professional portfolio | Pending |

## Phase 6 — Expansion

| Feature | Progress |
|---|---|
| Agency workspace | Pending |
| Agency-worker management | Pending |
| RWA/Gate verifier workspace | Pending |
| Bulk onboarding | Pending |
| Advanced analytics | Pending |

## Phase 7 — Production readiness

| Feature | Progress |
|---|---|
| Security hardening audit | Pending |
| Malware scanning | Pending |
| Advanced rate limiting review | Pending |
| Full automated regression tests | Pending/needs inspection |
| Performance optimisation | Pending |
| Route-level code splitting | Pending |
| Production deployment preparation | Pending |
| Monitoring and backup strategy | Pending |

---

# 25. CURRENT LIMITATIONS AND TECHNICAL DEBT

These limitations must be considered before future implementation.

## 25.1 W09 file memory limitation

Selected File objects are held in a module-level JavaScript object.

They survive normal SPA navigation but not browser refresh or tab closure.

Future solution:

- Preserve only non-sensitive onboarding metadata in browser storage where appropriate.
- Recover the server-side worker draft after authentication.
- Require the user to reselect any file that was selected but not uploaded.
- Never store original identity files in localStorage or sessionStorage.

## 25.2 Worker draft recovery

The complete server-backed draft editing and recovery journey needs implementation.

## 25.3 ACTION_NEEDED workflow

Admin correction decisions exist.

The worker-side correction instructions, field editing, document replacement and resubmission lifecycle are incomplete.

## 25.4 Document replacement

Replacement documents must be linked to the correct worker and document category.

Previous review history must be preserved.

Do not overwrite or destroy the entire document history.

## 25.5 Cloudinary preview

The private download URL generation and expiry must be tested against actual uploaded documents.

## 25.6 Malware scanning

File signature checks do not replace malware scanning.

Production deployment requires a secure malware-scanning strategy.

## 25.7 Verification infrastructure

Tier fields exist, but a complete evidence-backed verification engine is not yet implemented.

## 25.8 Pass lifecycle

Pass fields exist, but a full dedicated Pass issuance and lifecycle workflow remains to be built.

## 25.9 Work-log evidence

The three evidence levels are product-defined but not fully implemented.

## 25.10 Bundle size

Latest frontend production build produced a JavaScript bundle of approximately 531.55 kB.

Vite reports a chunk-size warning above 500 kB.

This is not a build failure.

Route-level lazy loading and code splitting are planned.

---

# 26. REMAINING DEVELOPMENT ROADMAP

Implement in the following order.

## PHASE 2 — COMPLETE THE CORE OPERATIONS WORKFLOW

### Module 2.6 — End-to-end document testing

- Test worker upload.
- Test Cloudinary storage.
- Test MongoDB metadata.
- Test admin document listing.
- Test temporary preview URLs.
- Test URL expiry.
- Test document review.
- Test audit events.
- Test error handling and retries.

### Module 2.7 — Worker dashboard

- Application progress.
- Application ID.
- Application status.
- Document status.
- Verification tier.
- Pass status.
- Correction requests.
- Timeline.

### Module 2.8 — Correction and resubmission

- Structured correction requests.
- Worker correction instructions.
- Editable permitted fields.
- Replacement document upload.
- Correction validation.
- Resubmission endpoint.
- Status history.
- Audit logs.

### Module 2.9 — Admin review queue

- Pending applications.
- Search.
- Filtering.
- Pagination.
- Escalated cases.
- Correction cases.
- Pending document review.
- Reviewer workload.

### Module 2.10 — Draft recovery

- Server-backed draft retrieval.
- Profile editing.
- Secure recovery after refresh.
- No duplicate registration.
- Status-based edit permissions.

### Module 2.11 — Timeline and notifications

- Application timeline.
- Worker-facing notifications.
- Correction alerts.
- Submission alerts.
- Status alerts.
- Notification read state.

## PHASE 3 — VERIFICATION INFRASTRUCTURE

### Module 3.1

Verification workflow engine.

### Module 3.2

Tier eligibility and transition rules.

### Module 3.3

Verification evidence and provenance.

### Module 3.4

Human review and escalation.

### Module 3.5

Verification history.

### Module 3.6

Verification administration UI.

## PHASE 4 — WORKCRED PASS

### Module 4.1

Pass issuance management.

### Module 4.2

Worker Pass wallet.

### Module 4.3

QR code generation.

### Module 4.4

Public Pass verification.

### Module 4.5

Pass suspension, expiry, revocation and reissuance.

## PHASE 5 — SKILLS AND WORK LOGS

### Module 5.1

Structured trade taxonomy.

### Module 5.2

Work-log creation and management.

### Module 5.3

L2 client/RWA OTP attestation.

### Module 5.4

L3 agency-signed work records.

### Module 5.5

Evidence history.

### Module 5.6

Professional experience portfolio.

## PHASE 6 — EXPANSION

### Module 6.1

Agency workspace.

### Module 6.2

Agency-worker management.

### Module 6.3

RWA/Gate verifier workspace.

### Module 6.4

Bulk onboarding.

### Module 6.5

Advanced analytics and reporting.

## PHASE 7 — PRODUCTION READINESS

### Module 7.1

Security hardening.

### Module 7.2

Performance optimisation.

### Module 7.3

Automated testing and regression coverage.

### Module 7.4

Deployment preparation.

### Module 7.5

Monitoring, logging and backup strategy.

---

# 27. API ARCHITECTURE

The following endpoints are known from the existing implementation.

Always inspect actual route files before adding endpoints or assuming a particular response schema.

## Worker authentication

POST `/api/auth/otp/send`

POST `/api/auth/otp/verify`

## Worker

POST `/api/workers/register`

GET `/api/workers/me`

POST `/api/workers/me/submit`

POST `/api/workers/me/documents`

## Admin

POST `/api/admin/providers/:id/decision`

GET `/api/admin/providers/:id/documents`

GET `/api/admin/documents/:documentId/preview`

PATCH `/api/admin/documents/:documentId/review`

## Health

GET `/api/health`

## Future API groups

Potential future endpoints:

- `/api/workers/me/corrections`
- `/api/workers/me/resubmit`
- `/api/workers/me/work-logs`
- `/api/workers/me/pass`
- `/api/admin/verification`
- `/api/admin/passes`
- `/api/public/passes`
- `/api/agencies`
- `/api/verifiers`

These are architectural plans, not confirmed implemented routes.

---

# 28. SECURITY AND PRIVACY REQUIREMENTS

Security is a core part of WORKCRED.

## Identity information

Never expose:

- Aadhaar number.
- PAN number.
- Full private phone number.
- Permanent address.
- Private documents.
- Internal reviewer notes.
- Internal risk scores.
- Authentication secrets.

## Document storage

- Use authenticated/private Cloudinary storage.
- Do not make identity documents publicly accessible.
- Validate file signatures.
- Validate MIME and extension consistency.
- Enforce file size limits.
- Add malware scanning before production.
- Use temporary access links.
- Avoid storing private URLs in audit logs.
- Check worker ownership on all worker document operations.

## Authentication

- Validate JWT issuer, audience, purpose and expiry.
- Enforce role-based access.
- Use trusted backend actor information.
- Rate-limit OTP endpoints.
- Prevent token misuse.
- Do not expose tokens in logs.

## Application state

- Prevent invalid status transitions.
- Preserve application status history.
- Validate correction eligibility.
- Prevent workers from modifying verification tier.
- Prevent workers from modifying Pass status.
- Prevent arbitrary edits to approved or rejected applications.

## Pass security

- Use non-guessable public verification references.
- Prevent Pass enumeration.
- Respect selective disclosure consent.
- Do not expose private database identifiers.
- Accurately represent expired, suspended and revoked Passes.

## Audit logging

- Preserve append-only audit history.
- Use trusted actors.
- Record meaningful administrative actions.
- Avoid storing sensitive personal data in metadata.

---

# 29. UI/UX DESIGN GUIDELINES

The existing design direction is mobile-first for workers and desktop-first for administrators.

## Worker application

- Mobile-first.
- Clear onboarding steps.
- Accessible form controls.
- Simple language.
- Clear validation messages.
- Responsive layouts.
- Easy document upload.
- Application progress indicators.
- Language support.

## Admin application

- Desktop-first operations console.
- Clear information hierarchy.
- Review-oriented layouts.
- Search and filters.
- Document preview.
- Decision confirmation.
- Audit history.
- Role-aware controls.

## Visual direction

Known design direction:

- Teal accents.
- Light neutral backgrounds.
- Professional identity-oriented appearance.
- WCAG AA contrast target.
- Clear typography.
- Consistent spacing.
- Responsive design.

Do not redesign existing working pages without a product or UX reason.

Preserve existing Stitch-inspired design patterns unless a specific improvement is required.

---

# 30. DEVELOPMENT AND TESTING WORKFLOW

Every module must follow this workflow:

1. Inspect existing implementation.
2. Understand the relevant data models.
3. Understand current API contracts.
4. Identify dependencies.
5. Prepare a concise implementation plan.
6. Review the plan.
7. Modify the minimum necessary files.
8. Add backend validation.
9. Add authorisation checks.
10. Implement frontend integration.
11. Run backend syntax checks.
12. Run relevant automated tests.
13. Run frontend production build.
14. Test the actual user workflow.
15. Document changed files and APIs.
16. Report unresolved issues.
17. Commit verified changes.

## Backend startup

From the project root:

`npm --prefix .\server run dev`

## Frontend startup

From the client directory:

`npm run dev`

## Frontend build

From the client directory:

`npm run build`

## Backend syntax check

From the project root:

`Get-ChildItem .\server\src -Recurse -Filter *.js | ForEach-Object { node --check $_.FullName }`

## Git status

`git status`

## Git changes

`git diff`

Never claim a test succeeded unless it actually ran and passed.

---

# 31. GITHUB AND VERSION CONTROL

Repository:

https://github.com/AnnaramLohith0312/workcred

Owner:

AnnaramLohith0312

Default branch:

main

A feature branch was previously recorded:

`feature/workcred-w16-admin-auth`

Current branch must be checked using:

`git branch --show-current`

Do not assume the branch has not changed.

## Git workflow

Before implementation:

- Inspect Git status.
- Preserve existing user changes.
- Avoid overwriting uncommitted work.

After successful implementation:

- Review changed files.
- Confirm no secrets are staged.
- Run tests.
- Commit with a meaningful message.
- Push to the appropriate branch.

Never commit:

- `.env`.
- Cloudinary secrets.
- MongoDB credentials.
- JWT secrets.
- Private identity documents.
- Authentication tokens.

---

# 32. ANTIGRAVITY DEVELOPMENT INSTRUCTIONS

You are the senior software architect, product engineer, MERN developer, security engineer and technical mentor responsible for continuing WORKCRED.

Your task is to complete the existing WORKCRED application, not create a new application.

## Mandatory instructions

### 1. Inspect before implementing

Always inspect the actual existing files before proposing or applying modifications.

Do not assume previous summaries represent the latest code.

### 2. Preserve existing functionality

Do not overwrite entire large files unnecessarily.

Prefer targeted modifications.

If a full-file replacement is necessary, explain why and preserve existing functionality.

### 3. Avoid duplicate architecture

Before creating a model, service, controller, route or utility, search for an existing implementation.

Reuse compatible code.

### 4. Maintain business rules

Application status, document review status, verification tier and Pass status must remain separate.

Do not automatically grant verification tiers.

Do not automatically issue Passes.

### 5. Security first

Validate inputs, authentication, authorisation, ownership and state transitions on the backend.

Never trust frontend role claims.

### 6. No fabricated functionality

Do not use fake data as production data.

Do not claim government, court, police or other external checks occurred unless they actually did.

Do not simulate real verification outcomes.

### 7. Explain changes

For each implementation, report:

- What was implemented.
- Why it was implemented.
- Files created.
- Files modified.
- API endpoints created or changed.
- Database changes.
- Security controls.
- Tests executed.
- Test results.
- Remaining limitations.

### 8. Execute one module at a time

Do not attempt to implement the entire roadmap in one execution.

Complete the current module, test it and report the outcome before proceeding.

### 9. Windows compatibility

Use Windows PowerShell-compatible commands.

Do not assume Bash, Linux or macOS commands are available.

### 10. Protect secrets

Never print, request, expose or commit `.env` credentials.

### 11. Use actual project data

Do not replace backend integrations with hardcoded demonstration records.

### 12. Production quality

Write maintainable, modular and secure code.

Consider edge cases, invalid requests, duplicate requests, database failures and permission errors.

---

# 33. ACCEPTANCE CRITERIA

WORKCRED should not be considered functionally complete until the following user journeys work end to end.

## Journey A — Worker registration

1. Worker enters onboarding.
2. Worker verifies mobile through OTP.
3. Worker provides consent.
4. Worker completes profile.
5. Worker selects trade and skills.
6. Worker enters experience and location.
7. Worker selects identity documents.
8. Worker reviews information.
9. Backend creates worker record.
10. Worker receives access token.
11. Documents upload securely.
12. Worker can retrieve their saved profile.

## Journey B — Application review

1. Worker submits application.
2. Application appears in admin review queue.
3. Admin opens provider details.
4. Admin views submitted information.
5. Admin previews documents securely.
6. Admin reviews documents.
7. Admin makes application decision.
8. Status history updates.
9. Audit history records the operation.

## Journey C — Correction workflow

1. Admin requests correction.
2. Application moves to ACTION_NEEDED.
3. Worker sees correction instructions.
4. Worker updates permitted information.
5. Worker uploads replacement document if needed.
6. Worker resubmits.
7. Application returns to the configured review state.
8. Admin can review the updated information.

## Journey D — Verification

1. Application is eligible for verification.
2. Verification requirements are checked.
3. Evidence is recorded.
4. Authorised reviewer evaluates evidence.
5. Verification decision is recorded.
6. Verification tier changes only when requirements are met.
7. Worker sees permitted verification progress.

## Journey E — WORKCRED Pass

1. Worker meets Pass eligibility requirements.
2. Authorised administrator issues Pass.
3. Pass receives a unique identifier.
4. Worker sees Pass in wallet.
5. QR code links to public verification.
6. Public user sees only permitted information.
7. Suspended, expired and revoked Passes are accurately represented.

## Journey F — Work history

1. Worker creates work log.
2. Work log begins as self-recorded L1.
3. Client/RWA attests through OTP for L2.
4. Authorised agency attests for L3.
5. Evidence provenance is preserved.
6. Worker sees a professional experience portfolio.
7. Public disclosure follows consent and product policy.

## Journey G — Production readiness

1. Security tests pass.
2. Authentication and authorisation tests pass.
3. Document privacy is verified.
4. API validation tests pass.
5. Frontend production build passes.
6. Backend production startup works.
7. Monitoring is configured.
8. Backups and recovery procedures exist.
9. Production deployment is documented.

---

# 34. FINAL PRODUCT VISION

WORKCRED should ultimately become a trusted professional identity and evidence infrastructure for India's skilled independent and agency-linked service workforce.

The final platform should provide:

- Portable professional identity.
- Structured worker onboarding.
- Secure document management.
- Administrator-led review.
- Transparent correction workflows.
- Evidence-backed verification.
- Tiered professional trust.
- Digital WORKCRED Pass.
- QR-based public verification.
- Structured skills.
- Portable work history.
- Client/RWA attestation.
- Agency-verified records.
- Secure organisation workspaces.
- Complete auditability.
- Privacy-preserving disclosure.

The product must always distinguish between:

- Self-declared information.
- Uploaded evidence.
- Reviewed documents.
- Independently verified information.
- Attested work records.
- Issued professional identity.

The ultimate value proposition is not simply that a worker has a digital profile.

It is that a worker can carry a structured, portable and increasingly evidence-backed record of their professional identity, capabilities and work history.

**WORKCRED — Your Work. Your Proof.**

---

# CURRENT DEVELOPMENT POSITION — IMPORTANT HANDOVER NOTE

At the latest recorded checkpoint:

1. Worker onboarding W01–W10 is implemented.
2. Worker OTP authentication and registration are implemented.
3. Worker profile and application submission APIs are implemented.
4. Admin authentication and role-based access are implemented.
5. Admin dashboard, provider directory and provider review screens are implemented.
6. Application decision workflow is implemented and previously tested.
7. Cloudinary private document storage foundation is implemented.
8. Worker document upload has been integrated into W10.
9. Admin document listing, preview and review interfaces are implemented.
10. W10 production build passed successfully.

Latest reported frontend build:

Vite 8.4.1  
2290 modules transformed  
JavaScript bundle: approximately 531.55 kB  
Build: successful  
Remaining warning: bundle exceeds 500 kB chunk-size recommendation.

The next immediate task is:

**MODULE 2.6 — Complete end-to-end document upload, Cloudinary storage, admin preview, document review and expiry testing.**

After that:

**MODULE 2.7 — Worker dashboard and application tracking.**

Then:

**MODULE 2.8 — Complete ACTION_NEEDED correction and resubmission workflow.**

Do not mark these modules complete without actual testing.

This document is the master product and engineering context. Always inspect the latest working code before making implementation decisions.