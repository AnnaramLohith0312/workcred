
import { randomBytes } from 'node:crypto'
import Worker from '../models/Worker.js'
import WorkerDocument from '../models/WorkerDocument.js'
import { createWorkerNotification } from './notification.service.js'
import { validateWorkerTradeAndSkills } from './taxonomy.service.js'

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

    // Validate trade & skills against active structured taxonomy.
    const validatedTaxonomy = await validateWorkerTradeAndSkills({
      primaryTrade: workerData.primaryTrade,
      skills: workerData.skills,
    })

    // Normalize optional email and prepare consent data.
    const normalizedData = {
      ...workerData,
      primaryTrade: validatedTaxonomy.primaryTrade,
      skills: validatedTaxonomy.skills,
      skillIds: validatedTaxonomy.skillIds,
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
// GET WORKER PROFILE (WITH DASHBOARD SUMMARY)
// ============================================

const toSafeWorkerDocumentSummary = (doc) => ({
  id: doc._id?.toString?.() || doc.id,
  documentType: doc.documentType,
  originalFileName: doc.originalFileName,
  mimeType: doc.mimeType,
  fileSize: doc.fileSize,
  reviewStatus: doc.reviewStatus,
  reviewNote: doc.reviewNote || null,
  reviewedAt: doc.reviewedAt || null,
  uploadedAt: doc.uploadedAt,
})

const computeProfileCompletion = (worker, documents) => {
  const hasIdentityDocument = documents.some(
    (doc) =>
      doc.documentType === 'IDENTITY_PROOF' &&
      ['PENDING', 'UNDER_REVIEW', 'APPROVED'].includes(doc.reviewStatus)
  )

  const checks = [
    {
      key: 'fullName',
      label: 'Full name',
      done: typeof worker.fullName === 'string' && worker.fullName.trim().length >= 2,
    },
    {
      key: 'yearOfBirth',
      label: 'Year of birth',
      done: Number.isInteger(worker.yearOfBirth),
    },
    {
      key: 'workAffiliation',
      label: 'Work affiliation',
      done: ['INDEPENDENT', 'AGENCY_LINKED'].includes(worker.workAffiliation),
    },
    {
      key: 'primaryTrade',
      label: 'Primary trade',
      done: typeof worker.primaryTrade === 'string' && worker.primaryTrade.length > 0,
    },
    {
      key: 'skills',
      label: 'Professional skills',
      done: Array.isArray(worker.skills) && worker.skills.length > 0,
    },
    {
      key: 'yearsOfExperience',
      label: 'Years of experience',
      done: typeof worker.yearsOfExperience === 'number' && Number.isFinite(worker.yearsOfExperience),
    },
    {
      key: 'workingLocality',
      label: 'Working locality',
      done: typeof worker.workingLocality === 'string' && worker.workingLocality.trim().length > 0,
    },
    {
      key: 'identityDocument',
      label: 'Identity document upload',
      done: hasIdentityDocument,
    },
  ]

  const completedSteps = checks.filter((item) => item.done).length
  const totalSteps = checks.length
  const percentage = Math.round((completedSteps / totalSteps) * 100)
  const missingItems = checks.filter((item) => !item.done).map((item) => item.label)

  return {
    percentage,
    completedSteps,
    totalSteps,
    missingItems,
  }
}

const getWorkerById = async (
  workerId,
  { historyPage = 1, historyLimit = 5 } = {}
) => {
  const worker = await Worker.findById(workerId)
    .select(
      [
        'applicationId',
        'fullName',
        'yearOfBirth',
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
    .lean()

  if (!worker) {
    const error = new Error('Worker account was not found')
    error.statusCode = 404

    throw error
  }

  const rawDocuments = await WorkerDocument.find({
    workerId: worker._id,
  })
    .select(
      'documentType originalFileName mimeType fileSize reviewStatus reviewNote reviewedAt uploadedAt'
    )
    .sort({ uploadedAt: -1 })
    .lean()

  const documents = rawDocuments.map(toSafeWorkerDocumentSummary)

  const documentCounts = {
    total: documents.length,
    pending: documents.filter((d) => d.reviewStatus === 'PENDING').length,
    underReview: documents.filter((d) => d.reviewStatus === 'UNDER_REVIEW').length,
    approved: documents.filter((d) => d.reviewStatus === 'APPROVED').length,
    rejected: documents.filter((d) => d.reviewStatus === 'REJECTED').length,
    reuploadRequired: documents.filter((d) => d.reviewStatus === 'REUPLOAD_REQUIRED').length,
  }

  // Paginate application status history newest-first
  const safePage = Math.max(1, Number.parseInt(historyPage, 10) || 1)
  const safeLimit = Math.min(50, Math.max(1, Number.parseInt(historyLimit, 10) || 5))

  const sortedHistory = Array.isArray(worker.applicationStatusHistory)
    ? [...worker.applicationStatusHistory].sort(
        (a, b) => new Date(b.changedAt || 0) - new Date(a.changedAt || 0)
      )
    : []

  const toWorkerTimelineEvent = (entry) => {
    const status = entry.newStatus
    const prev = entry.previousStatus

    if (status === 'DRAFT') {
      return {
        eventType: 'APPLICATION_CREATED',
        title: 'Application Draft Created',
        description: 'Your WORKCRED profile draft was created.',
      }
    }
    if (status === 'SUBMITTED' && prev === 'ACTION_NEEDED') {
      return {
        eventType: 'CORRECTION_SUBMITTED',
        title: 'Corrections Resubmitted',
        description: 'Your updated details and documents were resubmitted for review.',
      }
    }
    if (status === 'SUBMITTED') {
      return {
        eventType: 'APPLICATION_SUBMITTED',
        title: 'Application Submitted',
        description: 'Your application was submitted and received by WORKCRED.',
      }
    }
    if (status === 'AUTO_CHECKED') {
      return {
        eventType: 'APPLICATION_RECEIVED',
        title: 'Application Received & Checked',
        description: 'Initial automated checks were completed on your submission.',
      }
    }
    if (status === 'IN_REVIEW') {
      return {
        eventType: 'REVIEW_STARTED',
        title: 'Review Started',
        description: 'An authorised reviewer has started reviewing your application.',
      }
    }
    if (status === 'ACTION_NEEDED') {
      return {
        eventType: 'CORRECTION_REQUESTED',
        title: 'Correction Requested',
        description: entry.reason || 'Additional information or document update is requested.',
      }
    }
    if (status === 'APPROVED') {
      return {
        eventType: 'APPLICATION_DECISION',
        title: 'Application Approved',
        description: 'Your application has been approved. Verification and Pass issuance remain separate steps.',
      }
    }
    if (status === 'REJECTED') {
      return {
        eventType: 'APPLICATION_DECISION',
        title: 'Application Not Approved',
        description: entry.reason || 'Your application was not approved.',
      }
    }
    if (status === 'ESCALATED') {
      return {
        eventType: 'APPLICATION_DECISION',
        title: 'Additional Review Required',
        description: 'Your application has been routed for compliance review.',
      }
    }
    return {
      eventType: 'STATUS_UPDATE',
      title: status ? status.replaceAll('_', ' ') : 'Status Update',
      description: 'Application status updated.',
    }
  }

  const enrichedEvents = sortedHistory.map((entry) => {
    const mapped = toWorkerTimelineEvent(entry)
    return {
      id: entry._id?.toString?.() || `${entry.newStatus}-${entry.changedAt}`,
      eventType: mapped.eventType,
      title: mapped.title,
      description: mapped.description,
      previousStatus: entry.previousStatus || null,
      newStatus: entry.newStatus,
      changedAt: entry.changedAt,
    }
  })

  if (worker.passStatus === 'ACTIVE' && worker.passId) {
    enrichedEvents.unshift({
      id: `PASS_ISSUED-${worker.passId}`,
      eventType: 'PASS_ISSUED',
      title: 'WORKCRED Pass Issued',
      description: `Your WORKCRED Pass (${worker.passId}) is active.`,
      previousStatus: null,
      newStatus: 'ACTIVE',
      changedAt: worker.updatedAt || worker.createdAt,
    })
  }

  if (worker.verificationTier && worker.verificationTier !== 'TIER_0') {
    enrichedEvents.push({
      id: `VERIFICATION-${worker.verificationTier}`,
      eventType: 'VERIFICATION_PROGRESS',
      title: `Verification Updated (${worker.verificationTier.replace('_', ' ')})`,
      description: 'Your verification tier reflects completed verification checks.',
      previousStatus: null,
      newStatus: worker.verificationTier,
      changedAt: worker.updatedAt || worker.createdAt,
    })
  }

  const totalRecords = enrichedEvents.length
  const totalPages = Math.max(1, Math.ceil(totalRecords / safeLimit))
  const startIndex = (safePage - 1) * safeLimit
  const timelineItems = enrichedEvents.slice(startIndex, startIndex + safeLimit)

  // Derive outstanding correction requests from application status and documents
  const latestActionNeeded =
    worker.applicationStatus === 'ACTION_NEEDED'
      ? sortedHistory.find((entry) => entry.newStatus === 'ACTION_NEEDED') || null
      : null

  const documentCorrections = documents
    .filter((doc) => doc.reviewStatus === 'REUPLOAD_REQUIRED')
    .map((doc) => ({
      documentId: doc.id,
      documentType: doc.documentType,
      originalFileName: doc.originalFileName,
      reason: doc.reviewNote || 'Please upload a clearer replacement document.',
      reviewedAt: doc.reviewedAt,
    }))

  const correctionRequests = {
    hasOutstanding:
      worker.applicationStatus === 'ACTION_NEEDED' ||
      documentCorrections.length > 0,
    applicationReason: latestActionNeeded?.reason || null,
    requestedAt: latestActionNeeded?.changedAt || null,
    documentCorrections,
  }

  const profileCompletion = computeProfileCompletion(worker, documents)

  return {
    ...worker,
    documents,
    documentSummary: documentCounts,
    profileCompletion,
    correctionRequests,
    timeline: {
      items: timelineItems,
      pagination: {
        currentPage: safePage,
        pageSize: safeLimit,
        totalRecords,
        totalPages,
        hasNextPage: safePage < totalPages,
        hasPreviousPage: safePage > 1,
      },
    },
  }
}
// ============================================
// UPDATE WORKER DRAFT PROFILE
// ============================================

const updateWorkerDraftProfile = async (
  workerId,
  mobileNumber,
  profileData
) => {
  // Explicit allowlist: only these fields can be updated.
  const allowedFields = [
    'fullName',
    'email',
    'yearOfBirth',
    'preferredLanguage',
    'workAffiliation',
    'primaryTrade',
    'skills',
    'yearsOfExperience',
    'workSummary',
    'workingLocality',
    'permanentAddress',
  ]

  const updateData = {}

  for (const field of allowedFields) {
    if (Object.prototype.hasOwnProperty.call(profileData, field)) {
      updateData[field] = profileData[field]
    }
  }

  // Normalize an empty email to null.
  if (updateData.email === '') {
    updateData.email = null
  }

  if (Object.keys(updateData).length === 0) {
    const error = new Error('No valid profile fields were provided')
    error.statusCode = 400
    throw error
  }

  if (updateData.primaryTrade || updateData.skills) {
    const existingForTaxonomy = await Worker.findById(workerId)
      .select('primaryTrade skills')
      .lean()
    const targetTrade = updateData.primaryTrade || existingForTaxonomy?.primaryTrade
    const targetSkills = updateData.skills || existingForTaxonomy?.skills
    if (targetTrade && Array.isArray(targetSkills) && targetSkills.length > 0) {
      const validated = await validateWorkerTradeAndSkills({
        primaryTrade: targetTrade,
        skills: targetSkills,
      })
      updateData.primaryTrade = validated.primaryTrade
      updateData.skills = validated.skills
      updateData.skillIds = validated.skillIds
    }
  }

  // Atomic update: the worker must own a DRAFT or ACTION_NEEDED application.
  const worker = await Worker.findOneAndUpdate(
    {
      _id: workerId,
      mobileNumber,
      applicationStatus: { $in: ['DRAFT', 'ACTION_NEEDED'] },
    },
    {
      $set: updateData,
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
      'email',
      'yearOfBirth',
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
      'createdAt',
      'updatedAt',
    ].join(' ')
  )

  if (worker) {
    return worker
  }

  // Determine why the conditional update failed.
  const existingWorker = await Worker.findById(workerId)
    .select('mobileNumber applicationStatus')

  if (!existingWorker) {
    const error = new Error('Worker account was not found')
    error.statusCode = 404
    throw error
  }

  if (existingWorker.mobileNumber !== mobileNumber) {
    const error = new Error('Worker identity verification failed')
    error.statusCode = 403
    throw error
  }

  const error = new Error(
    `Profile cannot be updated because the application status is ${existingWorker.applicationStatus}`
  )

  error.statusCode = 409
  throw error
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

  // Step 3b: Ensure at least one active identity proof document
  // has been uploaded before submission.
  const hasIdentityDocument = await WorkerDocument.exists({
    workerId,
    documentType: 'IDENTITY_PROOF',
    reviewStatus: {
      $in: ['PENDING', 'UNDER_REVIEW', 'APPROVED'],
    },
  })

  if (!hasIdentityDocument) {
    const error = new Error(
      'An identity document must be uploaded before submitting your application'
    )
    error.statusCode = 400
    throw error
  }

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

  // Step 7: Create worker notification (respecting statusAlerts consent) and return.
  await createWorkerNotification({
    workerId,
    applicationId: worker.applicationId,
    eventKey: `SUBMITTED:${submittedAt.toISOString()}`,
    category: 'APPLICATION_STATUS',
    title: 'Application Submitted',
    message: `Your application (${worker.applicationId}) has been received for review.`,
  })

  return worker
}

// ============================================
// EXPORT SERVICES
// ============================================

export {
  createWorker,
  getWorkerById,
  updateWorkerDraftProfile,
  submitWorkerApplication,
  validateApplicationReadiness,
}
