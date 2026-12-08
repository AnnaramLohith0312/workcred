import mongoose from 'mongoose'

const VERIFICATION_TYPES = [
  'IDENTITY_DOCUMENT_CHECK',
  'ADDRESS_CHECK',
  'SKILL_EXPERIENCE_REVIEW',
  'WORK_HISTORY_ATTESTATION',
  'POLICE_BACKGROUND_CHECK',
]

const VERIFICATION_STATUSES = [
  'PENDING',
  'NEEDS_HUMAN_REVIEW',
  'ESCALATED',
  'VERIFIED',
  'FAILED',
  'EXPIRED',
  'REVOKED',
]

const EVIDENCE_CLASSIFICATION_CODES = [
  'SELF_DECLARED',
  'UPLOADED_EVIDENCE',
  'REVIEWED_EVIDENCE',
  'INDEPENDENTLY_VERIFIED',
]

const PROVENANCE_SOURCES = [
  'DOCUMENT_REVIEW',
  'HUMAN_REVIEW',
  'ATTESTATION',
  'AUTHORISED_EXTERNAL_CHECK',
]

const verificationRecordSchema = new mongoose.Schema(
  {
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

    verificationType: {
      type: String,
      enum: VERIFICATION_TYPES,
      required: true,
    },

    targetTier: {
      type: String,
      enum: ['TIER_1', 'TIER_2', 'TIER_3'],
      required: true,
    },

    status: {
      type: String,
      enum: VERIFICATION_STATUSES,
      required: true,
      index: true,
    },

    evidenceReferences: {
      type: [
        {
          evidenceType: { type: String, required: true, trim: true, maxlength: 80 },
          documentId: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkerDocument', default: null },
          referenceLabel: { type: String, required: true, trim: true, maxlength: 160 },
        },
      ],
      default: [],
    },

    provenance: {
      sourceType: {
        type: String,
        enum: PROVENANCE_SOURCES,
        required: true,
      },
      sourceReference: {
        type: String,
        required: true,
        trim: true,
        maxlength: 200,
      },
      evidenceClassification: {
        type: String,
        enum: EVIDENCE_CLASSIFICATION_CODES,
        default: 'REVIEWED_EVIDENCE',
        required: true,
      },
      recordedAt: {
        type: Date,
        default: Date.now,
        required: true,
      },
    },

    reviewedBy: {
      adminId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Admin',
        required: true,
      },
      name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 100,
      },
      role: {
        type: String,
        enum: ['SENIOR_REVIEWER', 'COMPLIANCE_LEAD'],
        required: true,
      },
    },

    reviewedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },

    decisionReason: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 1000,
    },

    expiresAt: {
      type: Date,
      default: null,
    },

    revalidationRequired: {
      type: Boolean,
      default: false,
    },

    revalidationReason: {
      type: String,
      default: null,
      trim: true,
      maxlength: 500,
    },

    escalationDetails: {
      escalatedBy: {
        adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null },
        name: { type: String, default: null, maxlength: 100 },
        role: { type: String, enum: ['SENIOR_REVIEWER', 'COMPLIANCE_LEAD', null], default: null },
      },
      escalatedAt: { type: Date, default: null },
      escalationReason: { type: String, default: null, maxlength: 1000 },
      resolvedBy: {
        adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null },
        name: { type: String, default: null, maxlength: 100 },
        role: { type: String, enum: ['SENIOR_REVIEWER', 'COMPLIANCE_LEAD', null], default: null },
      },
      resolvedAt: { type: Date, default: null },
      resolutionNote: { type: String, default: null, maxlength: 1000 },
    },

    humanReviewHistory: {
      type: [
        {
          action: { type: String, required: true, maxlength: 80 },
          actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
          actorName: { type: String, required: true, maxlength: 100 },
          actorRole: { type: String, enum: ['SENIOR_REVIEWER', 'COMPLIANCE_LEAD'], required: true },
          outcome: { type: String, required: true, maxlength: 80 },
          note: { type: String, required: true, maxlength: 1000 },
          recordedAt: { type: Date, default: Date.now, required: true },
        },
      ],
      default: [],
    },
  },
  {
    timestamps: true,
    strict: true,
  }
)

verificationRecordSchema.index({ workerId: 1, createdAt: -1 })
verificationRecordSchema.index({ workerId: 1, verificationType: 1, status: 1 })

const VerificationRecord = mongoose.model(
  'VerificationRecord',
  verificationRecordSchema
)

export {
  VERIFICATION_TYPES,
  VERIFICATION_STATUSES,
  PROVENANCE_SOURCES,
  EVIDENCE_CLASSIFICATION_CODES,
}

export default VerificationRecord
