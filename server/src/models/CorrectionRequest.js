import mongoose from 'mongoose'
import { DOCUMENT_TYPES } from './WorkerDocument.js'

const CORRECTION_CATEGORIES = [
  'DOCUMENT_REUPLOAD',
  'PROFILE_CORRECTION',
  'GENERAL_CORRECTION',
]

const CORRECTION_STATUSES = [
  'OPEN',
  'ADDRESSED',
  'RESUBMITTED',
  'RESOLVED',
  'CANCELLED',
]

const correctionRequestSchema = new mongoose.Schema(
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

    category: {
      type: String,
      enum: CORRECTION_CATEGORIES,
      default: 'GENERAL_CORRECTION',
      required: true,
    },

    affectedField: {
      type: String,
      default: null,
      trim: true,
      maxlength: 100,
    },

    affectedDocumentType: {
      type: String,
      enum: [...DOCUMENT_TYPES, null],
      default: null,
    },

    documentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'WorkerDocument',
      default: null,
    },

    instructions: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 1000,
    },

    // Internal reviewer notes are never exposed to the worker.
    internalReviewerNote: {
      type: String,
      default: null,
      trim: true,
      maxlength: 1000,
      select: false,
    },

    requestedBy: {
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

    status: {
      type: String,
      enum: CORRECTION_STATUSES,
      default: 'OPEN',
      required: true,
      index: true,
    },

    workerResponseNote: {
      type: String,
      default: null,
      trim: true,
      maxlength: 1000,
    },

    replacementDocumentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'WorkerDocument',
      default: null,
    },

    addressedAt: {
      type: Date,
      default: null,
    },

    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    strict: true,
  }
)

correctionRequestSchema.index({
  workerId: 1,
  status: 1,
  createdAt: -1,
})

correctionRequestSchema.index({
  applicationId: 1,
  createdAt: -1,
})

const CorrectionRequest = mongoose.model(
  'CorrectionRequest',
  correctionRequestSchema
)

export {
  CORRECTION_CATEGORIES,
  CORRECTION_STATUSES,
}

export default CorrectionRequest
