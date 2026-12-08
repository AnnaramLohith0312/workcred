import express from 'express'
import rateLimit from 'express-rate-limit'

import {
  loginAdmin,
  getAdminProfile,
  getAdminOverviewData,
  getAdminProvidersData,
  getAdminReviewQueueData,
  getAdminProviderDetails,
  getAdminAuditLogsData,
} from '../controllers/admin.controller.js'

import validateRequest from '../middleware/validateRequest.js'

import {
  adminLoginSchema,
} from '../validators/admin.validator.js'

import {
  requireAdminAccessToken,
} from '../middleware/admin.middleware.js'

import {
  adminProviderQuerySchema,
  adminReviewQueueQuerySchema,
  auditLogQuerySchema,
} from '../validators/admin.validator.js'

import validateQuery from '../middleware/validateQuery.js'

const router = express.Router()

// Limit Admin login attempts from a single IP address.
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

// Admin Operations Overview
router.get(
  '/overview',
  requireAdminAccessToken,
  getAdminOverviewData
)

// Admin Audit Logs
router.get(
  '/audit-logs',
  requireAdminAccessToken,
  validateQuery(auditLogQuerySchema),
  getAdminAuditLogsData
)


// Admin Provider Directory
router.get(
  '/providers',
  requireAdminAccessToken,
  validateQuery(adminProviderQuerySchema),
  getAdminProvidersData
)


// Admin Review Queue
router.get(
  '/review-queue',
  requireAdminAccessToken,
  validateQuery(adminReviewQueueQuerySchema),
  getAdminReviewQueueData
)


// Admin Provider Details
router.get(
  '/providers/:id',
  requireAdminAccessToken,
  getAdminProviderDetails
)

export default router

