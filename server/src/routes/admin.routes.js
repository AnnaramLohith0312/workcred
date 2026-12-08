
import express from 'express'
import rateLimit from 'express-rate-limit'

// ============================================
// CONTROLLERS
// ============================================

import {
  loginAdmin,
  getAdminProfile,
  getAdminOverviewData,
  getAdminProvidersData,
  getAdminReviewQueueData,
  getAdminProviderDetails,
  getAdminAuditLogsData,
  decideAdminApplication,

  // Document management
  getAdminProviderDocuments,
  getAdminDocumentPreviewData,
  reviewAdminDocument,

  // Verification workflow
  getAdminProviderVerification,
  addAdminVerificationRecord,
  updateAdminVerificationTier,
  escalateAdminVerificationRecord,
  resolveAdminVerificationRecord,
  revalidateAdminVerificationRecord,

  // WORKCRED Pass lifecycle
  getAdminProviderPass,
  issueAdminProviderPass,
  transitionAdminProviderPass,

  // Trade & Skill Taxonomy
  upsertAdminTaxonomy,
  migrateAdminWorkerSkills,

  // Work-Log Review
  getAdminWorkLogsForProvider,
  reviewAdminProviderWorkLog,

  // Agency Verification
  getAdminAgencies,
  verifyAdminAgency,

  // Verifier Organisation Management
  getAdminVerifierOrgs,
  updateAdminVerifierOrgStatus,
} from '../controllers/admin.controller.js'
import { verifyAgencyAdminSchema } from '../validators/agency.validator.js'
import { updateVerifierOrgStatusAdminSchema } from '../validators/verifier.validator.js'
import {
  previewBulkOnboardingSchema,
  confirmBulkOnboardingSchema,
} from '../validators/bulkOnboarding.validator.js'
import {
  downloadCsvTemplateHandler,
  previewAdminBulkOnboardingHandler,
  confirmAdminBulkOnboardingHandler,
  listAdminBulkBatchesHandler,
} from '../controllers/bulkOnboarding.controller.js'

// ============================================
// MIDDLEWARE
// ============================================

import validateRequest from '../middleware/validateRequest.js'
import validateQuery from '../middleware/validateQuery.js'

import {
  requireAdminAccessToken,
  requireAdminRole,
} from '../middleware/admin.middleware.js'

// ============================================
// VALIDATION SCHEMAS
// ============================================

import {
  adminLoginSchema,
  adminProviderQuerySchema,
  adminReviewQueueQuerySchema,
  auditLogQuerySchema,
  adminApplicationDecisionSchema,
  adminDocumentReviewSchema,
  adminVerificationRecordSchema,
  adminVerificationTierSchema,
  adminVerificationEscalateSchema,
  adminVerificationResolveSchema,
  adminVerificationRevalidateSchema,
  adminPassIssueSchema,
  adminPassTransitionSchema,
  adminTaxonomyUpsertSchema,
  adminWorkLogReviewSchema,
} from '../validators/admin.validator.js'


const router = express.Router()

// ============================================
// ADMIN LOGIN RATE LIMITER
// ============================================

const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many Admin login attempts. Please try again later.',
  },
})

// ============================================
// ADMIN AUTHENTICATION
// ============================================

// Admin login
router.post(
  '/login',
  adminLoginLimiter,
  validateRequest(adminLoginSchema),
  loginAdmin
)

// Get authenticated Admin profile
router.get(
  '/me',
  requireAdminAccessToken,
  getAdminProfile
)


// ============================================
// ADMIN DASHBOARD
// ============================================

// Admin Operations Overview
router.get(
  '/overview',
  requireAdminAccessToken,
  getAdminOverviewData
)


// ============================================
// ADMIN AUDIT LOGS
// ============================================

router.get(
  '/audit-logs',
  requireAdminAccessToken,
  validateQuery(auditLogQuerySchema),
  getAdminAuditLogsData
)


