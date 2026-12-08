import mongoose from 'mongoose'

const PASS_STATUSES = [
  'ACTIVE',
  'EXPIRED',
  'SUSPENDED',
  'REVOKED',
]

const passStatusHistorySchema = new mongoose.Schema(
  {
    previousStatus: {
      type: String,
      enum: [...PASS_STATUSES, 'NOT_ISSUED', null],
      default: null,
    },
    newStatus: {
      type: String,
      enum: PASS_STATUSES,
      required: true,
    },
    action: {
      type: String,
      enum: ['ISSUE', 'SUSPEND', 'REVOKE', 'EXPIRE', 'REACTIVATE', 'REISSUE'],
      required: true,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      required: true,
    },
    actorName: {
      type: String,
      required: true,
      maxlength: 100,
    },
    actorRole: {
      type: String,
      enum: ['SENIOR_REVIEWER', 'COMPLIANCE_LEAD'],
      required: true,
    },
    reason: {
      type: String,
      required: true,
      maxlength: 1000,
    },
    changedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
  },
  { _id: true }
)

const passSchema = new mongoose.Schema(
  {
    passId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    workerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Worker',
      required: true,
      index: true,
    },

    applicationId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },

    status: {
      type: String,
      enum: PASS_STATUSES,
      default: 'ACTIVE',
      required: true,
      index: true,
    },

    verificationTierAtIssuance: {
      type: String,
      enum: ['TIER_1', 'TIER_2', 'TIER_3'],
      required: true,
    },

    issuedBy: {
      adminId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Admin',
        required: true,
      },
      name: {
        type: String,
        required: true,
        maxlength: 100,
      },
      role: {
        type: String,
        enum: ['SENIOR_REVIEWER', 'COMPLIANCE_LEAD'],
        required: true,
      },
    },

    issuedAt: {
      type: Date,
      required: true,
    },

    expiresAt: {
      type: Date,
      required: true,
    },

    suspendedAt: {
      type: Date,
      default: null,
    },

    revokedAt: {
      type: Date,
      default: null,
    },

    reissuedFromPassId: {
      type: String,
      default: null,
      trim: true,
    },

    statusHistory: {
      type: [passStatusHistorySchema],
      default: [],
    },
  },
  {
    timestamps: true,
    strict: true,
  }
)

passSchema.index({ workerId: 1, status: 1 })
passSchema.index({ workerId: 1, createdAt: -1 })

const Pass = mongoose.model('Pass', passSchema)

export { PASS_STATUSES }
export default Pass
