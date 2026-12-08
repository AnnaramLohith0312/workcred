
import express from 'express'
import rateLimit from 'express-rate-limit'

import {
  verifyPublicPass,
} from '../controllers/publicPass.controller.js'

const router = express.Router()

// Limit repeated public verification requests.
// This endpoint does not require worker authentication.
const publicPassLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many verification requests. Please try again later.',
  },
})

// Verify a WORKCRED Pass using its unique Pass ID.
router.get(
  '/:passId',
  publicPassLimiter,
  verifyPublicPass
)

export default router
