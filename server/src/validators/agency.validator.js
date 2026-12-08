import { z } from 'zod'

const registerAgencySchema = z
  .object({
    legalName: z.string().trim().min(2).max(140),
    displayName: z.string().trim().min(2).max(140),
    registrationType: z.enum(['GSTIN', 'CIN', 'MSME', 'SHOP_ACT', 'OTHER']),
    registrationNumber: z.string().trim().min(4).max(60),
    city: z.string().trim().min(2).max(80),
    state: z.string().trim().min(2).max(80),
    contactEmail: z.string().trim().email().max(254),
    contactPhone: z
      .string()
      .trim()
      .regex(/^(\+91)?[6-9]\d{9}$/, 'Enter a valid 10-digit contact number'),
    adminName: z.string().trim().min(2).max(100),
    adminEmail: z.string().trim().email().max(254),
    password: z.string().min(8).max(128),
  })
  .strict()

const agencyLoginSchema = z
  .object({
    email: z.string().trim().email().max(254),
    password: z.string().min(1).max(128),
  })
  .strict()

const createAgencyUserSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email().max(254),
    password: z.string().min(8).max(128),
    role: z.enum(['AGENCY_ADMIN', 'AGENCY_ATTESTOR', 'AGENCY_VIEWER']),
  })
  .strict()

const linkWorkerSchema = z
  .object({
    applicationId: z.string().trim().min(4).max(60),
    relationshipType: z.enum(['EMPLOYED', 'CONTRACTED', 'DISPATCHED']).default('CONTRACTED'),
  })
  .strict()

const respondAgencyLinkSchema = z
  .object({
    decision: z.enum(['ACCEPT', 'DECLINE']),
  })
  .strict()

const endAgencyLinkSchema = z
  .object({
    reason: z.string().trim().min(3).max(300),
  })
  .strict()

const attestWorkLogL3Schema = z
  .object({
    evidenceReference: z.string().trim().min(3).max(200),
    remarks: z.string().trim().max(500).optional(),
  })
  .strict()

const correctWorkLogL3Schema = z
  .object({
    evidenceReference: z.string().trim().min(3).max(200).optional(),
    remarks: z.string().trim().max(500).optional(),
    reason: z.string().trim().min(5).max(500),
  })
  .strict()

const revokeWorkLogL3Schema = z
  .object({
    reason: z.string().trim().min(5).max(500),
  })
  .strict()

const verifyAgencyAdminSchema = z
  .object({
    verificationStatus: z.enum(['VERIFIED', 'SUSPENDED', 'REVOKED']),
    reason: z.string().trim().min(5).max(500),
  })
  .strict()

const updateAgencyProfileSchema = z
  .object({
    displayName: z.string().trim().min(2).max(140).optional(),
    city: z.string().trim().min(2).max(80).optional(),
    state: z.string().trim().min(2).max(80).optional(),
    contactEmail: z.string().trim().email().max(254).optional(),
    contactPhone: z
      .string()
      .trim()
      .regex(/^(\+91)?[6-9]\d{9}$/, 'Enter a valid 10-digit contact number')
      .optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, {
    message: 'At least one profile field must be provided',
  })

const updateAgencyUserStatusSchema = z
  .object({
    status: z.enum(['ACTIVE', 'SUSPENDED']),
    reason: z.string().trim().min(3).max(300),
  })
  .strict()

export {
  registerAgencySchema,
  agencyLoginSchema,
  createAgencyUserSchema,
  linkWorkerSchema,
  respondAgencyLinkSchema,
  endAgencyLinkSchema,
  attestWorkLogL3Schema,
  correctWorkLogL3Schema,
  revokeWorkLogL3Schema,
  verifyAgencyAdminSchema,
  updateAgencyProfileSchema,
  updateAgencyUserStatusSchema,
}
