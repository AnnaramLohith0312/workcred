import { z } from 'zod'

const createWorkLogSchema = z
  .object({
    workTitle: z.string().trim().min(3).max(140),
    workDescription: z.string().trim().min(10).max(1500),
    trade: z.string().trim().min(2).max(64),
    skills: z.array(z.string().trim().min(1)).min(1, 'Select at least one skill'),
    completionDate: z.coerce.date(),
    locality: z.string().trim().min(2).max(120),
    evidenceDocumentIds: z
      .array(z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid document ID'))
      .max(5)
      .optional(),
  })
  .strict()

const updateWorkLogSchema = z
  .object({
    workTitle: z.string().trim().min(3).max(140).optional(),
    workDescription: z.string().trim().min(10).max(1500).optional(),
    trade: z.string().trim().min(2).max(64).optional(),
    skills: z.array(z.string().trim().min(1)).min(1).optional(),
    completionDate: z.coerce.date().optional(),
    locality: z.string().trim().min(2).max(120).optional(),
    evidenceDocumentIds: z
      .array(z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid document ID'))
      .max(5)
      .optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, {
    message: 'At least one work-log field must be provided',
  })

const requestWorkLogAttestationSchema = z
  .object({
    attestorType: z.enum(['CLIENT', 'RWA']),
    attestorName: z.string().trim().min(2, 'Attestor name is required').max(100),
    attestorOrg: z.string().trim().max(120).optional(),
    attestorMobile: z
      .string()
      .trim()
      .regex(/^(\+91)?[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number (with optional +91)'),
  })
  .strict()

const verifyWorkLogAttestationSchema = z
  .object({
    otp: z.string().trim().regex(/^\d{6}$/, 'Enter a valid 6-digit OTP'),
    outcome: z.enum(['ATTESTED', 'DISPUTED']).default('ATTESTED'),
    remarks: z.string().trim().max(400).optional(),
  })
  .strict()

export {
  createWorkLogSchema,
  updateWorkLogSchema,
  requestWorkLogAttestationSchema,
  verifyWorkLogAttestationSchema,
}
