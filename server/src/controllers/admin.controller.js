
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
  decideApplication,
} from '../services/applicationDecision.service.js'

import {
  getAdminProviders,
  getAdminProviderById,
  getAdminReviewQueue,
} from '../services/adminProvider.service.js'

import {
  getAuditLogs,
  recordAuditEvent,
} from '../services/auditLog.service.js'
import {
  listAgenciesForAdmin,
  verifyAgencyByAdmin,
} from '../services/agency.service.js'
import {
  listVerifierOrgsForAdmin,
  updateVerifierOrgStatusByAdmin,
} from '../services/verifier.service.js'

import {
  getWorkerDocumentsForAdmin,
  getAdminDocumentPreview,
  reviewWorkerDocument,
} from '../services/document.service.js'

import {
  getAdminVerificationSummary,
  recordVerificationEvidence,
  transitionWorkerVerificationTier,
  escalateVerificationRecord,
  resolveEscalatedVerificationRecord,
  flagVerificationForRevalidation,
} from '../services/verification.service.js'

import {
  getAdminPassSummary,
  issueWorkcredPass,
  transitionPassStatus,
} from '../services/pass.service.js'

import {
  upsertTradeTaxonomy,
  migrateWorkerSkillRecords,
} from '../services/taxonomy.service.js'

import {
  getAdminProviderWorkLogs,
  adminReviewWorkLog,
} from '../services/workLog.service.js'


// ============================================
// ADMIN LOGIN
// ============================================

