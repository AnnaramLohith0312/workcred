
import { z } from 'zod'

const workerRegistrationSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must contain at least 2 characters')
    .max(100, 'Full name cannot exceed 100 characters'),

  email: z
    .string()
    .trim()
    .email('Enter a valid email address')
    .optional()
    .or(z.literal('')),

  yearOfBirth: z
    .number()
    .int()
    .min(1940)
    .max(new Date().getFullYear() - 18)
    .optional(),

  preferredLanguage: z
    .enum(['en', 'te', 'hi'])
    .default('en'),

  workAffiliation: z
    .enum(['INDEPENDENT', 'AGENCY_LINKED']),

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
    .min(0)
    .max(70)
    .default(0),

  workSummary: z
    .string()
    .trim()
    .max(1000)
    .optional(),

  workingLocality: z
    .string()
    .trim()
    .max(160)
    .optional(),

  permanentAddress: z
    .string()
    .trim()
    .max(300)
    .optional(),
})

export { workerRegistrationSchema }
