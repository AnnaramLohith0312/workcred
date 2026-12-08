
import mongoose from 'mongoose'

// ============================================
// AUDIT LOG SCHEMA
// ============================================

const auditLogSchema = new mongoose.Schema(
  {
    // ========================================
    // ADMINISTRATOR WHO PERFORMED THE ACTION
    // ========================================

    actor: {
      adminId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Admin',
        default: null,
      },

      name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 100,
      },

      email: {
        type: String,
        default: null,
        lowercase: true,
        trim: true,
        maxlength: 254,
      },

      role: {
        type: String,
        enum: [
          'SENIOR_REVIEWER',
          'COMPLIANCE_LEAD',
          'WORKER',
          'ATTESTOR',
          'AGENCY_USER',
          'VERIFIER_USER',
          'SYSTEM',
        ],
        required: true,
      },
    },

    // ========================================
    // ACTION PERFORMED
    // ========================================

    action: {
      type: String,
      enum: [
        'ADMIN_LOGIN_SUCCESS',
        'PROVIDER_DETAILS_VIEWED',
        'APPLICATION_STATUS_CHANGED',
        'CORRECTION_REQUESTED',
        'APPLICATION_ESCALATED',
        'WORKCRED_PASS_STATUS_CHANGED',
        'ADMIN_ACCOUNT_CHANGED',

        // Document Management Audit Actions
        'DOCUMENT_PREVIEWED',
        'DOCUMENT_REVIEWED',

        // Verification Workflow Audit Actions
        'VERIFICATION_RECORD_ADDED',
        'VERIFICATION_TIER_CHANGED',
        'VERIFICATION_ESCALATED',
        'VERIFICATION_HUMAN_REVIEWED',
        'VERIFICATION_REVALIDATION_FLAGGED',

        // Work-Log Audit Actions
        'WORKLOG_REVIEWED',
        'WORKLOG_ATTESTATION_REQUESTED',
        'WORKLOG_ATTESTATION_VERIFIED',
        'WORKLOG_ATTESTATION_FAILED',
        'AGENCY_REGISTERED',
        'AGENCY_VERIFICATION_CHANGED',
        'AGENCY_WORKER_LINKED',
        'WORKLOG_L3_ATTESTED',
        'WORKLOG_L3_CORRECTED',
        'WORKLOG_L3_REVOKED',
        'AGENCY_PROFILE_UPDATED',
        'AGENCY_USER_ACCESS_CHANGED',
        'AGENCY_WORKER_LINK_ENDED',
        'VERIFIER_ORG_REGISTERED',
        'VERIFIER_ORG_STATUS_CHANGED',
        'VERIFIER_USER_CHANGED',
        'VERIFIER_PASS_SCANNED',
        'VERIFIER_ATTESTATION_SUBMITTED',
        'BULK_ONBOARDING_PREVIEWED',
        'BULK_ONBOARDING_CONFIRMED',
        'DOCUMENT_MALWARE_BLOCKED',
      ],
      required: true,
    },

    // ========================================
    // TARGET RECORD
    // ========================================

    targetType: {
      type: String,
      enum: [
        'WORKER',
        'APPLICATION',
        'WORKCRED_PASS',
        'ADMIN',
        'SYSTEM',
      ],
      required: true,
    },

    // Store as a string to support both MongoDB
    // document IDs and human-readable references.
    targetId: {
      type: String,
      default: null,
      trim: true,
      maxlength: 100,
    },

    targetReference: {
      type: String,
      default: null,
      trim: true,
      maxlength: 100,
    },

    // ========================================
    // EVENT DESCRIPTION
    // ========================================

    summary: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },

    outcome: {
      type: String,
      enum: [
        'SUCCESS',
        'FAILURE',
      ],
      default: 'SUCCESS',
      required: true,
    },

    // Additional non-sensitive event information.
    // The audit service must sanitize this before saving.
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },

    // ========================================
    // REQUEST INFORMATION
    // ========================================

    ipAddress: {
      type: String,
      default: null,
      maxlength: 100,
    },

    userAgent: {
      type: String,
      default: null,
      maxlength: 500,
    },
  },
  {
    timestamps: true,
    strict: true,
  }
)

// ============================================
// AUDIT QUERY INDEXES
// ============================================

// Retrieve an administrator's activity history.
auditLogSchema.index({
  'actor.adminId': 1,
  createdAt: -1,
})

// Filter activities by action.
auditLogSchema.index({
  action: 1,
  createdAt: -1,
})

// Retrieve the history of a specific target.
auditLogSchema.index({
  targetReference: 1,
  createdAt: -1,
})

// General chronological audit timeline.
auditLogSchema.index({
  createdAt: -1,
})

// Organisation-scoped agency and verifier audit timelines.
auditLogSchema.index({ 'metadata.agencyId': 1, createdAt: -1 }, { sparse: true })
auditLogSchema.index({ 'metadata.verifierOrgId': 1, createdAt: -1 }, { sparse: true })

// ============================================
// AUDIT LOG MODEL
// ============================================

const AuditLog = mongoose.model('AuditLog', auditLogSchema)

export default AuditLog