const loginAdmin = async (req, res, next) => {
  try {
    const { email, password } = req.validatedBody

    const admin = await authenticateAdmin(email, password)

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


// ============================================
// ADMIN OVERVIEW
// ============================================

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


// ============================================
// ADMIN REVIEW QUEUE
// ============================================

const getAdminReviewQueueData = async (req, res, next) => {
  try {
    const reviewQueue = await getAdminReviewQueue(
      req.validatedQuery,
      req.admin
    )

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
// ADMIN APPLICATION DECISION
// ============================================

const decideAdminApplication = async (req, res, next) => {
  try {
    const result = await decideApplication({
      workerId: req.params.id,
      decision: req.validatedBody.decision,
      reason: req.validatedBody.reason,
      correctionCategory: req.validatedBody.correctionCategory,
      affectedField: req.validatedBody.affectedField,
      affectedDocumentType: req.validatedBody.affectedDocumentType,
      internalNote: req.validatedBody.internalNote,
      actor: req.admin,
      req,
    })

    return res.status(200).json({
      success: true,
      message: 'Application decision recorded successfully',
      data: result,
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


// ============================================
// ADMIN: GET PROVIDER DOCUMENTS
// ============================================

const getAdminProviderDocuments = async (req, res, next) => {
  try {
    const documents = await getWorkerDocumentsForAdmin({
      workerId: req.params.id,
      actor: req.admin,
    })

    return res.status(200).json({
      success: true,
      message: 'Provider documents retrieved successfully',
      data: documents,
    })
  } catch (error) {
    next(error)
  }
}


// ============================================
// ADMIN: PREVIEW PROVIDER DOCUMENT
// ============================================

const getAdminDocumentPreviewData = async (req, res, next) => {
  try {
    const preview = await getAdminDocumentPreview({
      documentId: req.params.documentId,
      actor: req.admin,
      req,
    })

    return res.status(200).json({
      success: true,
      message: 'Secure document preview generated successfully',
      data: preview,
    })
  } catch (error) {
    next(error)
  }
}


// ============================================
// ADMIN: REVIEW PROVIDER DOCUMENT
// ============================================

const reviewAdminDocument = async (req, res, next) => {
  try {
    const result = await reviewWorkerDocument({
      documentId: req.params.documentId,
      decision: req.validatedBody.decision,
      reason: req.validatedBody.reason,
      actor: req.admin,
      req,
    })

    return res.status(200).json({
      success: true,
      message: 'Document review recorded successfully',
      data: {
        document: result,
      },
    })
  } catch (error) {
    next(error)
  }
}


// ============================================
// EXPORT CONTROLLERS
// ============================================

const getAdminProviderVerification = async (req, res, next) => {
  try {
    const summary = await getAdminVerificationSummary(req.params.id, req.admin)
    return res.status(200).json({
      success: true,
      message: 'Verification summary retrieved successfully',
      data: summary,
    })
  } catch (error) {
    next(error)
  }
}

const addAdminVerificationRecord = async (req, res, next) => {
  try {
    const record = await recordVerificationEvidence({
      workerId: req.params.id,
      ...req.validatedBody,
      actor: req.admin,
      req,
    })
    return res.status(201).json({
      success: true,
      message: 'Verification record added successfully',
      data: { record },
    })
  } catch (error) {
    next(error)
  }
}

const updateAdminVerificationTier = async (req, res, next) => {
  try {
    const result = await transitionWorkerVerificationTier({
      workerId: req.params.id,
      targetTier: req.validatedBody.targetTier,
      reason: req.validatedBody.reason,
      actor: req.admin,
      req,
    })
    return res.status(200).json({
      success: true,
      message: 'Verification tier updated successfully',
      data: result,
    })
  } catch (error) {
    next(error)
  }
}

const escalateAdminVerificationRecord = async (req, res, next) => {
  try {
    const record = await escalateVerificationRecord({
      recordId: req.params.recordId,
      reason: req.validatedBody.reason,
      actor: req.admin,
      req,
    })
    return res.status(200).json({
      success: true,
      message: 'Verification record escalated for compliance review',
      data: { record },
    })
  } catch (error) {
    next(error)
  }
}

const resolveAdminVerificationRecord = async (req, res, next) => {
  try {
    const record = await resolveEscalatedVerificationRecord({
      recordId: req.params.recordId,
      outcome: req.validatedBody.outcome,
      reason: req.validatedBody.reason,
      actor: req.admin,
      req,
    })
    return res.status(200).json({
      success: true,
      message: 'Escalated verification record resolved',
      data: { record },
    })
  } catch (error) {
    next(error)
  }
}

const revalidateAdminVerificationRecord = async (req, res, next) => {
  try {
    const record = await flagVerificationForRevalidation({
      recordId: req.params.recordId,
      reason: req.validatedBody.reason,
      actor: req.admin,
      req,
    })
    return res.status(200).json({
      success: true,
      message: 'Verification record flagged for revalidation',
      data: { record },
    })
  } catch (error) {
    next(error)
  }
}

const getAdminProviderPass = async (req, res, next) => {
  try {
    const summary = await getAdminPassSummary(req.params.id, req.admin)
    return res.status(200).json({
      success: true,
      message: 'WORKCRED Pass summary retrieved successfully',
      data: summary,
    })
  } catch (error) {
    next(error)
  }
}

const issueAdminProviderPass = async (req, res, next) => {
  try {
    const pass = await issueWorkcredPass({
      workerId: req.params.id,
      reason: req.validatedBody.reason,
      validityDays: req.validatedBody.validityDays,
      actor: req.admin,
      req,
    })
    return res.status(201).json({
      success: true,
      message: 'WORKCRED Pass issued successfully',
      data: { pass },
    })
  } catch (error) {
    next(error)
  }
}

const transitionAdminProviderPass = async (req, res, next) => {
  try {
    const pass = await transitionPassStatus({
      workerId: req.params.id,
      action: req.validatedBody.action,
      reason: req.validatedBody.reason,
      validityDays: req.validatedBody.validityDays,
      actor: req.admin,
      req,
    })
    return res.status(200).json({
      success: true,
      message: 'WORKCRED Pass status updated successfully',
      data: { pass },
    })
  } catch (error) {
    next(error)
  }
}

const upsertAdminTaxonomy = async (req, res, next) => {
  try {
    const trade = await upsertTradeTaxonomy(req.validatedBody)
    return res.status(200).json({
      success: true,
      message: 'Trade taxonomy saved successfully',
      data: { trade },
    })
  } catch (error) {
    next(error)
  }
}

const migrateAdminWorkerSkills = async (req, res, next) => {
  try {
    const summary = await migrateWorkerSkillRecords()
    return res.status(200).json({
      success: true,
      message: 'Worker skill taxonomy migration completed',
      data: summary,
    })
  } catch (error) {
    next(error)
  }
}

const getAdminWorkLogsForProvider = async (req, res, next) => {
  try {
    const data = await getAdminProviderWorkLogs(req.params.id, req.admin)
    return res.status(200).json({
      success: true,
      message: 'Provider work logs retrieved successfully',
      data,
    })
  } catch (error) {
    next(error)
  }
}

const reviewAdminProviderWorkLog = async (req, res, next) => {
  try {
    const workLog = await adminReviewWorkLog({
      workLogId: req.params.workLogId,
      reviewStatus: req.validatedBody.reviewStatus,
      note: req.validatedBody.note,
      actor: req.admin,
      req,
    })
    return res.status(200).json({
      success: true,
      message: 'Work log review recorded successfully',
      data: { workLog },
    })
  } catch (error) {
    next(error)
  }
}

const getAdminAgencies = async (req, res, next) => {
  try {
    const agencies = await listAgenciesForAdmin(req.query.status || null)
    return res.status(200).json({
      success: true,
      message: 'Agencies retrieved successfully',
      data: { agencies },
    })
  } catch (error) {
    next(error)
  }
}

const verifyAdminAgency = async (req, res, next) => {
  try {
    const agency = await verifyAgencyByAdmin({
      agencyId: req.params.agencyId,
      verificationStatus: req.validatedBody.verificationStatus,
      reason: req.validatedBody.reason,
      actor: req.admin,
      req,
    })
    return res.status(200).json({
      success: true,
      message: 'Agency verification status updated successfully',
      data: { agency },
    })
  } catch (error) {
    next(error)
  }
}

const getAdminVerifierOrgs = async (req, res, next) => {
  try {
    const verifiers = await listVerifierOrgsForAdmin(req.query.status || null)
    return res.status(200).json({
      success: true,
      message: 'Verifier organisations retrieved successfully',
      data: { verifiers },
    })
  } catch (error) {
    next(error)
  }
}

const updateAdminVerifierOrgStatus = async (req, res, next) => {
  try {
    const verifier = await updateVerifierOrgStatusByAdmin({
      orgId: req.params.orgId,
      status: req.validatedBody.status,
      reason: req.validatedBody.reason,
      actor: req.admin,
      req,
    })
    return res.status(200).json({
      success: true,
      message: 'Verifier organisation status updated successfully',
      data: { verifier },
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
  decideAdminApplication,

  // Document management
  getAdminProviderDocuments,
  getAdminDocumentPreviewData,
  reviewAdminDocument,

  // Verification workflow
  getAdminProviderVerification,
  addAdminVerificationRecord,
  updateAdminVerificationTier,
  escalateAdminVerificationRecord,
  resolveAdminVerificationRecord,
  revalidateAdminVerificationRecord,

  // WORKCRED Pass lifecycle
  getAdminProviderPass,
  issueAdminProviderPass,
  transitionAdminProviderPass,

  // Trade & Skill Taxonomy
  upsertAdminTaxonomy,
  migrateAdminWorkerSkills,

  // Work-Log Review
  getAdminWorkLogsForProvider,
  reviewAdminProviderWorkLog,

  // Agency Verification
  getAdminAgencies,
  verifyAdminAgency,

  // Verifier Organisation Management
  getAdminVerifierOrgs,
  updateAdminVerifierOrgStatus,
}
