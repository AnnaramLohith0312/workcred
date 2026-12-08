
import express from 'express'
import rateLimit from 'express-rate-limit'

import {
  registerWorker,
  getMyWorkerProfile,
  updateMyWorkerProfile,
  submitMyWorkerApplication,
  getMyCorrections,
  updateMyCorrectionProfile,
  resubmitMyApplication,
  getMyNotifications,
  readMyNotification,
  readAllMyNotifications,
  getMyVerificationProgress,
  getMyPassWallet,
  getMyWorkLogs,
  createMyWorkLog,
  updateMyWorkLog,
  requestMyWorkLogAttestation,
  getMyAgencyLinks,
  respondMyAgencyLink,
} from '../controllers/worker.controller.js'

import {
  requireRegistrationToken,
  requireWorkerAccessToken,
} from '../middleware/auth.middleware.js'

import validateRequest from '../middleware/validateRequest.js'

import {
  workerRegistrationSchema,
  workerProfileUpdateSchema,
  workerResubmitSchema,
} from '../validators/worker.validator.js'
import {
  uploadMyDocument,
} from '../controllers/document.controller.js'

import uploadDocument from '../middleware/documentUpload.middleware.js'

import {
  documentUploadSchema,
} from '../validators/document.validator.js'

import {
  createWorkLogSchema,
  updateWorkLogSchema,
  requestWorkLogAttestationSchema,
} from '../validators/workLog.validator.js'
import {
  respondAgencyLinkSchema,
} from '../validators/agency.validator.js'

const attestationRequestLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many attestation OTP requests. Please try again later.',
  },
})

const workerWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many worker account requests. Please try again later.',
  },
})


const router = express.Router()

// Create a worker application.
router.post(
  '/register',
  workerWriteLimiter,
  requireRegistrationToken,
  validateRequest(workerRegistrationSchema),
  registerWorker
)

// Retrieve the authenticated worker's own profile.
router.get(
  '/me',
  requireWorkerAccessToken,
  getMyWorkerProfile
)
// Update the authenticated worker's own DRAFT profile.
router.patch(
  '/me',
  workerWriteLimiter,
  requireWorkerAccessToken,
  validateRequest(workerProfileUpdateSchema),
  updateMyWorkerProfile
)

// Submit the authenticated worker's application for review.
router.post(
  '/me/submit',
  workerWriteLimiter,
  requireWorkerAccessToken,
  submitMyWorkerApplication
)

// Upload a private document for the authenticated worker.
router.post(
  '/me/documents',
  workerWriteLimiter,
  requireWorkerAccessToken,
  uploadDocument,
  validateRequest(documentUploadSchema),
  uploadMyDocument
)

// Retrieve the authenticated worker's correction requests.
router.get(
  '/me/corrections',
  requireWorkerAccessToken,
  getMyCorrections
)

// Update permitted profile fields while application is ACTION_NEEDED.
router.patch(
  '/me/corrections/profile',
  requireWorkerAccessToken,
  validateRequest(workerProfileUpdateSchema),
  updateMyCorrectionProfile
)

// Resubmit an ACTION_NEEDED application after completing corrections.
router.post(
  '/me/resubmit',
  requireWorkerAccessToken,
  validateRequest(workerResubmitSchema),
  resubmitMyApplication
)

// Retrieve the authenticated worker's in-app notifications.
router.get(
  '/me/notifications',
  requireWorkerAccessToken,
  getMyNotifications
)

// Mark all notifications as read.
router.patch(
  '/me/notifications/read-all',
  requireWorkerAccessToken,
  readAllMyNotifications
)

// Mark a single notification as read.
router.patch(
  '/me/notifications/:notificationId/read',
  requireWorkerAccessToken,
  readMyNotification
)

// Retrieve the authenticated worker's verification progress.
router.get(
  '/me/verification',
  requireWorkerAccessToken,
  getMyVerificationProgress
)

// Retrieve the authenticated worker's Pass wallet.
router.get(
  '/me/pass',
  requireWorkerAccessToken,
  getMyPassWallet
)

// Work-Log & Portfolio routes
router.get(
  '/me/work-logs',
  requireWorkerAccessToken,
  getMyWorkLogs
)

router.post(
  '/me/work-logs',
  requireWorkerAccessToken,
  validateRequest(createWorkLogSchema),
  createMyWorkLog
)

router.patch(
  '/me/work-logs/:workLogId',
  requireWorkerAccessToken,
  validateRequest(updateWorkLogSchema),
  updateMyWorkLog
)

router.post(
  '/me/work-logs/:workLogId/attestation/request',
  attestationRequestLimiter,
  requireWorkerAccessToken,
  validateRequest(requestWorkLogAttestationSchema),
  requestMyWorkLogAttestation
)

router.get(
  '/me/agency-links',
  requireWorkerAccessToken,
  getMyAgencyLinks
)

router.post(
  '/me/agency-links/:linkId/respond',
  requireWorkerAccessToken,
  validateRequest(respondAgencyLinkSchema),
  respondMyAgencyLink
)

export default router
