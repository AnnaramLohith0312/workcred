
import mongoose from 'mongoose'

// ============================================
// DOCUMENT ENUMS
// ============================================

const DOCUMENT_TYPES = [
  'IDENTITY_PROOF',
  'ADDRESS_PROOF',
  'SKILL_CERTIFICATE',
  'EXPERIENCE_PROOF',
  'OTHER',
]

const DOCUMENT_REVIEW_STATUSES = [
  'PENDING',
  'UNDER_REVIEW',
  'APPROVED',
  'REJECTED',
  'REUPLOAD_REQUIRED',
]

const MALWARE_SCAN_STATUSES = [
  'PENDING_SCAN',
  'CLEAN',
  'INFECTED',
  'SCAN_ERROR',
]

// ============================================
// WORKER DOCUMENT SCHEMA
// ============================================

const workerDocumentSchema = new mongoose.Schema(
  {
    // ========================================
    // DOCUMENT OWNER
    // ========================================

    workerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Worker',
      required: true,
      index: true,
    },

    // ========================================
    // DOCUMENT INFORMATION
    // ========================================

    documentType: {
      type: String,
      enum: DOCUMENT_TYPES,
      required: true,
    },

    originalFileName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
    },

    mimeType: {
      type: String,
      enum: [
        'application/pdf',
        'image/jpeg',
        'image/png',
      ],
      required: true,
    },

    fileSize: {
      type: Number,
      required: true,
      min: 1,
      max: 5 * 1024 * 1024,
    },

    // ========================================
    // PRIVATE CLOUDINARY STORAGE INFORMATION
    // ========================================

    storageProvider: {
      type: String,
      enum: ['CLOUDINARY'],
      default: 'CLOUDINARY',
      required: true,
    },

    cloudinaryPublicId: {
      type: String,
      required: true,
      trim: true,
      unique: true,
    },

    cloudinaryAssetId: {
      type: String,
      required: true,
      trim: true,
      unique: true,
    },

    resourceType: {
      type: String,
      enum: ['raw'],
      default: 'raw',
      required: true,
    },

    deliveryType: {
      type: String,
      enum: ['authenticated'],
      default: 'authenticated',
      required: true,
    },

    // ========================================
    // MALWARE SCANNING & QUARANTINE STATE
    // ========================================

    malwareScanStatus: {
      type: String,
      enum: MALWARE_SCAN_STATUSES,
      default: 'PENDING_SCAN',
      required: true,
      index: true,
    },

    malwareScanEngine: {
      type: String,
      default: null,
      maxlength: 60,
    },

    malwareScannedAt: {
      type: Date,
      default: null,
    },

    malwareScanDetails: {
      type: String,
      default: null,
      maxlength: 255,
    },

    fileSha256: {
      type: String,
      default: null,
      maxlength: 64,
    },

    // ========================================
    // DOCUMENT REVIEW LIFECYCLE
    // ========================================

    reviewStatus: {
      type: String,
      enum: DOCUMENT_REVIEW_STATUSES,
      default: 'PENDING',
      required: true,
      index: true,
    },

    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },

    reviewedAt: {
      type: Date,
      default: null,
    },

    reviewNote: {
      type: String,
      default: null,
      trim: true,
      maxlength: 1000,
    },

    // ========================================
    // DOCUMENT LIFECYCLE
    // ========================================

    uploadedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
  },
  {
    timestamps: true,
    strict: true,
  }
)

// ============================================
// DATABASE INDEXES
// ============================================

// Retrieve a worker's documents chronologically.
workerDocumentSchema.index({
  workerId: 1,
  createdAt: -1,
})

// Retrieve documents by worker and review status.
workerDocumentSchema.index({
  workerId: 1,
  reviewStatus: 1,
})

// Admin review queue.
workerDocumentSchema.index({
  reviewStatus: 1,
  createdAt: -1,
})

// ============================================
// WORKER DOCUMENT MODEL
// ============================================

const WorkerDocument = mongoose.model(
  'WorkerDocument',
  workerDocumentSchema
)

export {
  DOCUMENT_TYPES,
  DOCUMENT_REVIEW_STATUSES,
}

export default WorkerDocument
