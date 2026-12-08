import mongoose from 'mongoose'

// ============================================
// ADMIN SCHEMA
// ============================================

const adminSchema = new mongoose.Schema(
  {
    // Admin identity
    name: {
      type: String,
      required: [true, 'Admin name is required'],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    // Login identity
    email: {
      type: String,
      required: [true, 'Admin email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },

    // bcrypt password hash.
    // Never store or return plaintext passwords.
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },

    // Authorization role
    role: {
      type: String,
      enum: [
        'SENIOR_REVIEWER',
        'COMPLIANCE_LEAD',
      ],
      required: true,
    },

    // Account access status
    status: {
      type: String,
      enum: [
        'ACTIVE',
        'SUSPENDED',
      ],
      default: 'ACTIVE',
      required: true,
    },

    // Last successful authentication
    lastLoginAt: {
      type: Date,
      default: null,
    },

    // Password lifecycle
    passwordChangedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
)

// ============================================
// ADMIN MODEL
// ============================================

const Admin = mongoose.model('Admin', adminSchema)

export default Admin
