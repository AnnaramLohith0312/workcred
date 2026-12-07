
import express from 'express'

import {
  registerWorker,
} from '../controllers/worker.controller.js'

import {
  requireRegistrationToken,
} from '../middleware/auth.middleware.js'

import validateRequest from '../middleware/validateRequest.js'

import {
  workerRegistrationSchema,
} from '../validators/worker.validator.js'

const router = express.Router()

// Protected worker registration endpoint.
router.post(
  '/register',
  requireRegistrationToken,
  validateRequest(workerRegistrationSchema),
  registerWorker
)

export default router
