
import mongoose from 'mongoose'
import Worker from '../models/Worker.js'
import WorkerDocument from '../models/WorkerDocument.js'
import AuditLog from '../models/AuditLog.js'

// ============================================
// ADMIN PROVIDER DIRECTORY SERVICE
// ============================================

const maskMobileNumber = (mobileNumber) => {
  if (!mobileNumber) return null

  const digits = String(mobileNumber).replace(/\D/g, '')

  if (digits.length < 4) return '****'

  return `${'*'.repeat(Math.max(0, digits.length - 4))}${digits.slice(-4)}`
}

const escapeRegex = (value) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

const getAdminProviders = async (filters) => {
  const {
    page = 1,
    limit = 10,
    search,
    applicationStatus,
    primaryTrade,
    verificationTier,
    passStatus,
  } = filters

  // Build MongoDB filters only from validated query parameters.
  const mongoFilter = {}

  if (applicationStatus) {
    mongoFilter.applicationStatus = applicationStatus
  }

  if (primaryTrade) {
    mongoFilter.primaryTrade = primaryTrade
  }

  if (verificationTier) {
    mongoFilter.verificationTier = verificationTier
  }

  if (passStatus) {
    mongoFilter.passStatus = passStatus
  }

  // Search by provider name, application ID or mobile number.
  if (search) {
    const safeSearch = escapeRegex(search.trim())

    mongoFilter.$or = [
      { fullName: { $regex: safeSearch, $options: 'i' } },
      { applicationId: { $regex: safeSearch, $options: 'i' } },
      { mobileNumber: { $regex: safeSearch } },
    ]
  }

  const skip = (page - 1) * limit

  // Retrieve records and total count concurrently.
  const [workers, totalRecords] = await Promise.all([
    Worker.find(mongoFilter)
      .select([
        'applicationId',
        'fullName',
        'mobileNumber',
        'primaryTrade',
        'workingLocality',
        'workAffiliation',
        'applicationStatus',
        'verificationTier',
        'passStatus',
        'createdAt',
        'applicationSubmittedAt',
      ].join(' '))
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),

    Worker.countDocuments(mongoFilter),
  ])

  const providers = workers.map((worker) => ({
    id: worker._id.toString(),
    applicationId: worker.applicationId || null,
    fullName: worker.fullName,
    mobileNumberMasked: maskMobileNumber(worker.mobileNumber),
    primaryTrade: worker.primaryTrade || null,
    workingLocality: worker.workingLocality || null,
    workAffiliation: worker.workAffiliation,
    applicationStatus: worker.applicationStatus,
    verificationTier: worker.verificationTier,
    passStatus: worker.passStatus,
    createdAt: worker.createdAt,
    applicationSubmittedAt: worker.applicationSubmittedAt || null,
  }))

  const totalPages = Math.ceil(totalRecords / limit)

  return {
    providers,
    pagination: {
      currentPage: page,
      pageSize: limit,
      totalRecords,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1 && totalRecords > 0,
    },
    filters: {
      search: search || '',
      applicationStatus: applicationStatus || null,
      primaryTrade: primaryTrade || null,
      verificationTier: verificationTier || null,
      passStatus: passStatus || null,
    },
    generatedAt: new Date().toISOString(),
  }
}

// ============================================
// ADMIN PROVIDER DETAIL SERVICE
// ============================================

