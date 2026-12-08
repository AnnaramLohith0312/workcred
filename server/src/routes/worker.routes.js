
import express from 'express'

import {
  registerWorker,
  getMyWorkerProfile,
  submitMyWorkerApplication,
} from '../controllers/worker.controller.js'

import {
  requireRegistrationToken,
  requireWorkerAccessToken,
} from '../middleware/auth.middleware.js'

import validateRequest from '../middleware/validateRequest.js'

import {
  workerRegistrationSchema,
} from '../validators/worker.validator.js'

const router = express.Router()

// Create a worker application.
router.post(
  '/register',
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

// Submit the authenticated worker's application for review.
router.post(
  '/me/submit',
  requireWorkerAccessToken,
  submitMyWorkerApplication
)

export default router
