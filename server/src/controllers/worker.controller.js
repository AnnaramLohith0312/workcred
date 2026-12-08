
import {
  createWorker,
  getWorkerById,
  submitWorkerApplication,
} from '../services/worker.service.js'

import {
  generateWorkerAccessToken,
} from '../services/token.service.js'

// Register a worker using the verified mobile identity.
const registerWorker = async (req, res, next) => {
  try {
    const workerData = {
      ...req.validatedBody,
      mobileNumber: req.auth.mobileNumber,
    }

    const worker = await createWorker(workerData)

    // Issue account access only after successful worker creation.
    const accessToken = generateWorkerAccessToken({
      _id: worker.id,
      mobileNumber: worker.mobileNumber,
    })

    return res.status(201).json({
      success: true,
      message: 'Worker application created successfully',
      data: {
        ...worker,
        accessToken,
        tokenType: 'Bearer',
        tokenExpiresIn: '1 hour',
      },
    })
  } catch (error) {
    next(error)
  }
}

// Retrieve the authenticated worker's own profile.
const getMyWorkerProfile = async (req, res, next) => {
  try {
    const worker = await getWorkerById(req.auth.workerId)

    // Additional identity binding check.
    if (worker.mobileNumber !== req.auth.mobileNumber) {
      return res.status(403).json({
        success: false,
        message: 'Worker identity verification failed',
      })
    }

    return res.status(200).json({
      success: true,
      message: 'Worker profile retrieved successfully',
      data: worker,
    })
  } catch (error) {
    next(error)
  }
}

// Submit the authenticated worker's application for review.
const submitMyWorkerApplication = async (req, res, next) => {
  try {
    const worker = await submitWorkerApplication(
      req.auth.workerId,
      req.auth.mobileNumber
    )

    return res.status(200).json({
      success: true,
      message: 'Your application has been submitted successfully',
      data: {
        applicationId: worker.applicationId,
        fullName: worker.fullName,
        applicationStatus: worker.applicationStatus,
        applicationSubmittedAt: worker.applicationSubmittedAt,
        verificationTier: worker.verificationTier,
        passStatus: worker.passStatus,
      },
    })
  } catch (error) {
    next(error)
  }
}

export {
  registerWorker,
  getMyWorkerProfile,
  submitMyWorkerApplication,
}