const getAdminProviderById = async (providerId) => {
  const worker = await Worker.findById(providerId)
    .select([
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
      'consent',
      'applicationStatus',
      'applicationSubmittedAt',
      'applicationStatusHistory',
      'verificationTier',
      'passStatus',
      'passId',
      'createdAt',
      'updatedAt',
    ].join(' '))
    .lean()

  if (!worker) {
    return null
  }

  return {
    id: worker._id.toString(),
    applicationId: worker.applicationId || null,

    personalInformation: {
      fullName: worker.fullName,
      yearOfBirth: worker.yearOfBirth || null,
      mobileNumberMasked: maskMobileNumber(worker.mobileNumber),
      email: worker.email || null,
      preferredLanguage: worker.preferredLanguage,
    },

    professionalInformation: {
      workAffiliation: worker.workAffiliation,
      primaryTrade: worker.primaryTrade || null,
      skills: worker.skills || [],
      yearsOfExperience: worker.yearsOfExperience,
      workSummary: worker.workSummary || null,
      workingLocality: worker.workingLocality || null,
    },

    consent: worker.consent || null,

    application: {
      status: worker.applicationStatus,
      submittedAt: worker.applicationSubmittedAt || null,
      createdAt: worker.createdAt,
      updatedAt: worker.updatedAt,

      // Complete application status transition history.
      statusHistory: (worker.applicationStatusHistory || []).map((entry) => ({
        id: entry._id?.toString() || null,
        previousStatus: entry.previousStatus || null,
        newStatus: entry.newStatus,
        changedByType: entry.changedByType,
        adminName: entry.adminName || null,
        adminRole: entry.adminRole || null,
        reason: entry.reason || null,
        changedAt: entry.changedAt,
      })),
    },

    verification: {
      tier: worker.verificationTier,
    },

    workcredPass: {
      status: worker.passStatus,
      passId: worker.passId || null,
    },

    documents: {
      available: false,
      message: 'Document upload and storage are not yet implemented.',
    },
  }
}

// ============================================
// ADMIN REVIEW QUEUE SERVICE
// ============================================

const REVIEW_QUEUE_STATUSES = [
  'SUBMITTED',
  'AUTO_CHECKED',
  'IN_REVIEW',
  'ACTION_NEEDED',
  'ESCALATED',
]

const SORT_MAP = {
  submittedAt_asc: { applicationSubmittedAt: 1, createdAt: 1, _id: 1 },
  submittedAt_desc: { applicationSubmittedAt: -1, createdAt: -1, _id: -1 },
  createdAt_desc: { createdAt: -1, _id: -1 },
  createdAt_asc: { createdAt: 1, _id: 1 },
}

