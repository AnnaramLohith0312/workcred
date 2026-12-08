
import { randomBytes } from 'node:crypto'
import Worker from '../models/Worker.js'

// ============================================
// APPLICATION ID GENERATOR
// ============================================

const generateApplicationId = () => {
  const year = new Date().getFullYear()
  const uniqueCode = randomBytes(4).toString('hex').toUpperCase()

  return `WC-${year}-${uniqueCode}`
}

// ============================================
// APPLICATION READINESS VALIDATION
// ============================================

const validateApplicationReadiness = (worker) => {
  const errors = []

  const currentYear = new Date().getFullYear()
  const minimumBirthYear = 1940
  const maximumBirthYear = currentYear - 18

  // 1. Full name validation
  if (
    typeof worker.fullName !== 'string' ||
    worker.fullName.trim().length < 2
  ) {
    errors.push('Full name is required')
  }

  // 2. Year of birth validation
  if (
    !Number.isInteger(worker.yearOfBirth) ||
    worker.yearOfBirth < minimumBirthYear ||
    worker.yearOfBirth > maximumBirthYear
  ) {
    errors.push('A valid year of birth is required. Worker must be at least 18 years old')
  }

  // 3. Work affiliation validation
  if (
    !['INDEPENDENT', 'AGENCY_LINKED'].includes(
      worker.workAffiliation
    )
  ) {
    errors.push('Please select a valid work affiliation')
  }

  // 4. Primary trade validation
  const allowedTrades = [
    'electrician',
    'plumber',
    'ac',
    'carpenter',
    'painter',
    'cleaning',
    'beauty',
  ]

  if (!allowedTrades.includes(worker.primaryTrade)) {
    errors.push('Please select a valid primary trade')
  }

  // 5. Skills validation
  if (
    !Array.isArray(worker.skills) ||
    worker.skills.length === 0 ||
    !worker.skills.some(
      (skill) =>
        typeof skill === 'string' &&
        skill.trim().length > 0
    )
  ) {
    errors.push('Please add at least one professional skill')
  }

  // 6. Experience validation
  if (
    typeof worker.yearsOfExperience !== 'number' ||
    !Number.isFinite(worker.yearsOfExperience) ||
    worker.yearsOfExperience < 0 ||
    worker.yearsOfExperience > 70
  ) {
    errors.push('Please provide valid years of experience')
  }

  // 7. Working locality validation
  if (
    typeof worker.workingLocality !== 'string' ||
    worker.workingLocality.trim().length === 0
  ) {
    errors.push('Working locality is required')
  }

  // 8. Mandatory identity and document review consent
  if (worker.consent?.identityDocumentReview !== true) {
    errors.push('Identity and document review consent is required')
  }

  // Return all validation errors together.
  if (errors.length > 0) {
    const error = new Error(
      'Please complete your application before submitting it'
    )

    error.statusCode = 400
    error.details = errors

    throw error
  }
}

// ============================================
// CREATE WORKER
// ============================================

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

      // Record the initial application lifecycle event.
      applicationStatusHistory: [
        {
          previousStatus: null,
          newStatus: 'DRAFT',
          changedByType: 'SYSTEM',
          reason: 'Worker application created',
          changedAt: new Date(),
        },
      ],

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

// ============================================
// GET WORKER PROFILE
// ============================================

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
      'applicationStatusHistory',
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

// ============================================
// SUBMIT WORKER APPLICATION
// ============================================

const submitWorkerApplication = async (
  workerId,
  mobileNumber
) => {

  // Step 1: Retrieve the authenticated worker's DRAFT application.
  // Consent is explicitly selected because it is required
  // for application readiness validation.

  const existingWorker = await Worker.findOne({
    _id: workerId,
    mobileNumber,
    applicationStatus: 'DRAFT',
  }).select(
    [
      'applicationId',
      'fullName',
      'yearOfBirth',
      'workAffiliation',
      'primaryTrade',
      'skills',
      'yearsOfExperience',
      'workingLocality',
      'applicationStatus',
      'consent',
    ].join(' ')
  )

  // Step 2: Check whether the worker exists and owns the account.
  if (!existingWorker) {
    const workerAccount = await Worker.findById(workerId)
      .select('mobileNumber applicationStatus')

    if (!workerAccount) {
      const error = new Error('Worker account was not found')
      error.statusCode = 404

      throw error
    }

    if (workerAccount.mobileNumber !== mobileNumber) {
      const error = new Error('Worker identity verification failed')
      error.statusCode = 403

      throw error
    }

    const error = new Error(
      `Application cannot be submitted because its current status is ${workerAccount.applicationStatus}`
    )

    error.statusCode = 409

    throw error
  }

  // Step 3: Validate whether the worker has completed
  // all mandatory application fields.
  validateApplicationReadiness(existingWorker)

  // Step 4: Generate the submission timestamp on the server.
  const submittedAt = new Date()

  // Step 5: Atomically update the application.
  // The DRAFT condition prevents duplicate submissions
  // and protects against concurrent submission requests.

  const worker = await Worker.findOneAndUpdate(
    {
      _id: workerId,
      mobileNumber,
      applicationStatus: 'DRAFT',
    },
    {
      $set: {
        applicationStatus: 'SUBMITTED',
        applicationSubmittedAt: submittedAt,
      },

      $push: {
        applicationStatusHistory: {
          previousStatus: 'DRAFT',
          newStatus: 'SUBMITTED',
          changedByType: 'WORKER',
          reason: 'Worker submitted the application',
          changedAt: submittedAt,
        },
      },
    },
    {
      new: true,
      runValidators: true,
    }
  ).select(
    [
      'applicationId',
      'fullName',
      'mobileNumber',
      'applicationStatus',
      'applicationSubmittedAt',
      'applicationStatusHistory',
      'verificationTier',
      'passStatus',
      'createdAt',
      'updatedAt',
    ].join(' ')
  )

  // Step 6: Handle a failed conditional update.
  // This can happen if another request changed the status
  // after the initial profile validation.

  if (!worker) {
    const latestWorker = await Worker.findById(workerId)
      .select('mobileNumber applicationStatus')

    if (!latestWorker) {
      const error = new Error('Worker account was not found')
      error.statusCode = 404

      throw error
    }

    if (latestWorker.mobileNumber !== mobileNumber) {
      const error = new Error('Worker identity verification failed')
      error.statusCode = 403

      throw error
    }

    const error = new Error(
      `Application cannot be submitted because its current status is ${latestWorker.applicationStatus}`
    )

    error.statusCode = 409

    throw error
  }

  // Step 7: Return the successfully submitted application.
  return worker
}

// ============================================
// EXPORT SERVICES
// ============================================

export {
  createWorker,
  getWorkerById,
  submitWorkerApplication,
}
