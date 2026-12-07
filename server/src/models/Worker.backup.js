
import mongoose from 'mongoose'

const workerSchema = new mongoose.Schema(
  {
    // Unique application reference
    applicationId: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },

    // Personal information
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    yearOfBirth: {
      type: Number,
      min: 1940,
      max: new Date().getFullYear() - 18,
    },

    // Contact information
    mobileNumber: {
      type: String,
      required: [true, 'Mobile number is required'],
      unique: true,
      trim: true,
    },

    email: {
      type: String,
      lowercase: true,
      trim: true,
      default: null,
    },

    // Preferences
    preferredLanguage: {
      type: String,
      enum: ['en', 'te', 'hi'],
      default: 'en',
    },

    workAffiliation: {
      type: String,
      enum: ['INDEPENDENT', 'AGENCY_LINKED'],
      required: true,
    },

    // Trade and skills
    primaryTrade: {
      type: String,
      enum: [
        'electrician',
        'plumber',
        'ac',
        'carpenter',
        'painter',
        'cleaning',
        'beauty',
      ],
    },

    skills: [{
      type: String,
      trim: true,
    }],

    // Experience
    yearsOfExperience: {
      type: Number,
      min: 0,
      max: 70,
      default: 0,
    },

    workSummary: {
      type: String,
      maxlength: 1000,
      trim: true,
    },

    // Location information
    workingLocality: {
      type: String,
      trim: true,
      maxlength: 160,
    },

    permanentAddress: {
      type: String,
      trim: true,
      maxlength: 300,
      select: false,
    },

    // Application lifecycle
    applicationStatus: {
      type: String,
      enum: [
        'DRAFT',
        'SUBMITTED',
        'AUTO_CHECKED',
        'IN_REVIEW',
        'ACTION_NEEDED',
        'APPROVED',
        'REJECTED',
        'ESCALATED',
      ],
      default: 'DRAFT',
    },

    // Verification tier
    verificationTier: {
      type: String,
      enum: [
        'TIER_0',
        'TIER_1',
        'TIER_2',
        'TIER_3',
      ],
      default: 'TIER_0',
    },

    // WORKCRED Pass lifecycle
    passStatus: {
      type: String,
      enum: [
        'NOT_ISSUED',
        'ACTIVE',
        'EXPIRED',
        'SUSPENDED',
        'REVOKED',
      ],
      default: 'NOT_ISSUED',
    },

    passId: {
      type: String,
      default: null,
      sparse: true,
    },
  },
  {
    timestamps: true,
  }
)

const Worker = mongoose.model('Worker', workerSchema)

export default Worker
