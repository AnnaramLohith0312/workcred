import mongoose from 'mongoose'

const VERIFIER_USER_ROLES = ['VERIFIER_ADMIN', 'GATE_GUARD', 'RWA_ATTESTOR']

const verifierUserSchema = new mongoose.Schema(
  {
    verifierOrgId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'VerifierOrg',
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
      enum: VERIFIER_USER_ROLES,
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

const VerifierUser = mongoose.model('VerifierUser', verifierUserSchema)

export { VERIFIER_USER_ROLES }
export default VerifierUser
