import mongoose from 'mongoose'
import Worker from '../models/Worker.js'
import WorkerDocument from '../models/WorkerDocument.js'
import VerificationRecord from '../models/VerificationRecord.js'
import {
  VERIFICATION_MATRIX,
  TIER_ORDER,
  EVIDENCE_CLASSIFICATIONS,
  SOURCE_TO_CLASSIFICATION,
} from '../config/verificationMatrix.js'
import { recordAuditEvent } from './auditLog.service.js'
import { createWorkerNotification } from './notification.service.js'

const createHttpError = (message, statusCode, details = null) => {
  const error = new Error(message)
  error.statusCode = statusCode
  if (details) error.details = details
  return error
}

const VALID_ADMIN_ROLES = ['SENIOR_REVIEWER', 'COMPLIANCE_LEAD']

const validateAdminActor = (actor) => {
  if (!actor?.id || !mongoose.isValidObjectId(actor.id)) {
    throw createHttpError('Authenticated administrator is required', 401)
  }
  if (!VALID_ADMIN_ROLES.includes(actor.role)) {
    throw createHttpError('You are not authorized to perform verification actions', 403)
  }
}

const computeTierEligibility = ({ worker, documents, records }) => {
  const approvedDocTypes = new Set(
    documents
      .filter((d) => d.reviewStatus === 'APPROVED')
      .map((d) => d.documentType)
  )

  const now = Date.now()
  const activeVerifiedTypes = new Set(
    records
      .filter(
        (r) =>
          r.status === 'VERIFIED' &&
          !r.revalidationRequired &&
          (!r.expiresAt || new Date(r.expiresAt).getTime() > now)
      )
      .map((r) => r.verificationType)
  )

  const currentTierIndex = TIER_ORDER.indexOf(worker.verificationTier || 'TIER_0')
  const result = {}

  for (const tierKey of ['TIER_1', 'TIER_2', 'TIER_3']) {
    const spec = VERIFICATION_MATRIX[tierKey]
    const missing = []

    const targetIndex = TIER_ORDER.indexOf(tierKey)
    if (currentTierIndex >= targetIndex) {
      missing.push(`Worker is already at ${worker.verificationTier}`)
    } else if (worker.verificationTier !== spec.requiredPreviousTier) {
      missing.push(`Worker must first hold ${spec.requiredPreviousTier}`)
    }

    if (worker.applicationStatus !== spec.requiredApplicationStatus) {
      missing.push(`Application status must be ${spec.requiredApplicationStatus}`)
    }

    for (const docType of spec.requiredApprovedDocuments) {
      if (!approvedDocTypes.has(docType)) {
        missing.push(`Approved ${docType} document is required`)
      }
    }

    for (const verType of spec.requiredVerificationTypes) {
      if (!activeVerifiedTypes.has(verType)) {
        missing.push(`Verified ${verType} record is required`)
      }
    }

    result[tierKey] = {
      tier: tierKey,
      label: spec.label,
      eligible: missing.length === 0,
      missingRequirements: missing,
      authorisedRoles: spec.authorisedRoles,
    }
  }

  return result
}

