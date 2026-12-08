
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

}).strict()



export {
  adminLoginSchema,
  adminProviderQuerySchema,
  adminReviewQueueQuerySchema,
  auditLogQuerySchema,
}
