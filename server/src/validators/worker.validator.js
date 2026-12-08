
import { z } from 'zod'

const currentYear = new Date().getFullYear()

const workerRegistrationSchema = z.object({
  // Personal information
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must contain at least 2 characters')
    .max(100, 'Full name cannot exceed 100 characters'),

  email: z
    .string()
    .trim()
    .email('Please enter a valid email address')
    .optional()
    .or(z.literal('')),

  yearOfBirth: z
    .number()
    .int('Year of birth must be a whole number')
    .min(1940, 'Please enter a valid year of birth')
    .max(
      currentYear - 18,
      'Worker must be at least 18 years old'
    )
    .optional(),

  preferredLanguage: z
    .enum(['en', 'te', 'hi'])
    .default('en'),

  // Work information
  workAffiliation: z.enum([
    'INDEPENDENT',
    'AGENCY_LINKED',
  ]),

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

  skills: z
    .array(z.string().trim().min(1))
    .default([]),

  yearsOfExperience: z
    .number()
    .min(0, 'Experience cannot be negative')
    .max(70, 'Please enter a valid experience duration'),

  workSummary: z
    .string()
    .trim()
    .max(1000, 'Work summary cannot exceed 1000 characters')
    .optional(),

  // Location information
  workingLocality: z
    .string()
    .trim()
    .max(160, 'Working locality cannot exceed 160 characters')
    .optional(),

  permanentAddress: z
    .string()
    .trim()
    .max(300, 'Permanent address cannot exceed 300 characters')
    .optional(),

  // Consent information
  consent: z.object({
    identityDocumentReview: z.literal(true, {
      error: 'Identity and document review consent is required',
    }),

    selectiveDisclosurePass: z
      .boolean()
      .default(false),

    statusAlerts: z
      .boolean()
      .default(false),

    language: z
      .enum(['en', 'te', 'hi'])
      .default('en'),
  }),
})

// ============================================
// WORKER PROFILE UPDATE VALIDATION
// ============================================

const workerProfileUpdateSchema = z
  .object({
    // Personal information
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must contain at least 2 characters')
      .max(100, 'Full name cannot exceed 100 characters')
      .optional(),

    email: z
      .string()
      .trim()
      .email('Please enter a valid email address')
      .optional()
      .or(z.literal('')),

    yearOfBirth: z
      .number()
      .int('Year of birth must be a whole number')
      .min(1940, 'Please enter a valid year of birth')
      .max(
        currentYear - 18,
        'Worker must be at least 18 years old'
      )
      .optional(),

    preferredLanguage: z
      .enum(['en', 'te', 'hi'])
      .optional(),

    // Work information
    workAffiliation: z
      .enum(['INDEPENDENT', 'AGENCY_LINKED'])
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

    skills: z
      .array(
        z.string()
          .trim()
          .min(1)
          .max(100)
      )
      .max(30, 'You cannot add more than 30 skills')
      .optional(),

    yearsOfExperience: z
      .number()
      .min(0, 'Experience cannot be negative')
      .max(70, 'Please enter a valid experience duration')
      .optional(),

    workSummary: z
      .string()
      .trim()
      .max(1000, 'Work summary cannot exceed 1000 characters')
      .optional(),

    // Location information
    workingLocality: z
      .string()
      .trim()
      .max(160, 'Working locality cannot exceed 160 characters')
      .optional(),

    permanentAddress: z
      .string()
      .trim()
      .max(300, 'Permanent address cannot exceed 300 characters')
      .optional(),
  })
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    {
      message: 'At least one profile field must be provided',
    }
  )

const workerResubmitSchema = z
  .object({
    workerResponseNote: z
      .string()
      .trim()
      .max(1000, 'Response note cannot exceed 1000 characters')
      .optional(),
  })
  .strict()

export {
  workerRegistrationSchema,
  workerProfileUpdateSchema,
  workerResubmitSchema,
}
