
import {
  createHmac,
  randomInt,
  timingSafeEqual,
} from 'node:crypto'

import OtpChallenge from '../models/OtpChallenge.js'

const OTP_EXPIRY_MINUTES = 5
const MAX_OTP_ATTEMPTS = 5
const OTP_PURPOSE = 'WORKER_REGISTRATION'

// Generate an HMAC hash of the OTP.
const hashOtp = (otp) => {
  const secret = process.env.OTP_SECRET

  if (!secret) {
    throw new Error('OTP_SECRET is not configured')
  }

  return createHmac('sha256', secret)
    .update(otp)
    .digest('hex')
}

// Compare OTP hashes safely.
const compareOtp = (submittedOtp, storedHash) => {
  const submittedHash = Buffer.from(
    hashOtp(submittedOtp),
    'hex'
  )

  const originalHash = Buffer.from(storedHash, 'hex')

  if (submittedHash.length !== originalHash.length) {
    return false
  }

  return timingSafeEqual(submittedHash, originalHash)
}

// Mask the mobile number in development logs.
const maskMobileNumber = (mobileNumber) => {
  return `${mobileNumber.slice(0, 3)}******${mobileNumber.slice(-2)}`
}

// Send OTP (development terminal delivery for now).
const sendOtp = async (mobileNumber) => {
  if (process.env.NODE_ENV === 'production') {
    const error = new Error(
      'SMS delivery provider is not configured'
    )
    error.statusCode = 503
    throw error
  }

  // Generate a cryptographically secure six-digit OTP.
  const otp = randomInt(100000, 1000000).toString()

  const otpHash = hashOtp(otp)

  const expiresAt = new Date(
    Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000
  )

  // Invalidate previous registration challenges for this number.
  await OtpChallenge.deleteMany({
    mobileNumber,
    purpose: OTP_PURPOSE,
  })

  // Store only the OTP hash.
  await OtpChallenge.create({
    mobileNumber,
    purpose: OTP_PURPOSE,
    otpHash,
    expiresAt,
    attempts: 0,
    maxAttempts: MAX_OTP_ATTEMPTS,
  })

  // Development-only delivery. Never use this in production.
  console.log('-----------------------------------')
  console.log('WORKCRED DEVELOPMENT OTP')
  console.log(`Mobile: ${maskMobileNumber(mobileNumber)}`)
  console.log(`OTP: ${otp}`)
  console.log(`Expires: ${expiresAt.toISOString()}`)
  console.log('-----------------------------------')

  return {
    expiresInSeconds: OTP_EXPIRY_MINUTES * 60,
  }
}

// Verify OTP.
const verifyOtp = async (mobileNumber, submittedOtp) => {
  const now = new Date()

  // Find an active, unexpired challenge.
  const challenge = await OtpChallenge.findOne({
    mobileNumber,
    purpose: OTP_PURPOSE,
    consumedAt: null,
    expiresAt: { $gt: now },
    $expr: { $lt: ['$attempts', '$maxAttempts'] },
  }).select('+otpHash')

  if (!challenge) {
    const error = new Error(
      'Invalid, expired, or unavailable OTP challenge'
    )
    error.statusCode = 400
    throw error
  }

  // Atomically reserve one verification attempt.
  const updatedChallenge = await OtpChallenge.findOneAndUpdate(
    {
      _id: challenge._id,
      consumedAt: null,
      expiresAt: { $gt: now },
      $expr: { $lt: ['$attempts', '$maxAttempts'] },
    },
    {
      $inc: { attempts: 1 },
    },
    {
      new: true,
    }
  ).select('+otpHash')

  if (!updatedChallenge) {
    const error = new Error(
      'OTP expired or maximum verification attempts exceeded'
    )
    error.statusCode = 400
    throw error
  }

  // Compare submitted OTP with the stored hash.
  const isValid = compareOtp(
    submittedOtp,
    updatedChallenge.otpHash
  )

  if (!isValid) {
    const error = new Error('Incorrect OTP')
    error.statusCode = 400
    throw error
  }

  // Consume the OTP exactly once.
  const consumed = await OtpChallenge.updateOne(
    {
      _id: updatedChallenge._id,
      consumedAt: null,
      expiresAt: { $gt: new Date() },
    },
    {
      $set: { consumedAt: new Date() },
    }
  )

  if (consumed.modifiedCount !== 1) {
    const error = new Error('OTP has already been used')
    error.statusCode = 400
    throw error
  }

  return {
    verified: true,
    mobileNumber,
  }
}

export { sendOtp, verifyOtp }
