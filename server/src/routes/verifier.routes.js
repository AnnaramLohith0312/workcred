import express from 'express'
import rateLimit from 'express-rate-limit'

import validateRequest from '../middleware/validateRequest.js'
import {
  requireVerifierAccessToken,
  requireVerifierRole,
} from '../middleware/verifier.middleware.js'
import {
  registerVerifierOrgSchema,
  verifierLoginSchema,
  createVerifierUserSchema,
  updateVerifierUserStatusSchema,
  scanPassSchema,
} from '../validators/verifier.validator.js'
import { verifyWorkLogAttestationSchema } from '../validators/workLog.validator.js'
import {
  registerVerifierOrgHandler,
  loginVerifierHandler,
  getVerifierMeHandler,
  listVerifierUsersHandler,
  createVerifierUserHandler,
  updateVerifierUserStatusHandler,
  scanPassHandler,
  getVerifierAttestationHandler,
  submitVerifierAttestationHandler,
  getVerifierAuditLogsHandler,
} from '../controllers/verifier.controller.js'

const router = express.Router()

const verifierAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many verifier authentication requests. Please try again later.',
  },
})

const verifierScanLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many Pass verification requests. Please try again later.',
  },
})

router.post(
  '/register',
  verifierAuthLimiter,
  validateRequest(registerVerifierOrgSchema),
  registerVerifierOrgHandler
)

router.post(
  '/login',
  verifierAuthLimiter,
  validateRequest(verifierLoginSchema),
  loginVerifierHandler
)

router.get('/me', requireVerifierAccessToken, getVerifierMeHandler)

router.get(
  '/users',
  requireVerifierAccessToken,
  requireVerifierRole('VERIFIER_ADMIN'),
  listVerifierUsersHandler
)

router.post(
  '/users',
  requireVerifierAccessToken,
  requireVerifierRole('VERIFIER_ADMIN'),
  validateRequest(createVerifierUserSchema),
  createVerifierUserHandler
)

router.patch(
  '/users/:userId/status',
  requireVerifierAccessToken,
  requireVerifierRole('VERIFIER_ADMIN'),
  validateRequest(updateVerifierUserStatusSchema),
  updateVerifierUserStatusHandler
)

router.post(
  '/passes/scan',
  verifierScanLimiter,
  requireVerifierAccessToken,
  requireVerifierRole('VERIFIER_ADMIN', 'GATE_GUARD', 'RWA_ATTESTOR'),
  validateRequest(scanPassSchema),
  scanPassHandler
)

router.get(
  '/work-attestations/:challengeToken',
  requireVerifierAccessToken,
  requireVerifierRole('VERIFIER_ADMIN', 'RWA_ATTESTOR'),
  getVerifierAttestationHandler
)

router.post(
  '/work-attestations/:challengeToken/verify',
  requireVerifierAccessToken,
  requireVerifierRole('VERIFIER_ADMIN', 'RWA_ATTESTOR'),
  validateRequest(verifyWorkLogAttestationSchema),
  submitVerifierAttestationHandler
)

router.get(
  '/audit-logs',
  requireVerifierAccessToken,
  requireVerifierRole('VERIFIER_ADMIN'),
  getVerifierAuditLogsHandler
)

export default router