// ============================================
// ADMIN PROVIDER DIRECTORY
// ============================================

router.get(
  '/providers',
  requireAdminAccessToken,
  validateQuery(adminProviderQuerySchema),
  getAdminProvidersData
)


// ============================================
// ADMIN REVIEW QUEUE
// ============================================

router.get(
  '/review-queue',
  requireAdminAccessToken,
  requireAdminRole('SENIOR_REVIEWER', 'COMPLIANCE_LEAD'),
  validateQuery(adminReviewQueueQuerySchema),
  getAdminReviewQueueData
)


// ============================================
// ADMIN PROVIDER DETAILS
// ============================================

router.get(
  '/providers/:id',
  requireAdminAccessToken,
  getAdminProviderDetails
)


// ============================================
// APPLICATION DECISION MANAGEMENT
// ============================================

router.post(
  '/providers/:id/decision',
  requireAdminAccessToken,
  requireAdminRole('SENIOR_REVIEWER', 'COMPLIANCE_LEAD'),
  validateRequest(adminApplicationDecisionSchema),
  decideAdminApplication
)


// ============================================
// SECURE DOCUMENT MANAGEMENT
// ============================================

// Get all documents uploaded by a provider
router.get(
  '/providers/:id/documents',
  requireAdminAccessToken,
  requireAdminRole('SENIOR_REVIEWER', 'COMPLIANCE_LEAD'),
  getAdminProviderDocuments
)


// Generate a temporary secure document preview URL
router.get(
  '/documents/:documentId/preview',
  requireAdminAccessToken,
  requireAdminRole('SENIOR_REVIEWER', 'COMPLIANCE_LEAD'),
  getAdminDocumentPreviewData
)


// Review a provider document
router.patch(
  '/documents/:documentId/review',
  requireAdminAccessToken,
  requireAdminRole('SENIOR_REVIEWER', 'COMPLIANCE_LEAD'),
  validateRequest(adminDocumentReviewSchema),
  reviewAdminDocument
)


// ============================================
// VERIFICATION WORKFLOW ENGINE
// ============================================

router.get(
  '/providers/:id/verification',
  requireAdminAccessToken,
  requireAdminRole('SENIOR_REVIEWER', 'COMPLIANCE_LEAD'),
  getAdminProviderVerification
)

router.post(
  '/providers/:id/verification/records',
  requireAdminAccessToken,
  requireAdminRole('SENIOR_REVIEWER', 'COMPLIANCE_LEAD'),
  validateRequest(adminVerificationRecordSchema),
  addAdminVerificationRecord
)

router.post(
  '/providers/:id/verification/tier',
  requireAdminAccessToken,
  requireAdminRole('SENIOR_REVIEWER', 'COMPLIANCE_LEAD'),
  validateRequest(adminVerificationTierSchema),
  updateAdminVerificationTier
)

router.post(
  '/verification/records/:recordId/escalate',
  requireAdminAccessToken,
  requireAdminRole('SENIOR_REVIEWER', 'COMPLIANCE_LEAD'),
  validateRequest(adminVerificationEscalateSchema),
  escalateAdminVerificationRecord
)

router.post(
  '/verification/records/:recordId/resolve',
  requireAdminAccessToken,
  requireAdminRole('COMPLIANCE_LEAD'),
  validateRequest(adminVerificationResolveSchema),
  resolveAdminVerificationRecord
)

router.post(
  '/verification/records/:recordId/revalidate',
  requireAdminAccessToken,
  requireAdminRole('SENIOR_REVIEWER', 'COMPLIANCE_LEAD'),
  validateRequest(adminVerificationRevalidateSchema),
  revalidateAdminVerificationRecord
)


// ============================================
// WORKCRED PASS ISSUANCE & LIFECYCLE
// ============================================

router.get(
  '/providers/:id/pass',
  requireAdminAccessToken,
  requireAdminRole('SENIOR_REVIEWER', 'COMPLIANCE_LEAD'),
  getAdminProviderPass
)

