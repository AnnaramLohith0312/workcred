
import mongoose from 'mongoose'

const otpChallengeSchema = new mongoose.Schema(
  {
    mobileNumber: {
      type: String,
      required: true,
      trim: true,
    },

    purpose: {
      type: String,
      enum: ['WORKER_REGISTRATION'],
      required: true,
    },

    // Store only the cryptographic hash, never the plain OTP.
    otpHash: {
      type: String,
      required: true,
      select: false,
    },

    expiresAt: {
      type: Date,
      required: true,
    },

    attempts: {
      type: Number,
      default: 0,
      min: 0,
    },

    maxAttempts: {
      type: Number,
      default: 5,
    },

    consumedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
)

// MongoDB automatically removes expired challenges.
// Application code must still explicitly check expiresAt.
otpChallengeSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 }
)

const OtpChallenge = mongoose.model(
  'OtpChallenge',
  otpChallengeSchema
)

export default OtpChallenge