const getAdminReviewQueue = async (filters, actor = null) => {
  const {
    page = 1,
    limit = 10,
    search,
    applicationStatus,
    primaryTrade,
    verificationTier,
    submittedFrom,
    submittedTo,
    pendingDocumentsOnly,
    sortBy = 'submittedAt_asc',
  } = filters

  // Only applications eligible for administrator review or awaiting correction.
  const mongoFilter = {
    applicationStatus: applicationStatus
      ? applicationStatus
      : { $in: REVIEW_QUEUE_STATUSES },
  }

  if (primaryTrade) {
    mongoFilter.primaryTrade = primaryTrade
  }

  if (verificationTier) {
    mongoFilter.verificationTier = verificationTier
  }

  if (submittedFrom || submittedTo) {
    mongoFilter.applicationSubmittedAt = {}
    if (submittedFrom) {
      mongoFilter.applicationSubmittedAt.$gte = new Date(submittedFrom)
    }
    if (submittedTo) {
      const endDate = new Date(submittedTo)
      endDate.setHours(23, 59, 59, 999)
      mongoFilter.applicationSubmittedAt.$lte = endDate
    }
  }

  if (pendingDocumentsOnly === 'true') {
    const workerIdsWithPendingDocs = await WorkerDocument.distinct('workerId', {
      reviewStatus: { $in: ['PENDING', 'UNDER_REVIEW'] },
    })
    mongoFilter._id = { $in: workerIdsWithPendingDocs }
  }

  // Search only by permitted worker fields or application ID.
  if (search) {
    const safeSearch = escapeRegex(search.trim())

    mongoFilter.$or = [
      { fullName: { $regex: safeSearch, $options: 'i' } },
      { applicationId: { $regex: safeSearch, $options: 'i' } },
      { workingLocality: { $regex: safeSearch, $options: 'i' } },
    ]
  }

  const skip = (page - 1) * limit
  const sortSpec = SORT_MAP[sortBy] || SORT_MAP.submittedAt_asc

  const [
    workers,
    totalRecords,
    statusCounts,
    pendingDocumentReviews,
    myRecordedActions,
  ] = await Promise.all([
    Worker.find(mongoFilter)
      .select([
        'applicationId',
        'fullName',
        'primaryTrade',
        'workingLocality',
        'workAffiliation',
        'applicationStatus',
        'verificationTier',
        'passStatus',
        'createdAt',
        'applicationSubmittedAt',
      ].join(' '))
      .sort(sortSpec)
      .skip(skip)
      .limit(limit)
      .lean(),

    Worker.countDocuments(mongoFilter),

    Worker.aggregate([
      {
        $match: {
          applicationStatus: { $in: REVIEW_QUEUE_STATUSES },
        },
      },
      {
        $group: {
          _id: '$applicationStatus',
          count: { $sum: 1 },
        },
      },
    ]),

    WorkerDocument.countDocuments({
      reviewStatus: { $in: ['PENDING', 'UNDER_REVIEW'] },
    }),

    actor?.id && mongoose.isValidObjectId(actor.id)
      ? AuditLog.countDocuments({
          'actor.adminId': new mongoose.Types.ObjectId(actor.id),
          action: {
            $in: [
              'APPLICATION_STATUS_CHANGED',
              'CORRECTION_REQUESTED',
              'APPLICATION_ESCALATED',
              'DOCUMENT_REVIEWED',
            ],
          },
        })
      : Promise.resolve(0),
  ])

  const workerIds = workers.map((w) => w._id)
  const pendingDocsByWorker =
    workerIds.length > 0
      ? await WorkerDocument.aggregate([
          {
            $match: {
              workerId: { $in: workerIds },
              reviewStatus: { $in: ['PENDING', 'UNDER_REVIEW'] },
            },
          },
          {
            $group: {
              _id: '$workerId',
              count: { $sum: 1 },
            },
          },
        ])
      : []

  const pendingDocMap = new Map(
    pendingDocsByWorker.map((entry) => [entry._id.toString(), entry.count])
  )

  const providers = workers.map((worker) => {
    const id = worker._id.toString()
    const isEscalated = worker.applicationStatus === 'ESCALATED'
    const isActionNeeded = worker.applicationStatus === 'ACTION_NEEDED'
    const canResolve = isActionNeeded
      ? false
      : isEscalated
        ? actor?.role === 'COMPLIANCE_LEAD'
        : ['SENIOR_REVIEWER', 'COMPLIANCE_LEAD'].includes(actor?.role)

    return {
      id,
      applicationId: worker.applicationId || null,
      fullName: worker.fullName,
      primaryTrade: worker.primaryTrade || null,
      workingLocality: worker.workingLocality || null,
      workAffiliation: worker.workAffiliation,
      applicationStatus: worker.applicationStatus,
      verificationTier: worker.verificationTier,
      passStatus: worker.passStatus,
      createdAt: worker.createdAt,
      applicationSubmittedAt: worker.applicationSubmittedAt || null,
      pendingDocumentsCount: pendingDocMap.get(id) || 0,
      canResolve,
    }
  })

  const totalPages = Math.ceil(totalRecords / limit)

  const counts = Object.fromEntries(
    REVIEW_QUEUE_STATUSES.map((status) => [status, 0])
  )

  statusCounts.forEach((item) => {
    counts[item._id] = item.count
  })

  return {
    providers,
    statusCounts: counts,
    workload: {
      pendingDocumentReviews,
      myRecordedActions,
      totalQueueItems: Object.values(counts).reduce((sum, v) => sum + v, 0),
    },
    pagination: {
      currentPage: page,
      pageSize: limit,
      totalRecords,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1 && totalRecords > 0,
    },
    filters: {
      search: search || '',
      applicationStatus: applicationStatus || null,
      primaryTrade: primaryTrade || null,
      verificationTier: verificationTier || null,
      submittedFrom: submittedFrom || null,
      submittedTo: submittedTo || null,
      pendingDocumentsOnly: pendingDocumentsOnly === 'true',
      sortBy,
    },
    generatedAt: new Date().toISOString(),
  }
}

// ============================================
// EXPORT SERVICE FUNCTIONS
// ============================================

export {
  getAdminProviders,
  getAdminProviderById,
  getAdminReviewQueue,
}
