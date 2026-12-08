import express from 'express'
import rateLimit from 'express-rate-limit'

import validateRequest from '../middleware/validateRequest.js'
import { verifyWorkLogAttestationSchema } from '../validators/workLog.validator.js'
import {
  getPublicAttestationChallenge,
  verifyWorkLogAttestation,
} from '../services/workLogAttestation.service.js'

const router = express.Router()

const attestationLookupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many attestation lookup requests. Please try again later.',
  },
})

const attestationVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many attestation verification attempts. Please try again later.',
  },
})

router.get(
  '/:challengeToken',
  attestationLookupLimiter,
  async (req, res, next) => {
    try {
      const challenge = await getPublicAttestationChallenge(req.params.challengeToken)
      return res.status(200).json({
        success: true,
        message: 'Attestation challenge retrieved successfully',
        data: { challenge },
      })
    } catch (error) {
      next(error)
    }
  }
)

router.post(
  '/:challengeToken/verify',
  attestationVerifyLimiter,
  validateRequest(verifyWorkLogAttestationSchema),
  async (req, res, next) => {
    try {
      const result = await verifyWorkLogAttestation({
        challengeToken: req.params.challengeToken,
        otp: req.validatedBody.otp,
        outcome: req.validatedBody.outcome,
        remarks: req.validatedBody.remarks,
        req,
      })
      return res.status(200).json({
        success: true,
        message:
          result.outcome === 'ATTESTED'
            ? 'Work log attested and upgraded to L2'
            : 'Work log dispute recorded',
        data: { attestation: result },
      })
    } catch (error) {
      next(error)
    }
  }
)

export default router
