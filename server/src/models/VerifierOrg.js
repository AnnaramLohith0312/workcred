import mongoose from 'mongoose'

const VERIFIER_ORG_TYPES = [
  'RWA',
  'GATED_COMMUNITY',
  'COMMERCIAL_FACILITY',
  'SECURITY_GATE',
]

const VERIFIER_ORG_STATUSES = ['ACTIVE', 'SUSPENDED', 'REVOKED']

const verifierOrgSchema = new mongoose.Schema(
  {
    orgCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      maxlength: 40,
    },

    orgName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 140,
    },

    orgType: {
      type: String,
      enum: VERIFIER_ORG_TYPES,
      required: true,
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

    status: {
      type: String,
      enum: VERIFIER_ORG_STATUSES,
      default: 'ACTIVE',
      required: true,
      index: true,
    },

    statusReason: {
      type: String,
      default: null,
      maxlength: 500,
    },

    statusUpdatedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    strict: true,
  }
)

const VerifierOrg = mongoose.model('VerifierOrg', verifierOrgSchema)

export { VERIFIER_ORG_TYPES, VERIFIER_ORG_STATUSES }
export default VerifierOrg
