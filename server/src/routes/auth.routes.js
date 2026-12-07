
import express from 'express'
import rateLimit from 'express-rate-limit'

import {
  requestOtp,
  confirmOtp,
} from '../controllers/auth.controller.js'

import validateRequest from '../middleware/validateRequest.js'

import {
  sendOtpSchema,
  verifyOtpSchema,
} from '../validators/auth.validator.js'

const router = express.Router()

// Limit OTP requests from a single IP address.
const sendOtpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many OTP requests. Please try again later.',
  },
})

// Limit OTP verification requests from a single IP address.
const verifyOtpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many verification attempts. Please try again later.',
  },
})

// Request OTP
router.post(
  '/send-otp',
  sendOtpLimiter,
  validateRequest(sendOtpSchema),
  requestOtp
)

// Verify OTP
router.post(
  '/verify-otp',
  verifyOtpLimiter,
  validateRequest(verifyOtpSchema),
  confirmOtp
)

export default router
