import express from 'express'
import rateLimit from 'express-rate-limit'

import validateRequest from '../middleware/validateRequest.js'
import {
  requireAgencyAccessToken,
  requireVerifiedAgency,
  requireAgencyRole,
} from '../middleware/agency.middleware.js'
import {
  registerAgencySchema,
  agencyLoginSchema,
  createAgencyUserSchema,
  linkWorkerSchema,
  endAgencyLinkSchema,
  attestWorkLogL3Schema,
  correctWorkLogL3Schema,
  revokeWorkLogL3Schema,
  updateAgencyProfileSchema,
  updateAgencyUserStatusSchema,
} from '../validators/agency.validator.js'
import {
  registerAgencyHandler,
  loginAgencyHandler,
  getAgencyMeHandler,
  addAgencyUserHandler,
  listAgencyWorkersHandler,
  linkWorkerHandler,
  endWorkerLinkHandler,
  getAgencyWorkLogsHandler,
  attestWorkLogL3Handler,
  correctWorkLogL3Handler,
  revokeWorkLogL3Handler,
  updateAgencyProfileHandler,
  listAgencyUsersHandler,
  updateAgencyUserStatusHandler,
  getAgencyAuditLogsHandler,
} from '../controllers/agency.controller.js'
import {
  previewBulkOnboardingSchema,
  confirmBulkOnboardingSchema,
} from '../validators/bulkOnboarding.validator.js'
import {
  downloadCsvTemplateHandler,
  previewAgencyBulkOnboardingHandler,
  confirmAgencyBulkOnboardingHandler,
  listAgencyBulkBatchesHandler,
} from '../controllers/bulkOnboarding.controller.js'

const router = express.Router()

const agencyAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many agency authentication requests. Please try again later.',
  },
})

router.post('/register', agencyAuthLimiter, validateRequest(registerAgencySchema), registerAgencyHandler)
router.post('/login', agencyAuthLimiter, validateRequest(agencyLoginSchema), loginAgencyHandler)
router.get('/me', requireAgencyAccessToken, getAgencyMeHandler)

router.patch(
  '/profile',
  requireAgencyAccessToken,
  requireAgencyRole('AGENCY_ADMIN'),
  validateRequest(updateAgencyProfileSchema),
  updateAgencyProfileHandler
)

router.get(
  '/users',
  requireAgencyAccessToken,
  requireAgencyRole('AGENCY_ADMIN'),
  listAgencyUsersHandler
)

router.post(
  '/users',
  requireAgencyAccessToken,
  requireAgencyRole('AGENCY_ADMIN'),
  validateRequest(createAgencyUserSchema),
  addAgencyUserHandler
)

router.patch(
  '/users/:userId/status',
  requireAgencyAccessToken,
  requireAgencyRole('AGENCY_ADMIN'),
  validateRequest(updateAgencyUserStatusSchema),
  updateAgencyUserStatusHandler
)

router.get(
  '/audit-logs',
  requireAgencyAccessToken,
  requireAgencyRole('AGENCY_ADMIN', 'AGENCY_VIEWER'),
  getAgencyAuditLogsHandler
)

router.get('/workers', requireAgencyAccessToken, listAgencyWorkersHandler)

router.post(
  '/workers/link',
  requireAgencyAccessToken,
  requireVerifiedAgency,
  requireAgencyRole('AGENCY_ADMIN'),
  validateRequest(linkWorkerSchema),
  linkWorkerHandler
)

router.patch(
  '/workers/links/:linkId/end',
  requireAgencyAccessToken,
  requireVerifiedAgency,
  requireAgencyRole('AGENCY_ADMIN'),
  validateRequest(endAgencyLinkSchema),
  endWorkerLinkHandler
)

router.get(
  '/work-logs',
  requireAgencyAccessToken,
  requireVerifiedAgency,
  requireAgencyRole('AGENCY_ADMIN', 'AGENCY_ATTESTOR', 'AGENCY_VIEWER'),
  getAgencyWorkLogsHandler
)

router.post(
  '/work-logs/:workLogId/attest',
  requireAgencyAccessToken,
  requireVerifiedAgency,
  requireAgencyRole('AGENCY_ADMIN', 'AGENCY_ATTESTOR'),
  validateRequest(attestWorkLogL3Schema),
  attestWorkLogL3Handler
)

router.patch(
  '/work-logs/:workLogId/correct',
  requireAgencyAccessToken,
  requireVerifiedAgency,
  requireAgencyRole('AGENCY_ADMIN', 'AGENCY_ATTESTOR'),
  validateRequest(correctWorkLogL3Schema),
  correctWorkLogL3Handler
)

router.post(
  '/work-logs/:workLogId/revoke',
  requireAgencyAccessToken,
  requireVerifiedAgency,
  requireAgencyRole('AGENCY_ADMIN'),
  validateRequest(revokeWorkLogL3Schema),
  revokeWorkLogL3Handler
)

// Controlled Bulk Onboarding
router.get(
  '/bulk-onboarding/template',
  requireAgencyAccessToken,
  downloadCsvTemplateHandler
)

router.get(
  '/bulk-onboarding/batches',
  requireAgencyAccessToken,
  requireVerifiedAgency,
  requireAgencyRole('AGENCY_ADMIN', 'AGENCY_VIEWER'),
  listAgencyBulkBatchesHandler
)

router.post(
  '/bulk-onboarding/preview',
  requireAgencyAccessToken,
  requireVerifiedAgency,
  requireAgencyRole('AGENCY_ADMIN'),
  validateRequest(previewBulkOnboardingSchema),
  previewAgencyBulkOnboardingHandler
)

router.post(
  '/bulk-onboarding/:batchId/confirm',
  requireAgencyAccessToken,
  requireVerifiedAgency,
  requireAgencyRole('AGENCY_ADMIN'),
  validateRequest(confirmBulkOnboardingSchema),
  confirmAgencyBulkOnboardingHandler
)

export default router
