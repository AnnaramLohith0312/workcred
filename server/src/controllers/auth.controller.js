
import {
  sendOtp,
  verifyOtp,
} from '../services/otp.service.js'

import Worker from '../models/Worker.js'

import {
  generateRegistrationToken,
  generateWorkerAccessToken,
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

// Verify OTP and issue the correct token for the account.
const confirmOtp = async (req, res, next) => {
  try {
    const { mobileNumber, otp } = req.validatedBody

    // Verify the submitted OTP first.
    const verification = await verifyOtp(
      mobileNumber,
      otp
    )

    // Check whether this verified mobile number
    // already belongs to a registered worker.
    const existingWorker = await Worker.findOne({
      mobileNumber: verification.mobileNumber,
    })
      .select('_id mobileNumber applicationId applicationStatus')
      .lean()

    // Existing worker: issue a worker access token.
    if (existingWorker) {
      const token = generateWorkerAccessToken({
        _id: existingWorker._id,
        mobileNumber: existingWorker.mobileNumber,
      })

      return res.status(200).json({
        success: true,
        message: 'Existing worker authenticated successfully',
        data: {
          verified: true,
          accountExists: true,
          token,
          tokenType: 'WORKER_ACCESS',
          tokenExpiresIn: '1 hour',
          applicationId: existingWorker.applicationId,
          applicationStatus: existingWorker.applicationStatus,
        },
      })
    }

    // New worker: issue a short-lived registration token.
    const token = generateRegistrationToken(
      verification.mobileNumber
    )

    return res.status(200).json({
      success: true,
      message: 'Mobile number verified successfully',
      data: {
        verified: true,
        accountExists: false,
        token,
        tokenType: 'REGISTRATION',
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
