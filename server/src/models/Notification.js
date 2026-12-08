import mongoose from 'mongoose'

const NOTIFICATION_CATEGORIES = [
  'APPLICATION_STATUS',
  'CORRECTION_REQUEST',
  'DOCUMENT_REVIEW',
  'VERIFICATION',
  'PASS',
]

const notificationSchema = new mongoose.Schema(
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
    },

    // Deterministic key to prevent duplicate notifications for the same event.
    eventKey: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },

    category: {
      type: String,
      enum: NOTIFICATION_CATEGORIES,
      required: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },

    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },

    channel: {
      type: String,
      enum: ['IN_APP'],
      default: 'IN_APP',
      required: true,
    },

    isRead: {
      type: Boolean,
      default: false,
      required: true,
      index: true,
    },

    readAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    strict: true,
  }
)

notificationSchema.index(
  { workerId: 1, eventKey: 1 },
  { unique: true }
)

notificationSchema.index({
  workerId: 1,
  isRead: 1,
  createdAt: -1,
})

const Notification = mongoose.model('Notification', notificationSchema)

export { NOTIFICATION_CATEGORIES }
export default Notification
