import mongoose from 'mongoose'

const LINK_STATUSES = [
  'PENDING_WORKER_CONFIRMATION',
  'ACTIVE',
  'DECLINED',
  'ENDED',
  'REVOKED',
]

const RELATIONSHIP_TYPES = ['EMPLOYED', 'CONTRACTED', 'DISPATCHED']

const agencyWorkerLinkSchema = new mongoose.Schema(
  {
    agencyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Agency',
      required: true,
      index: true,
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
      maxlength: 60,
    },

    relationshipType: {
      type: String,
      enum: RELATIONSHIP_TYPES,
      default: 'CONTRACTED',
      required: true,
    },

    status: {
      type: String,
      enum: LINK_STATUSES,
      default: 'PENDING_WORKER_CONFIRMATION',
      required: true,
      index: true,
    },

    linkedBy: {
      agencyUserId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'AgencyUser',
        required: true,
      },
      name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 100,
      },
    },

    confirmedAt: {
      type: Date,
      default: null,
    },

    endedAt: {
      type: Date,
      default: null,
    },

    endReason: {
      type: String,
      default: null,
      maxlength: 300,
    },
  },
  {
    timestamps: true,
    strict: true,
  }
)

agencyWorkerLinkSchema.index({ agencyId: 1, workerId: 1, status: 1 })

const AgencyWorkerLink = mongoose.model('AgencyWorkerLink', agencyWorkerLinkSchema)

export { LINK_STATUSES, RELATIONSHIP_TYPES }
export default AgencyWorkerLink