const recordVerificationEvidence = async ({
  workerId,
  verificationType,
  targetTier,
  status,
  sourceType,
  sourceReference,
  decisionReason,
  documentId = null,
  actor,
  req = null,
}) => {
  validateAdminActor(actor)

  if (!mongoose.isValidObjectId(workerId)) {
    throw createHttpError('Invalid worker ID', 400)
  }

  if (
    (targetTier === 'TIER_3' || verificationType === 'POLICE_BACKGROUND_CHECK') &&
    actor.role !== 'COMPLIANCE_LEAD'
  ) {
    throw createHttpError(
      'Only a Compliance Lead can record Tier 3 or police background verification evidence',
      403
    )
  }

  const session = await mongoose.startSession()
  let createdRecord = null

  try {
    await session.withTransaction(async () => {
      const worker = await Worker.findById(workerId)
        .select('_id applicationId applicationStatus verificationTier')
        .session(session)
        .lean()

      if (!worker) {
        throw createHttpError('Worker application not found', 404)
      }

      const evidenceReferences = []
      if (documentId) {
        const doc = await WorkerDocument.findOne({
          _id: documentId,
          workerId: worker._id,
        })
          .select('_id documentType reviewStatus')
          .session(session)
          .lean()

        if (!doc) {
          throw createHttpError('Referenced worker document was not found', 404)
        }

        evidenceReferences.push({
          evidenceType: doc.documentType,
          documentId: doc._id,
          referenceLabel: `${doc.documentType} (${doc.reviewStatus})`,
        })
      }

      const spec = VERIFICATION_MATRIX[targetTier]
      const reviewedAt = new Date()
      const expiresAt =
        status === 'VERIFIED' && spec?.validityDays
          ? new Date(reviewedAt.getTime() + spec.validityDays * 24 * 60 * 60 * 1000)
          : null

      const evidenceClassification =
        SOURCE_TO_CLASSIFICATION[sourceType] || 'REVIEWED_EVIDENCE'

      const [record] = await VerificationRecord.create(
        [
          {
            workerId: worker._id,
            applicationId: worker.applicationId,
            verificationType,
            targetTier,
            status,
            evidenceReferences,
            provenance: {
              sourceType,
              sourceReference,
              evidenceClassification,
              recordedAt: reviewedAt,
            },
            reviewedBy: {
              adminId: new mongoose.Types.ObjectId(actor.id),
              name: actor.name,
              role: actor.role,
            },
            reviewedAt,
            decisionReason: decisionReason.trim(),
            expiresAt,
            humanReviewHistory: [
              {
                action: 'INITIAL_RECORD',
                actorId: new mongoose.Types.ObjectId(actor.id),
                actorName: actor.name,
                actorRole: actor.role,
                outcome: status,
                note: decisionReason.trim(),
                recordedAt: reviewedAt,
              },
            ],
          },
        ],
        { session }
      )

      await recordAuditEvent({
        actor,
        action: 'VERIFICATION_RECORD_ADDED',
        targetType: 'WORKER',
        targetId: worker._id.toString(),
        targetReference: worker.applicationId,
        summary: `Recorded ${verificationType} (${status}) for ${targetTier}`,
        outcome: 'SUCCESS',
        metadata: {
          recordId: record._id.toString(),
          verificationType,
          targetTier,
          verificationStatus: status,
          sourceType,
        },
        req,
        session,
      })

      createdRecord = record
    })

    return createdRecord
  } finally {
    await session.endSession()
  }
}

const transitionWorkerVerificationTier = async ({
  workerId,
  targetTier,
  reason,
  actor,
  req = null,
}) => {
  validateAdminActor(actor)

  if (!mongoose.isValidObjectId(workerId)) {
    throw createHttpError('Invalid worker ID', 400)
  }

  const spec = VERIFICATION_MATRIX[targetTier]
  if (!spec || targetTier === 'TIER_0') {
    throw createHttpError('Invalid target verification tier', 400)
  }

  if (!spec.authorisedRoles.includes(actor.role)) {
    throw createHttpError(
      `Only ${spec.authorisedRoles.join(' or ')} can grant ${targetTier}`,
      403
    )
  }

  const session = await mongoose.startSession()
  let result = null

  try {
    await session.withTransaction(async () => {
      const worker = await Worker.findById(workerId)
        .select('_id applicationId applicationStatus verificationTier passStatus')
        .session(session)
        .lean()

      if (!worker) {
        throw createHttpError('Worker application not found', 404)
      }

      const [documents, records] = await Promise.all([
        WorkerDocument.find({ workerId: worker._id })
          .select('documentType reviewStatus')
          .session(session)
          .lean(),
        VerificationRecord.find({ workerId: worker._id })
          .select('verificationType status revalidationRequired expiresAt')
          .session(session)
          .lean(),
      ])

      const eligibility = computeTierEligibility({ worker, documents, records })
      const tierCheck = eligibility[targetTier]

      if (!tierCheck?.eligible) {
        throw createHttpError(
          `Worker is not eligible for ${targetTier}: ${tierCheck.missingRequirements.join('; ')}`,
          409,
          tierCheck.missingRequirements
        )
      }

      const previousTier = worker.verificationTier

      const updatedWorker = await Worker.findOneAndUpdate(
        {
          _id: worker._id,
          verificationTier: previousTier,
          applicationStatus: 'APPROVED',
        },
        {
          $set: { verificationTier: targetTier },
        },
        { new: true, runValidators: true, session }
      ).select('applicationId verificationTier passStatus')

      if (!updatedWorker) {
        throw createHttpError(
          'Verification tier changed concurrently. Please refresh and try again.',
          409
        )
      }

      await recordAuditEvent({
        actor,
        action: 'VERIFICATION_TIER_CHANGED',
        targetType: 'WORKER',
        targetId: worker._id.toString(),
        targetReference: worker.applicationId,
        summary: `Updated verification tier from ${previousTier} to ${targetTier}`,
        outcome: 'SUCCESS',
        metadata: {
          previousTier,
          newTier: targetTier,
        },
        req,
        session,
      })

      await createWorkerNotification({
        workerId: worker._id,
        applicationId: worker.applicationId,
        eventKey: `TIER:${targetTier}:${Date.now()}`,
        category: 'VERIFICATION',
        title: `Verification Updated to ${spec.label}`,
        message: `Your WORKCRED verification tier is now ${targetTier.replace('_', ' ')} (${spec.label}).`,
        session,
      })

      result = {
        workerId: worker._id.toString(),
        applicationId: worker.applicationId,
        previousTier,
        newTier: targetTier,
        passStatus: updatedWorker.passStatus,
      }
    })

    return result
  } finally {
    await session.endSession()
  }
}

