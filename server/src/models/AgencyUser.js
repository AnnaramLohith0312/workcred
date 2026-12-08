import mongoose from 'mongoose'

const AGENCY_USER_ROLES = ['AGENCY_ADMIN', 'AGENCY_ATTESTOR', 'AGENCY_VIEWER']

const agencyUserSchema = new mongoose.Schema(
  {
    agencyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Agency',
      required: true,
      index: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },

    passwordHash: {
      type: String,
      required: true,
      select: false,
    },

    role: {
      type: String,
      enum: AGENCY_USER_ROLES,
      required: true,
    },

    status: {
      type: String,
      enum: ['ACTIVE', 'SUSPENDED'],
      default: 'ACTIVE',
      required: true,
    },

    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    strict: true,
  }
)

const AgencyUser = mongoose.model('AgencyUser', agencyUserSchema)

export { AGENCY_USER_ROLES }
export default AgencyUser
