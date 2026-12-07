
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

    // Normalize optional email and prepare consent data.
    const normalizedData = {
      ...workerData,
      email: workerData.email || null,

      // Store consent with a server-generated timestamp
      // and a fixed version of the consent wording.
      consent: {
        identityDocumentReview:
          workerData.consent.identityDocumentReview,

        selectiveDisclosurePass:
          workerData.consent.selectiveDisclosurePass,

        statusAlerts:
          workerData.consent.statusAlerts,

        language:
          workerData.consent.language,

        consentVersion: 'WORKCRED_CONSENT_V1',

        recordedAt: new Date(),
      },
    }

    // Create the worker application.
    const worker = await Worker.create({
      ...normalizedData,
      applicationId: generateApplicationId(),
      applicationStatus: 'DRAFT',
      verificationTier: 'TIER_0',
      passStatus: 'NOT_ISSUED',
    })

    // Return only safe fields.
    // Do not expose private addresses or consent details.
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


const getWorkerById = async (workerId) => {
  const worker = await Worker.findById(workerId).select(
    [
      'applicationId',
      'fullName',
      'mobileNumber',
      'email',
      'preferredLanguage',
      'workAffiliation',
      'primaryTrade',
      'skills',
      'yearsOfExperience',
      'workSummary',
      'workingLocality',
      'applicationStatus',
      'applicationSubmittedAt',
      'verificationTier',
      'passStatus',
      'passId',
      'createdAt',
      'updatedAt',
    ].join(' ')
  )

  if (!worker) {
    const error = new Error('Worker account was not found')
    error.statusCode = 404
    throw error
  }

  return worker
}


export {
  createWorker,
  getWorkerById,}
