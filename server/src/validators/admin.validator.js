
import { z } from 'zod'

// ============================================
// ADMIN LOGIN VALIDATION
// ============================================

const adminLoginSchema = z.object({
  email: z
    .string()
    .trim()
    .email('Enter a valid email address')
    .max(254)
    .transform((value) => value.toLowerCase()),

  password: z
    .string()
    .min(1, 'Password is required')
    .max(128, 'Password is too long'),
}).strict()


// ============================================
// ADMIN PROVIDER DIRECTORY QUERY VALIDATION
// ============================================

const adminProviderQuerySchema = z.object({
  page: z.coerce
    .number()
    .int()
    .min(1)
    .default(1),

  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(50)
    .default(10),

  search: z
    .string()
    .trim()
    .max(100, 'Search query is too long')
    .optional(),

  applicationStatus: z
    .enum([
      'DRAFT',
      'SUBMITTED',
      'AUTO_CHECKED',
      'IN_REVIEW',
      'ACTION_NEEDED',
      'APPROVED',
      'REJECTED',
      'ESCALATED',
    ])
    .optional(),

  primaryTrade: z
    .enum([
      'electrician',
      'plumber',
      'ac',
      'carpenter',
      'painter',
      'cleaning',
      'beauty',
    ])
    .optional(),

  verificationTier: z
    .enum([
      'TIER_0',
      'TIER_1',
      'TIER_2',
      'TIER_3',
    ])
    .optional(),

  passStatus: z
    .enum([
      'NOT_ISSUED',
      'ACTIVE',
      'EXPIRED',
      'SUSPENDED',
      'REVOKED',
    ])
    .optional(),
}).strict()


// ============================================
// ADMIN AUDIT LOG QUERY VALIDATION
// ============================================

const auditLogQuerySchema = z.object({
  // Pagination
  page: z.coerce.number().int().min(1).default(1),

  limit: z.coerce.number().int().min(1).max(50).default(10),

  // Event filters
  action: z.enum([
    'ADMIN_LOGIN_SUCCESS',
    'PROVIDER_DETAILS_VIEWED',
    'APPLICATION_STATUS_CHANGED',
    'CORRECTION_REQUESTED',
    'APPLICATION_ESCALATED',
    'WORKCRED_PASS_STATUS_CHANGED',
    'ADMIN_ACCOUNT_CHANGED',
    'DOCUMENT_PREVIEWED',
    'DOCUMENT_REVIEWED',
    'VERIFICATION_RECORD_ADDED',
    'VERIFICATION_TIER_CHANGED',
    'VERIFICATION_ESCALATED',
    'VERIFICATION_HUMAN_REVIEWED',
    'VERIFICATION_REVALIDATION_FLAGGED',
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
  ]).optional(),

  outcome: z.enum([
    'SUCCESS',
    'FAILURE',
  ]).optional(),

  // Administrator filter
  actorId: z.string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid Admin ID')
    .optional(),

  // Target application/reference filter
  targetReference: z.string()
    .trim()
    .min(1)
    .max(100)
    .optional(),

  // General search
  search: z.string()
    .trim()
    .max(100, 'Search query is too long')
    .optional(),

  // Date range
  from: z.coerce.date().optional(),

  to: z.coerce.date().optional(),

}).strict().refine(
  (data) => {
    if (data.from && data.to) {
      return data.from <= data.to
    }

    return true
  },
  {
    message: 'Start date cannot be later than end date',
    path: ['from'],
  }
)


// ============================================
// ADMIN REVIEW QUEUE QUERY VALIDATION
// ============================================

const adminReviewQueueQuerySchema = z.object({
  page: z.coerce
    .number()
    .int()
    .min(1)
    .default(1),

  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(50)
    .default(10),

  search: z.string()
    .trim()
    .max(100, 'Search query is too long')
    .optional(),

  applicationStatus: z.enum([
    'SUBMITTED',
    'AUTO_CHECKED',
    'IN_REVIEW',
    'ACTION_NEEDED',
    'ESCALATED',
  ]).optional(),

  primaryTrade: z.enum([
    'electrician',
    'plumber',
    'ac',
    'carpenter',
    'painter',
    'cleaning',
    'beauty',
  ]).optional(),

  verificationTier: z.enum([
    'TIER_0',
    'TIER_1',
    'TIER_2',
    'TIER_3',
  ]).optional(),

  submittedFrom: z.coerce.date().optional(),

  submittedTo: z.coerce.date().optional(),

  pendingDocumentsOnly: z
    .enum(['true', 'false'])
    .optional(),

  sortBy: z.enum([
    'submittedAt_asc',
    'submittedAt_desc',
    'createdAt_desc',
    'createdAt_asc',
  ]).default('submittedAt_asc'),

}).strict().refine(
  (data) => {
    if (data.submittedFrom && data.submittedTo) {
      return data.submittedFrom <= data.submittedTo
    }
    return true
  },
  {
    message: 'Submitted from date cannot be later than submitted to date',
    path: ['submittedFrom'],
  }
)


// ============================================
// ADMIN APPLICATION DECISION VALIDATION
// ============================================