const escalateVerificationRecord = async ({
  recordId,
  reason,
  actor,
  req = null,
}) => {
  validateAdminActor(actor)
  if (!mongoose.isValidObjectId(recordId)) {
    throw createHttpError('Invalid verification record ID', 400)
  }

  const session = await mongoose.startSession()
  let updated = null

  try {
    await session.withTransaction(async () => {
      const record = await VerificationRecord.findById(recordId).session(session)
      if (!record) {
        throw createHttpError('Verification record was not found', 404)
      }

      if (record.status === 'ESCALATED') {
        throw createHttpError('Verification record is already escalated', 409)
      }

      const now = new Date()
      const previousStatus = record.status

      updated = await VerificationRecord.findOneAndUpdate(
        { _id: record._id, status: previousStatus },
        {
          $set: {
            status: 'ESCALATED',
            revalidationRequired: true,
            revalidationReason: reason.trim(),
            'escalationDetails.escalatedBy': {
              adminId: new mongoose.Types.ObjectId(actor.id),
              name: actor.name,
              role: actor.role,
            },
            'escalationDetails.escalatedAt': now,
            'escalationDetails.escalationReason': reason.trim(),
          },
          $push: {
            humanReviewHistory: {
              action: 'ESCALATED',
              actorId: new mongoose.Types.ObjectId(actor.id),
              actorName: actor.name,
              actorRole: actor.role,
              outcome: 'ESCALATED',
              note: reason.trim(),
              recordedAt: now,
            },
          },
        },
        { new: true, runValidators: true, session }
      )

      await recordAuditEvent({
        actor,
        action: 'VERIFICATION_ESCALATED',
        targetType: 'WORKER',
        targetId: record.workerId.toString(),
        targetReference: record.applicationId,
        summary: `Verification record (${record.verificationType}) escalated for compliance review`,
        outcome: 'SUCCESS',
        metadata: {
          recordId: record._id.toString(),
          previousStatus,
          newStatus: 'ESCALATED',
        },
        req,
        session,
      })
    })

    return updated
  } finally {
    await session.endSession()
  }
}

