import mongoose from 'mongoose'

const INVITE_STATUSES = [
  'INVITED_PENDING_OTP_AND_CONSENT',
  'CLAIMED',
  'CANCELLED',
]

const bulkOnboardingInviteSchema = new mongoose.Schema(
  {
    batchId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },

    sourceType: {
      type: String,
      enum: ['ADMIN', 'AGENCY'],
      required: true,
    },

    agencyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Agency',
      default: null,
      index: true,
    },

    fullName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    mobileNumber: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },

    primaryTrade: {
      type: String,
      required: true,
      trim: true,
      maxlength: 64,
    },

    skills: {
      type: [String],
      default: [],
    },

    skillIds: {
      type: [String],
      default: [],
    },

    yearsOfExperience: {
      type: Number,
      required: true,
      min: 0,
      max: 60,
    },

    workingLocality: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },

    preferredLanguage: {
      type: String,
      enum: ['en', 'te', 'hi'],
      default: 'en',
    },

    // Bulk import NEVER bypasses OTP, consent, or document/identity verification.
    requiresOtpVerification: {
      type: Boolean,
      default: true,
      immutable: true,
    },

    requiresExplicitConsent: {
      type: Boolean,
      default: true,
      immutable: true,
    },

    status: {
      type: String,
      enum: INVITE_STATUSES,
      default: 'INVITED_PENDING_OTP_AND_CONSENT',
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
    strict: true,
  }
)

bulkOnboardingInviteSchema.index({ mobileNumber: 1, status: 1 })

const BulkOnboardingInvite = mongoose.model(
  'BulkOnboardingInvite',
  bulkOnboardingInviteSchema
)

export { INVITE_STATUSES }
export default BulkOnboardingInvite
