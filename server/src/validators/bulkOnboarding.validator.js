import { z } from 'zod'

const previewBulkOnboardingSchema = z
  .object({
    fileName: z.string().trim().min(1).max(140).default('bulk-onboarding.csv'),
    csvContent: z
      .string()
      .min(10, 'CSV content is required')
      .max(512 * 1024, 'CSV file exceeds maximum allowed size (512 KB)'),
  })
  .strict()

const confirmBulkOnboardingSchema = z
  .object({
    confirm: z.literal(true, {
      errorMap: () => ({ message: 'Explicit confirmation (confirm: true) is required' }),
    }),
  })
  .strict()

const csvRowSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
    mobileNumber: z
      .string()
      .trim()
      .regex(/^(\+91)?[6-9]\d{9}$/, 'Invalid 10-digit Indian mobile number'),
    primaryTrade: z.string().trim().min(2).max(64),
    skills: z.array(z.string().trim().min(1)).min(1, 'At least one skill is required'),
    yearsOfExperience: z.coerce
      .number()
      .int('Years of experience must be a whole number')
      .min(0)
      .max(60),
    city: z.string().trim().min(2, 'City is required').max(80),
    state: z.string().trim().min(2, 'State is required').max(80),
    preferredLanguage: z.enum(['en', 'te', 'hi']).default('en'),
  })
  .strict()

export {
  previewBulkOnboardingSchema,
  confirmBulkOnboardingSchema,
  csvRowSchema,
}