const resolveEscalatedVerificationRecord = async ({
  recordId,
  outcome,
  reason,
  actor,
  req = null,
}) => {
  validateAdminActor(actor)
  if (actor.role !== 'COMPLIANCE_LEAD') {
    throw createHttpError(
      'Only a Compliance Lead can resolve an escalated verification record',
      403
    )
  }
  if (!mongoose.isValidObjectId(recordId)) {
    throw createHttpError('Invalid verification record ID', 400)
  }

  const session = await mongoose.startSession()
  let updated = null

  try {
    await session.withTransaction(async () => {
      const record = await VerificationRecord.findById(recordId).session(session)
      if (!record) {
        throw createHttpError('Verification record was not found', 404)
      }

      if (!['ESCALATED', 'NEEDS_HUMAN_REVIEW'].includes(record.status)) {
        throw createHttpError(
          `Only ESCALATED or NEEDS_HUMAN_REVIEW records can be resolved (current: ${record.status})`,
          409
        )
      }

      const now = new Date()
      const spec = VERIFICATION_MATRIX[record.targetTier]
      const expiresAt =
        outcome === 'VERIFIED' && spec?.validityDays
          ? new Date(now.getTime() + spec.validityDays * 24 * 60 * 60 * 1000)
          : record.expiresAt

      updated = await VerificationRecord.findOneAndUpdate(
        { _id: record._id, status: record.status },
        {
          $set: {
            status: outcome,
            revalidationRequired: outcome !== 'VERIFIED',
            revalidationReason: outcome === 'VERIFIED' ? null : reason.trim(),
            expiresAt,
            'escalationDetails.resolvedBy': {
              adminId: new mongoose.Types.ObjectId(actor.id),
              name: actor.name,
              role: actor.role,
            },
            'escalationDetails.resolvedAt': now,
            'escalationDetails.resolutionNote': reason.trim(),
          },
          $push: {
            humanReviewHistory: {
              action: 'COMPLIANCE_RESOLUTION',
              actorId: new mongoose.Types.ObjectId(actor.id),
              actorName: actor.name,
              actorRole: actor.role,
              outcome,
              note: reason.trim(),
              recordedAt: now,
            },
          },
        },
        { new: true, runValidators: true, session }
      )

      await recordAuditEvent({
        actor,
        action: 'VERIFICATION_HUMAN_REVIEWED',
        targetType: 'WORKER',
        targetId: record.workerId.toString(),
        targetReference: record.applicationId,
        summary: `Compliance Lead resolved verification record as ${outcome}`,
        outcome: 'SUCCESS',
        metadata: {
          recordId: record._id.toString(),
          verificationStatus: outcome,
        },
        req,
        session,
      })

      await createWorkerNotification({
        workerId: record.workerId,
        applicationId: record.applicationId,
        eventKey: `VER_RESOLVE:${record._id.toString()}:${now.toISOString()}`,
        category: 'VERIFICATION',
        title: 'Verification Review Updated',
        message: `A verification check (${record.verificationType.replaceAll('_', ' ')}) was reviewed with outcome: ${outcome}.`,
        session,
      })
    })

    return updated
  } finally {
    await session.endSession()
  }
}

const flagVerificationForRevalidation = async ({
  recordId,
  reason,
  actor,
  req = null,
}) => {
  validateAdminActor(actor)
  if (!mongoose.isValidObjectId(recordId)) {
    throw createHttpError('Invalid verification record ID', 400)
  }

  const session = await mongoose.startSession()
  let updated = null

  try {
    await session.withTransaction(async () => {
      const record = await VerificationRecord.findById(recordId).session(session)
      if (!record) {
        throw createHttpError('Verification record was not found', 404)
      }

      const now = new Date()
      updated = await VerificationRecord.findOneAndUpdate(
        { _id: record._id },
        {
          $set: {
            status: 'NEEDS_HUMAN_REVIEW',
            revalidationRequired: true,
            revalidationReason: reason.trim(),
          },
          $push: {
            humanReviewHistory: {
              action: 'REVALIDATION_FLAGGED',
              actorId: new mongoose.Types.ObjectId(actor.id),
              actorName: actor.name,
              actorRole: actor.role,
              outcome: 'NEEDS_HUMAN_REVIEW',
              note: reason.trim(),
              recordedAt: now,
            },
          },
        },
        { new: true, runValidators: true, session }
      )

      await recordAuditEvent({
        actor,
        action: 'VERIFICATION_REVALIDATION_FLAGGED',
        targetType: 'WORKER',
        targetId: record.workerId.toString(),
        targetReference: record.applicationId,
        summary: `Verification record (${record.verificationType}) flagged for revalidation`,
        outcome: 'SUCCESS',
        metadata: {
          recordId: record._id.toString(),
          newStatus: 'NEEDS_HUMAN_REVIEW',
        },
        req,
        session,
      })
    })

    return updated
  } finally {
    await session.endSession()
  }
}

