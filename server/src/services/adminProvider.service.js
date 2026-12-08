
import Worker from '../models/Worker.js'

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
  'ESCALATED',
]

const getAdminReviewQueue = async (filters) => {
  const {
    page = 1,
    limit = 10,
    search,
    applicationStatus,
    primaryTrade,
  } = filters

  // Only applications eligible for administrator review.
  const mongoFilter = {
    applicationStatus: applicationStatus
      ? applicationStatus
      : { $in: REVIEW_QUEUE_STATUSES },
  }

  if (primaryTrade) {
    mongoFilter.primaryTrade = primaryTrade
  }

  // Search only by provider name or application ID.
  if (search) {
    const safeSearch = escapeRegex(search.trim())

    mongoFilter.$or = [
      { fullName: { $regex: safeSearch, $options: 'i' } },
      { applicationId: { $regex: safeSearch, $options: 'i' } },
    ]
  }

  const skip = (page - 1) * limit

  const [workers, totalRecords, statusCounts] = await Promise.all([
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
      .sort({ applicationSubmittedAt: 1, createdAt: 1, _id: 1 })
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
  ])

  const providers = workers.map((worker) => ({
    id: worker._id.toString(),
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
  }))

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
    },
    generatedAt: new Date().toISOString(),
  }
}


export {
  getAdminProviders,
  getAdminProviderById,
  getAdminReviewQueue,
}
