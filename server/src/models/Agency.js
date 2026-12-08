import mongoose from 'mongoose'

const AGENCY_VERIFICATION_STATUSES = [
  'PENDING_VERIFICATION',
  'VERIFIED',
  'SUSPENDED',
  'REVOKED',
]

const REGISTRATION_TYPES = ['GSTIN', 'CIN', 'MSME', 'SHOP_ACT', 'OTHER']

const agencySchema = new mongoose.Schema(
  {
    agencyCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      maxlength: 40,
    },

    legalName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 140,
    },

    displayName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 140,
    },

    registrationType: {
      type: String,
      enum: REGISTRATION_TYPES,
      required: true,
    },

    registrationNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 60,
    },

    city: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },

    state: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },

    contactEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },

    contactPhone: {
      type: String,
      required: true,
      trim: true,
      maxlength: 20,
    },

    verificationStatus: {
      type: String,
      enum: AGENCY_VERIFICATION_STATUSES,
      default: 'PENDING_VERIFICATION',
      required: true,
      index: true,
    },

    verifiedBy: {
      adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null },
      name: { type: String, default: null, maxlength: 100 },
      role: { type: String, default: null, maxlength: 40 },
    },

    verifiedAt: {
      type: Date,
      default: null,
    },

    verificationReason: {
      type: String,
      default: null,
      maxlength: 500,
    },
  },
  {
    timestamps: true,
    strict: true,
  }
)

agencySchema.index({ registrationNumber: 1, registrationType: 1 }, { unique: true })

const Agency = mongoose.model('Agency', agencySchema)

export { AGENCY_VERIFICATION_STATUSES, REGISTRATION_TYPES }
export default Agency