const getAdminVerificationSummary = async (workerId, actor) => {
  validateAdminActor(actor)
  if (!mongoose.isValidObjectId(workerId)) {
    throw createHttpError('Invalid worker ID', 400)
  }

  const worker = await Worker.findById(workerId)
    .select('_id applicationId applicationStatus verificationTier passStatus')
    .lean()

  if (!worker) {
    throw createHttpError('Worker application not found', 404)
  }

  const [documents, records] = await Promise.all([
    WorkerDocument.find({ workerId: worker._id })
      .select('documentType reviewStatus originalFileName uploadedAt')
      .sort({ uploadedAt: -1 })
      .lean(),
    VerificationRecord.find({ workerId: worker._id })
      .sort({ createdAt: -1 })
      .lean(),
  ])

  const eligibility = computeTierEligibility({ worker, documents, records })

  return {
    workerId: worker._id.toString(),
    applicationId: worker.applicationId,
    applicationStatus: worker.applicationStatus,
    currentTier: worker.verificationTier,
    passStatus: worker.passStatus,
    matrix: VERIFICATION_MATRIX,
    classifications: EVIDENCE_CLASSIFICATIONS,
    eligibility,
    records: records.map((r) => ({
      id: r._id.toString(),
      verificationType: r.verificationType,
      targetTier: r.targetTier,
      status: r.status,
      evidenceReferences: r.evidenceReferences || [],
      provenance: r.provenance,
      reviewedBy: {
        name: r.reviewedBy?.name,
        role: r.reviewedBy?.role,
      },
      reviewedAt: r.reviewedAt,
      decisionReason: r.decisionReason,
      expiresAt: r.expiresAt || null,
      revalidationRequired: Boolean(r.revalidationRequired),
      revalidationReason: r.revalidationReason || null,
      escalationDetails: r.escalationDetails || null,
      humanReviewHistory: (r.humanReviewHistory || []).map((h) => ({
        action: h.action,
        actorName: h.actorName,
        actorRole: h.actorRole,
        outcome: h.outcome,
        note: h.note,
        recordedAt: h.recordedAt,
      })),
    })),
  }
}

const getWorkerVerificationProgress = async (workerId, mobileNumber) => {
  const worker = await Worker.findById(workerId)
    .select('_id mobileNumber applicationId applicationStatus verificationTier passStatus')
    .lean()

  if (!worker) {
    throw createHttpError('Worker account was not found', 404)
  }

  if (worker.mobileNumber !== mobileNumber) {
    throw createHttpError('Worker identity verification failed', 403)
  }

  const [documents, records] = await Promise.all([
    WorkerDocument.find({ workerId: worker._id })
      .select('documentType reviewStatus')
      .lean(),
    VerificationRecord.find({ workerId: worker._id })
      .select('verificationType targetTier status provenance.evidenceClassification reviewedAt expiresAt revalidationRequired')
      .sort({ createdAt: -1 })
      .lean(),
  ])

  const eligibility = computeTierEligibility({ worker, documents, records })

  return {
    applicationId: worker.applicationId,
    applicationStatus: worker.applicationStatus,
    currentTier: worker.verificationTier,
    currentTierLabel: VERIFICATION_MATRIX[worker.verificationTier]?.label || 'Registered Profile',
    passStatus: worker.passStatus,
    classifications: EVIDENCE_CLASSIFICATIONS,
    eligibility,
    records: records.map((r) => ({
      id: r._id.toString(),
      verificationType: r.verificationType,
      targetTier: r.targetTier,
      status: r.status,
      evidenceClassification: r.provenance?.evidenceClassification || 'REVIEWED_EVIDENCE',
      reviewedAt: r.reviewedAt,
      expiresAt: r.expiresAt || null,
      revalidationRequired: Boolean(r.revalidationRequired),
    })),
  }
}

export {
  recordVerificationEvidence,
  transitionWorkerVerificationTier,
  escalateVerificationRecord,
  resolveEscalatedVerificationRecord,
  flagVerificationForRevalidation,
  getAdminVerificationSummary,
  getWorkerVerificationProgress,
  computeTierEligibility,
}
