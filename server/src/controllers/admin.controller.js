import {
  authenticateAdmin,
} from '../services/admin.service.js'

import {
  generateAdminAccessToken,
} from '../services/token.service.js'

import {
  getAdminOverview,
} from '../services/adminOverview.service.js'

import {
  getAdminProviders,
  getAdminProviderById,
  getAdminReviewQueue,
} from '../services/adminProvider.service.js'

import {
  getAuditLogs,
  recordAuditEvent,
} from '../services/auditLog.service.js'


// ============================================
// ADMIN LOGIN
// ============================================
const loginAdmin = async (req, res, next) => {
  try {
    const { email, password } = req.validatedBody

    const admin = await authenticateAdmin(email, password)

    // Record successful Admin login.
    await recordAuditEvent({
      actor: admin,
      action: 'ADMIN_LOGIN_SUCCESS',
      targetType: 'ADMIN',
      targetId: admin.id,
      targetReference: admin.id,
      summary: 'Administrator signed in successfully',
      outcome: 'SUCCESS',
      metadata: {
        role: admin.role,
      },
      req,
    })

    const token = generateAdminAccessToken(admin)

    return res.status(200).json({
      success: true,
      message: 'Admin login successful',
      data: {
        admin,
        token,
        tokenExpiresIn: '1 hour',
      },
    })
  } catch (error) {
    next(error)
  }
}

// ============================================
// GET AUTHENTICATED ADMIN PROFILE
// ============================================

const getAdminProfile = async (req, res) => {
  return res.status(200).json({
    success: true,
    message: 'Admin profile retrieved successfully',
    data: {
      admin: req.admin,
    },
  })
}

const getAdminOverviewData = async (req, res, next) => {
  try {
    const overview = await getAdminOverview()

    return res.status(200).json({
      success: true,
      message: 'Admin overview retrieved successfully',
      data: overview,
    })
  } catch (error) {
    next(error)
  }
}

// ============================================
// ADMIN PROVIDER DIRECTORY
// ============================================

const getAdminProvidersData = async (req, res, next) => {
  try {
    const providers = await getAdminProviders(req.validatedQuery)

    return res.status(200).json({
      success: true,
      message: 'Provider directory retrieved successfully',
      data: providers,
    })
  } catch (error) {
    next(error)
  }
}

const getAdminReviewQueueData = async (req, res, next) => {
  try {
    const reviewQueue = await getAdminReviewQueue(req.validatedQuery)

    return res.status(200).json({
      success: true,
      message: 'Admin review queue retrieved successfully',
      data: reviewQueue,
    })
  } catch (error) {
    next(error)
  }
}


// ============================================
// ADMIN PROVIDER DETAILS
// ============================================

const getAdminProviderDetails = async (req, res, next) => {
  try {
    const provider = await getAdminProviderById(req.params.id)

    if (!provider) {
      return res.status(404).json({
        success: false,
        message: 'Provider not found',
      })
    }


    // Record the administrator's provider detail access.
    await recordAuditEvent({
      actor: req.admin,
      action: 'PROVIDER_DETAILS_VIEWED',
      targetType: 'WORKER',
      targetId: provider.id,
      targetReference: provider.applicationId,
      summary: 'Administrator viewed provider details',
      outcome: 'SUCCESS',
      metadata: {
        applicationStatus: provider.application?.status,
        verificationTier: provider.verification?.tier,
      },
      req,
    })


    return res.status(200).json({
      success: true,
      message: 'Provider details retrieved successfully',
      data: {
        provider,
      },
    })
  } catch (error) {
    next(error)
  }
}


 
// ============================================
// ADMIN AUDIT LOGS
// ============================================

const getAdminAuditLogsData = async (req, res, next) => {
  try {
    const auditLogs = await getAuditLogs(req.validatedQuery)

    return res.status(200).json({
      success: true,
      message: 'Audit logs retrieved successfully',
      data: auditLogs,
    })
  } catch (error) {
    next(error)
  }
}


export {
  loginAdmin,
  getAdminProfile,
  getAdminOverviewData,
  getAdminProvidersData,
  getAdminProviderDetails,
  getAdminAuditLogsData,
  getAdminReviewQueueData,
}

