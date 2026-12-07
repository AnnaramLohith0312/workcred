
import { randomBytes } from 'node:crypto'
import Worker from '../models/Worker.js'

const generateApplicationId = () => {
  const year = new Date().getFullYear()
  const uniqueCode = randomBytes(4).toString('hex').toUpperCase()

  return `WC-${year}-${uniqueCode}`
}

const createWorker = async (workerData) => {
  try {
    // Check for an existing worker with this mobile number.
    const existingWorker = await Worker.findOne({
      mobileNumber: workerData.mobileNumber,
    }).select('_id')

    if (existingWorker) {
      const error = new Error(
        'A worker account with this mobile number already exists'
      )
      error.statusCode = 409
      throw error
    }

    // Normalize optional email.
    const normalizedData = {
      ...workerData,
      email: workerData.email || null,
    }

    // Create the worker application.
    const worker = await Worker.create({
      ...normalizedData,
      applicationId: generateApplicationId(),
      applicationStatus: 'DRAFT',
      verificationTier: 'TIER_0',
      passStatus: 'NOT_ISSUED',
    })

    // Return only safe fields. Do not expose private addresses.
    return {
      id: worker._id,
      applicationId: worker.applicationId,
      fullName: worker.fullName,
      mobileNumber: worker.mobileNumber,
      applicationStatus: worker.applicationStatus,
      verificationTier: worker.verificationTier,
      passStatus: worker.passStatus,
      createdAt: worker.createdAt,
    }
  } catch (error) {
    // Handle duplicate-key errors from MongoDB.
    if (error.code === 11000) {
      const duplicateField = Object.keys(
        error.keyPattern || {}
      )[0]

      const message =
        duplicateField === 'mobileNumber'
          ? 'A worker account with this mobile number already exists'
          : 'A duplicate application record was detected'

      const duplicateError = new Error(message)
      duplicateError.statusCode = 409
      throw duplicateError
    }

    throw error
  }
}

export { createWorker }
