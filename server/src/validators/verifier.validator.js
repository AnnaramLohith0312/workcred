import { z } from 'zod'

const registerVerifierOrgSchema = z
  .object({
    orgName: z.string().trim().min(2).max(140),
    orgType: z.enum(['RWA', 'GATED_COMMUNITY', 'COMMERCIAL_FACILITY', 'SECURITY_GATE']),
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

const verifierLoginSchema = z
  .object({
    email: z.string().trim().email().max(254),
    password: z.string().min(1).max(128),
  })
  .strict()

const createVerifierUserSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email().max(254),
    password: z.string().min(8).max(128),
    role: z.enum(['VERIFIER_ADMIN', 'GATE_GUARD', 'RWA_ATTESTOR']),
  })
  .strict()

const updateVerifierUserStatusSchema = z
  .object({
    status: z.enum(['ACTIVE', 'SUSPENDED']),
    reason: z.string().trim().min(3).max(300),
  })
  .strict()

const scanPassSchema = z
  .object({
    qrValue: z.string().trim().min(5).max(500),
  })
  .strict()

const updateVerifierOrgStatusAdminSchema = z
  .object({
    status: z.enum(['ACTIVE', 'SUSPENDED', 'REVOKED']),
    reason: z.string().trim().min(5).max(500),
  })
  .strict()

export {
  registerVerifierOrgSchema,
  verifierLoginSchema,
  createVerifierUserSchema,
  updateVerifierUserStatusSchema,
  scanPassSchema,
  updateVerifierOrgStatusAdminSchema,
}