router.post(
  '/providers/:id/pass/issue',
  requireAdminAccessToken,
  requireAdminRole('SENIOR_REVIEWER', 'COMPLIANCE_LEAD'),
  validateRequest(adminPassIssueSchema),
  issueAdminProviderPass
)

router.post(
  '/providers/:id/pass/transition',
  requireAdminAccessToken,
  requireAdminRole('SENIOR_REVIEWER', 'COMPLIANCE_LEAD'),
  validateRequest(adminPassTransitionSchema),
  transitionAdminProviderPass
)


// ============================================
// STRUCTURED TRADE & SKILL TAXONOMY
// ============================================

router.post(
  '/taxonomy',
  requireAdminAccessToken,
  requireAdminRole('COMPLIANCE_LEAD', 'SENIOR_REVIEWER'),
  validateRequest(adminTaxonomyUpsertSchema),
  upsertAdminTaxonomy
)

router.post(
  '/taxonomy/migrate-workers',
  requireAdminAccessToken,
  requireAdminRole('COMPLIANCE_LEAD'),
  migrateAdminWorkerSkills
)

router.get(
  '/providers/:id/work-logs',
  requireAdminAccessToken,
  requireAdminRole('SENIOR_REVIEWER', 'COMPLIANCE_LEAD'),
  getAdminWorkLogsForProvider
)

router.patch(
  '/work-logs/:workLogId/review',
  requireAdminAccessToken,
  requireAdminRole('SENIOR_REVIEWER', 'COMPLIANCE_LEAD'),
  validateRequest(adminWorkLogReviewSchema),
  reviewAdminProviderWorkLog
)

// ============================================
// AGENCY VERIFICATION
// ============================================

router.get(
  '/agencies',
  requireAdminAccessToken,
  requireAdminRole('SENIOR_REVIEWER', 'COMPLIANCE_LEAD'),
  getAdminAgencies
)

router.patch(
  '/agencies/:agencyId/verify',
  requireAdminAccessToken,
  requireAdminRole('COMPLIANCE_LEAD'),
  validateRequest(verifyAgencyAdminSchema),
  verifyAdminAgency
)

// ============================================
// RWA / GATE VERIFIER ORGANISATIONS
// ============================================

router.get(
  '/verifiers',
  requireAdminAccessToken,
  requireAdminRole('SENIOR_REVIEWER', 'COMPLIANCE_LEAD'),
  getAdminVerifierOrgs
)

router.patch(
  '/verifiers/:orgId/status',
  requireAdminAccessToken,
  requireAdminRole('COMPLIANCE_LEAD'),
  validateRequest(updateVerifierOrgStatusAdminSchema),
  updateAdminVerifierOrgStatus
)

// ============================================
// CONTROLLED BULK ONBOARDING
// ============================================

router.get(
  '/bulk-onboarding/template',
  requireAdminAccessToken,
  requireAdminRole('SENIOR_REVIEWER', 'COMPLIANCE_LEAD'),
  downloadCsvTemplateHandler
)

router.get(
  '/bulk-onboarding/batches',
  requireAdminAccessToken,
  requireAdminRole('SENIOR_REVIEWER', 'COMPLIANCE_LEAD'),
  listAdminBulkBatchesHandler
)

router.post(
  '/bulk-onboarding/preview',
  requireAdminAccessToken,
  requireAdminRole('SENIOR_REVIEWER', 'COMPLIANCE_LEAD'),
  validateRequest(previewBulkOnboardingSchema),
  previewAdminBulkOnboardingHandler
)

router.post(
  '/bulk-onboarding/:batchId/confirm',
  requireAdminAccessToken,
  requireAdminRole('SENIOR_REVIEWER', 'COMPLIANCE_LEAD'),
  validateRequest(confirmBulkOnboardingSchema),
  confirmAdminBulkOnboardingHandler
)


// ============================================
// EXPORT ROUTER
// ============================================

export default router
