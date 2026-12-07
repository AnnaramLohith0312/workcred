
import {
  sendOtp,
  verifyOtp,
} from '../services/otp.service.js'

import {
  generateRegistrationToken,
} from '../services/token.service.js'

// Request an OTP.
const requestOtp = async (req, res, next) => {
  try {
    const { mobileNumber } = req.validatedBody

    const result = await sendOtp(mobileNumber)

    return res.status(200).json({
      success: true,
      message: 'OTP challenge created successfully',
      data: result,
    })
  } catch (error) {
    next(error)
  }
}

// Verify OTP and issue a registration token.
const confirmOtp = async (req, res, next) => {
  try {
    const { mobileNumber, otp } = req.validatedBody

    // Verify the submitted OTP.
    const verification = await verifyOtp(
      mobileNumber,
      otp
    )

    // Generate a short-lived registration token.
    const token = generateRegistrationToken(
      verification.mobileNumber
    )

    return res.status(200).json({
      success: true,
      message: 'Mobile number verified successfully',
      data: {
        verified: true,
        mobileNumber: verification.mobileNumber,
        token,
        tokenExpiresIn: '10 minutes',
      },
    })
  } catch (error) {
    next(error)
  }
}

export {
  requestOtp,
  confirmOtp,
}