const adminApplicationDecisionSchema = z.object({
  decision: z.enum([
    'APPROVE',
    'REJECT',
    'REQUEST_CORRECTION',
    'ESCALATE',
  ], {
    error: 'Select a valid application decision',
  }),

  reason: z
    .string()
    .trim()
    .min(10, 'Decision reason must contain at least 10 characters')
    .max(1000, 'Decision reason cannot exceed 1000 characters'),

  correctionCategory: z
    .enum([
      'DOCUMENT_REUPLOAD',
      'PROFILE_CORRECTION',
      'GENERAL_CORRECTION',
    ])
    .optional(),

  affectedField: z
    .string()
    .trim()
    .max(100)
    .optional(),

  affectedDocumentType: z
    .enum([
      'IDENTITY_PROOF',
      'ADDRESS_PROOF',
      'SKILL_CERTIFICATE',
      'EXPERIENCE_PROOF',
      'OTHER',
    ])
    .optional(),

  internalNote: z
    .string()
    .trim()
    .max(1000)
    .optional(),
}).strict()


// ============================================
// ADMIN DOCUMENT REVIEW VALIDATION
// ============================================

const adminDocumentReviewSchema = z.object({
  decision: z.enum([
    'APPROVED',
    'REJECTED',
    'REUPLOAD_REQUIRED',
  ], {
    error: 'Select a valid document review decision',
  }),

  reason: z
    .string()
    .trim()
    .min(10, 'Document review reason must contain at least 10 characters')
    .max(1000, 'Document review reason cannot exceed 1000 characters'),
}).strict()


// ============================================
// EXPORT VALIDATION SCHEMAS
// ============================================

const adminVerificationRecordSchema = z.object({
  verificationType: z.enum([
    'IDENTITY_DOCUMENT_CHECK',
    'ADDRESS_CHECK',
    'SKILL_EXPERIENCE_REVIEW',
    'WORK_HISTORY_ATTESTATION',
    'POLICE_BACKGROUND_CHECK',
  ]),
  targetTier: z.enum(['TIER_1', 'TIER_2', 'TIER_3']),
  status: z.enum([
    'PENDING',
    'NEEDS_HUMAN_REVIEW',
    'VERIFIED',
    'FAILED',
    'EXPIRED',
    'REVOKED',
  ]),
  sourceType: z.enum([
    'DOCUMENT_REVIEW',
    'HUMAN_REVIEW',
    'ATTESTATION',
    'AUTHORISED_EXTERNAL_CHECK',
  ]),
  sourceReference: z.string().trim().min(3).max(200),
  decisionReason: z.string().trim().min(10).max(1000),
  documentId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
}).strict()

const adminVerificationTierSchema = z.object({
  targetTier: z.enum(['TIER_1', 'TIER_2', 'TIER_3']),
  reason: z.string().trim().min(10).max(1000),
}).strict()

const adminVerificationEscalateSchema = z.object({
  reason: z.string().trim().min(10).max(1000),
}).strict()

const adminVerificationResolveSchema = z.object({
  outcome: z.enum(['VERIFIED', 'FAILED', 'REVOKED']),
  reason: z.string().trim().min(10).max(1000),
}).strict()

const adminVerificationRevalidateSchema = z.object({
  reason: z.string().trim().min(10).max(500),
}).strict()

const adminPassIssueSchema = z.object({
  reason: z.string().trim().min(10).max(1000),
  validityDays: z.coerce.number().int().min(30).max(730).default(365),
}).strict()

const adminPassTransitionSchema = z.object({
  action: z.enum(['SUSPEND', 'REVOKE', 'EXPIRE', 'REACTIVATE', 'REISSUE']),
  reason: z.string().trim().min(10).max(1000),
  validityDays: z.coerce.number().int().min(30).max(730).default(365),
}).strict()

const adminTaxonomyUpsertSchema = z.object({
  tradeId: z.string().trim().min(2).max(64),
  label: z.string().trim().min(2).max(120),
  summary: z.string().trim().max(250).optional(),
  isActive: z.boolean().default(true),
  skills: z.array(
    z.object({
      skillId: z.string().trim().min(2).max(64),
      name: z.string().trim().min(2).max(120),
      isActive: z.boolean().default(true),
    }).strict()
  ).default([]),
}).strict()

const adminWorkLogReviewSchema = z.object({
  reviewStatus: z.enum(['REVIEWED', 'FLAGGED']),
  note: z.string().trim().min(10).max(1000),
}).strict()

export {
  adminLoginSchema,
  adminProviderQuerySchema,
  adminReviewQueueQuerySchema,
  auditLogQuerySchema,
  adminApplicationDecisionSchema,
  adminDocumentReviewSchema,
  adminVerificationRecordSchema,
  adminVerificationTierSchema,
  adminVerificationEscalateSchema,
  adminVerificationResolveSchema,
  adminVerificationRevalidateSchema,
  adminPassIssueSchema,
  adminPassTransitionSchema,
  adminTaxonomyUpsertSchema,
  adminWorkLogReviewSchema,
}
