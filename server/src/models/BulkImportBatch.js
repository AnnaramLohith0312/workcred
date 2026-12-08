import mongoose from 'mongoose'

const BATCH_STATUSES = ['PREVIEWED', 'CONFIRMED', 'EXPIRED', 'CANCELLED']

const rowResultSchema = new mongoose.Schema(
  {
    rowNumber: { type: Number, required: true },
    fullName: { type: String, default: null, maxlength: 120 },
    maskedMobile: { type: String, default: null, maxlength: 30 },
    primaryTrade: { type: String, default: null, maxlength: 64 },
    status: {
      type: String,
      enum: ['ACCEPTED', 'REJECTED', 'DUPLICATE_IN_FILE', 'EXISTING_WORKER'],
      required: true,
    },
    errors: { type: [String], default: [] },
  },
  { _id: false }
)

const stagedRowSchema = new mongoose.Schema(
  {
    rowNumber: { type: Number, required: true },
    fullName: { type: String, required: true, maxlength: 100 },
    mobileNumber: { type: String, required: true, maxlength: 20 },
    primaryTrade: { type: String, required: true, maxlength: 64 },
    skills: { type: [String], default: [] },
    skillIds: { type: [String], default: [] },
    yearsOfExperience: { type: Number, required: true },
    workingLocality: { type: String, required: true, maxlength: 160 },
    preferredLanguage: { type: String, enum: ['en', 'te', 'hi'], default: 'en' },
  },
  { _id: false }
)

const bulkImportBatchSchema = new mongoose.Schema(
  {
    batchId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      maxlength: 40,
    },

    sourceType: {
      type: String,
      enum: ['ADMIN', 'AGENCY'],
      required: true,
      index: true,
    },

    agencyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Agency',
      default: null,
      index: true,
    },

    fileName: {
      type: String,
      default: 'upload.csv',
      trim: true,
      maxlength: 140,
    },

    status: {
      type: String,
      enum: BATCH_STATUSES,
      default: 'PREVIEWED',
      required: true,
      index: true,
    },

    totalRows: { type: Number, required: true, min: 0 },
    acceptedCount: { type: Number, required: true, min: 0 },
    rejectedCount: { type: Number, required: true, min: 0 },
    duplicateCount: { type: Number, required: true, min: 0 },
    existingWorkerCount: { type: Number, required: true, min: 0 },

    rowResults: { type: [rowResultSchema], default: [] },

    // Stored privately for confirmation; never returned in API responses.
    stagedRows: { type: [stagedRowSchema], default: [], select: false },

    previewExpiresAt: {
      type: Date,
      required: true,
    },

    initiatedBy: {
      actorId: { type: String, required: true },
      name: { type: String, required: true, maxlength: 100 },
      role: { type: String, required: true, maxlength: 40 },
    },

    confirmedBy: {
      actorId: { type: String, default: null },
      name: { type: String, default: null, maxlength: 100 },
      role: { type: String, default: null, maxlength: 40 },
    },

    confirmedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    strict: true,
  }
)

bulkImportBatchSchema.index({ sourceType: 1, agencyId: 1, createdAt: -1 })

const BulkImportBatch = mongoose.model('BulkImportBatch', bulkImportBatchSchema)

export { BATCH_STATUSES }
export default BulkImportBatch
