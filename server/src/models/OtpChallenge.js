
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
      enum: ['WORKER_REGISTRATION', 'WORKLOG_L2_ATTESTATION'],
      required: true,
    },

    // Optional binding for L2 Work-Log Attestation challenges.
    challengeToken: {
      type: String,
      default: null,
      trim: true,
      index: true,
    },

    workLogId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'WorkLog',
      default: null,
      index: true,
    },

    workerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Worker',
      default: null,
    },

    attestorType: {
      type: String,
      enum: ['CLIENT', 'RWA', null],
      default: null,
    },

    attestorName: {
      type: String,
      default: null,
      trim: true,
      maxlength: 100,
    },

    attestorOrg: {
      type: String,
      default: null,
      trim: true,
      maxlength: 120,
    },

    maskedMobileNumber: {
      type: String,
      default: null,
      trim: true,
      maxlength: 30,
    },

    mobileHash: {
      type: String,
      default: null,
      select: false,
    },

    deliveryProvider: {
      type: String,
      default: null,
      trim: true,
      maxlength: 40,
    },

    outcome: {
      type: String,
      enum: ['PENDING', 'ATTESTED', 'DISPUTED', null],
      default: null,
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
otpChallengeSchema.index({ challengeToken: 1, purpose: 1 })
otpChallengeSchema.index({ workLogId: 1, purpose: 1, consumedAt: 1 })

const OtpChallenge = mongoose.model(
  'OtpChallenge',
  otpChallengeSchema
)

export default OtpChallenge
