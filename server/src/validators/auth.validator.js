
import { z } from 'zod'

const sendOtpSchema = z.object({
  mobileNumber: z
    .string()
    .trim()
    .regex(
      /^\+?[1-9]\d{7,14}$/,
      'Enter a valid mobile number with country code'
    ),
})

const verifyOtpSchema = z.object({
  mobileNumber: z
    .string()
    .trim()
    .regex(
      /^\+?[1-9]\d{7,14}$/,
      'Enter a valid mobile number with country code'
    ),

  otp: z
    .string()
    .regex(/^\d{6}$/, 'OTP must contain exactly 6 digits'),
})

export {
  sendOtpSchema,
  verifyOtpSchema,
}
