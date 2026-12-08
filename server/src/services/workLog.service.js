import mongoose from 'mongoose'
import Worker from '../models/Worker.js'
import WorkerDocument from '../models/WorkerDocument.js'
import WorkLog from '../models/WorkLog.js'
import { validateWorkerTradeAndSkills } from './taxonomy.service.js'
import { recordAuditEvent } from './auditLog.service.js'

const VALID_ADMIN_ROLES = ['SENIOR_REVIEWER', 'COMPLIANCE_LEAD']

const createHttpError = (message, statusCode) => {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

const toSafeWorkLog = (log) => ({
  id: log._id?.toString?.() || log.id,
  applicationId: log.applicationId,
  workTitle: log.workTitle,
  workDescription: log.workDescription,
  trade: log.trade,
  skills: log.skills || [],
  skillIds: log.skillIds || [],
  completionDate: log.completionDate,
  locality: log.locality,
  evidenceAttachments: (log.evidenceAttachments || []).map((a) => ({
    documentId: a.documentId?.toString?.() || a.documentId,
    label: a.label,
    attachedAt: a.attachedAt,
  })),
  evidenceLevel: log.evidenceLevel,
  attestationStatus: log.attestationStatus,
  provenance: {
    sourceType: log.provenance?.sourceType || 'WORKER_SELF_DECLARED',
    attestedByLabel: log.provenance?.attestedByLabel || null,
    recordedAt: log.provenance?.recordedAt || log.createdAt,
  },
  adminReviewStatus: log.adminReviewStatus,
  attestation: log.attestation?.outcome
    ? {
        attestorType: log.attestation.attestorType || null,
        attestorName: log.attestation.attestorName || null,
        attestorOrg: log.attestation.attestorOrg || null,
        maskedAttestorMobile: log.attestation.maskedAttestorMobile || null,
        outcome: log.attestation.outcome || null,
        remarks: log.attestation.remarks || null,
        requestedAt: log.attestation.requestedAt || null,
        attestedAt: log.attestation.attestedAt || null,
      }
    : null,
  agencyAttestation: log.agencyAttestation?.outcome
    ? {
        agencyId: log.agencyAttestation.agencyId?.toString?.() || log.agencyAttestation.agencyId || null,
        agencyCode: log.agencyAttestation.agencyCode || null,
        agencyName: log.agencyAttestation.agencyName || null,
        signedByName: log.agencyAttestation.signedByName || null,
        signedByRole: log.agencyAttestation.signedByRole || null,
        evidenceReference: log.agencyAttestation.evidenceReference || null,
        outcome: log.agencyAttestation.outcome || null,
        remarks: log.agencyAttestation.remarks || null,
        attestedAt: log.agencyAttestation.attestedAt || null,
        revokedAt: log.agencyAttestation.revokedAt || null,
        revocationReason: log.agencyAttestation.revocationReason || null,
        history: (log.agencyAttestation.history || []).map((h) => ({
          action: h.action,
          agencyName: h.agencyName,
          signedByName: h.signedByName,
          evidenceReference: h.evidenceReference || null,
          reason: h.reason,
          previousEvidenceLevel: h.previousEvidenceLevel,
          newEvidenceLevel: h.newEvidenceLevel,
          recordedAt: h.recordedAt,
        })),
      }
    : null,
  updateHistory: (log.updateHistory || []).map((h) => ({
    action: h.action,
    changedFields: h.changedFields || [],
    previousEvidenceLevel: h.previousEvidenceLevel || null,
    newEvidenceLevel: h.newEvidenceLevel,
    note: h.note || null,
    changedByType: h.changedByType,
    changedAt: h.changedAt,
  })),
  createdAt: log.createdAt,
  updatedAt: log.updatedAt,
})

const resolveOwnedEvidenceAttachments = async (workerId, documentIds = []) => {
  if (!Array.isArray(documentIds) || documentIds.length === 0) return []

  const uniqueIds = [...new Set(documentIds.map(String))]
  const docs = await WorkerDocument.find({
    _id: { $in: uniqueIds },
    workerId,
  })
    .select('_id documentType originalFileName')
    .lean()

  if (docs.length !== uniqueIds.length) {
    throw createHttpError(
      'One or more attached evidence documents were not found or do not belong to you',
      403
    )
  }

  const now = new Date()
  return docs.map((d) => ({
    documentId: d._id,
    label: `${d.documentType}: ${d.originalFileName}`,
    attachedAt: now,
  }))
}

const createWorkerWorkLog = async (workerId, mobileNumber, payload) => {
  const worker = await Worker.findById(workerId)
    .select('_id mobileNumber applicationId')
    .lean()

  if (!worker) {
    throw createHttpError('Worker account was not found', 404)
  }
  if (worker.mobileNumber !== mobileNumber) {
    throw createHttpError('Worker identity verification failed', 403)
  }

  const completionDate = new Date(payload.completionDate)
  if (Number.isNaN(completionDate.getTime()) || completionDate > new Date()) {
    throw createHttpError('Completion date must be a valid date in the past or today', 400)
  }

  const validatedTaxonomy = await validateWorkerTradeAndSkills({
    primaryTrade: payload.trade,
    skills: payload.skills,
  })

  const evidenceAttachments = await resolveOwnedEvidenceAttachments(
    workerId,
    payload.evidenceDocumentIds
  )

  const now = new Date()

  // New self-recorded work logs ALWAYS start at L1.
  const created = await WorkLog.create({
    workerId: worker._id,
    applicationId: worker.applicationId || 'DRAFT',
    workTitle: payload.workTitle.trim(),
    workDescription: payload.workDescription.trim(),
    trade: validatedTaxonomy.primaryTrade,
    skills: validatedTaxonomy.skills,
    skillIds: validatedTaxonomy.skillIds,
    completionDate,
    locality: payload.locality.trim(),
    evidenceAttachments,
    evidenceLevel: 'L1',
    attestationStatus: 'SELF_RECORDED',
    provenance: {
      sourceType: 'WORKER_SELF_DECLARED',
      attestedByLabel: null,
      recordedAt: now,
    },
    adminReviewStatus: 'NOT_REVIEWED',
    updateHistory: [
      {
        action: 'CREATED',
        changedFields: ['workTitle', 'workDescription', 'trade', 'skills', 'completionDate', 'locality'],
        previousEvidenceLevel: null,
        newEvidenceLevel: 'L1',
        note: 'Self-recorded work log created at L1',
        changedByType: 'WORKER',
        changedAt: now,
      },
    ],
  })

  return toSafeWorkLog(created)
}

const updateWorkerWorkLog = async (workerId, mobileNumber, workLogId, payload) => {
  if (!mongoose.isValidObjectId(workLogId)) {
    throw createHttpError('Invalid work log ID', 400)
  }

  const worker = await Worker.findById(workerId).select('_id mobileNumber').lean()
  if (!worker) throw createHttpError('Worker account was not found', 404)
  if (worker.mobileNumber !== mobileNumber) {
    throw createHttpError('Worker identity verification failed', 403)
  }

  const existing = await WorkLog.findOne({ _id: workLogId, workerId })
  if (!existing) {
    throw createHttpError('Work log was not found', 404)
  }

  if (existing.evidenceLevel !== 'L1') {
    throw createHttpError(
      `Attested work logs (${existing.evidenceLevel}) cannot be edited by the worker`,
      409
    )
  }

  const updateFields = {}
  const changedFields = []

  if (payload.workTitle !== undefined) {
    updateFields.workTitle = payload.workTitle.trim()
    changedFields.push('workTitle')
  }
  if (payload.workDescription !== undefined) {
    updateFields.workDescription = payload.workDescription.trim()
    changedFields.push('workDescription')
  }
  if (payload.locality !== undefined) {
    updateFields.locality = payload.locality.trim()
    changedFields.push('locality')
  }
  if (payload.completionDate !== undefined) {
    const dt = new Date(payload.completionDate)
    if (Number.isNaN(dt.getTime()) || dt > new Date()) {
      throw createHttpError('Completion date must be a valid date in the past or today', 400)
    }
    updateFields.completionDate = dt
    changedFields.push('completionDate')
  }
  if (payload.trade !== undefined || payload.skills !== undefined) {
    const validated = await validateWorkerTradeAndSkills({
      primaryTrade: payload.trade || existing.trade,
      skills: payload.skills || existing.skills,
    })
    updateFields.trade = validated.primaryTrade
    updateFields.skills = validated.skills
    updateFields.skillIds = validated.skillIds
    changedFields.push('trade', 'skills')
  }
  if (payload.evidenceDocumentIds !== undefined) {
    updateFields.evidenceAttachments = await resolveOwnedEvidenceAttachments(
      workerId,
      payload.evidenceDocumentIds
    )
    changedFields.push('evidenceAttachments')
  }

  const updated = await WorkLog.findOneAndUpdate(
    { _id: existing._id, workerId, evidenceLevel: 'L1' },
    {
      $set: updateFields,
      $push: {
        updateHistory: {
          action: 'UPDATED',
          changedFields: [...new Set(changedFields)],
          previousEvidenceLevel: existing.evidenceLevel,
          newEvidenceLevel: existing.evidenceLevel,
          note: 'Worker updated self-recorded work log',
          changedByType: 'WORKER',
          changedAt: new Date(),
        },
      },
    },
    { new: true, runValidators: true }
  ).lean()

  if (!updated) {
    throw createHttpError('Work log could not be updated', 409)
  }

  return toSafeWorkLog(updated)
}

const getWorkerWorkLogs = async (
  workerId,
  mobileNumber,
  { page = 1, limit = 10 } = {}
) => {
  const worker = await Worker.findById(workerId).select('_id mobileNumber').lean()
  if (!worker) throw createHttpError('Worker account was not found', 404)
  if (worker.mobileNumber !== mobileNumber) {
    throw createHttpError('Worker identity verification failed', 403)
  }

  const safePage = Math.max(1, Number.parseInt(page, 10) || 1)
  const safeLimit = Math.min(50, Math.max(1, Number.parseInt(limit, 10) || 10))
  const skip = (safePage - 1) * safeLimit

  const [logs, totalRecords, levelCounts] = await Promise.all([
    WorkLog.find({ workerId })
      .sort({ completionDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    WorkLog.countDocuments({ workerId }),
    WorkLog.aggregate([
      { $match: { workerId: new mongoose.Types.ObjectId(workerId) } },
      { $group: { _id: '$evidenceLevel', count: { $sum: 1 } } },
    ]),
  ])

  const counts = { L1: 0, L2: 0, L3: 0 }
  for (const item of levelCounts) {
    counts[item._id] = item.count
  }

  const totalPages = Math.max(1, Math.ceil(totalRecords / safeLimit))

  return {
    workLogs: logs.map(toSafeWorkLog),
    summary: {
      total: totalRecords,
      l1Count: counts.L1,
      l2Count: counts.L2,
      l3Count: counts.L3,
    },
    pagination: {
      currentPage: safePage,
      pageSize: safeLimit,
      totalRecords,
      totalPages,
      hasNextPage: safePage < totalPages,
      hasPreviousPage: safePage > 1 && totalRecords > 0,
    },
  }
}

const getAdminProviderWorkLogs = async (workerId, actor) => {
  if (!actor?.id || !VALID_ADMIN_ROLES.includes(actor.role)) {
    throw createHttpError('Unauthorized administrator', 403)
  }
  if (!mongoose.isValidObjectId(workerId)) {
    throw createHttpError('Invalid worker ID', 400)
  }

  const logs = await WorkLog.find({ workerId })
    .sort({ completionDate: -1, createdAt: -1 })
    .lean()

  return {
    total: logs.length,
    workLogs: logs.map(toSafeWorkLog),
  }
}

const adminReviewWorkLog = async ({ workLogId, reviewStatus, note, actor, req = null }) => {
  if (!actor?.id || !VALID_ADMIN_ROLES.includes(actor.role)) {
    throw createHttpError('Unauthorized administrator', 403)
  }
  if (!mongoose.isValidObjectId(workLogId)) {
    throw createHttpError('Invalid work log ID', 400)
  }

  const session = await mongoose.startSession()
  let updated = null

  try {
    await session.withTransaction(async () => {
      const existing = await WorkLog.findById(workLogId).session(session)
      if (!existing) {
        throw createHttpError('Work log was not found', 404)
      }

      const now = new Date()
      updated = await WorkLog.findOneAndUpdate(
        { _id: existing._id },
        {
          $set: {
            adminReviewStatus: reviewStatus,
            adminReviewNote: note.trim(),
            reviewedBy: {
              adminId: new mongoose.Types.ObjectId(actor.id),
              name: actor.name,
              role: actor.role,
            },
            reviewedAt: now,
          },
          $push: {
            updateHistory: {
              action: `ADMIN_${reviewStatus}`,
              changedFields: ['adminReviewStatus'],
              previousEvidenceLevel: existing.evidenceLevel,
              newEvidenceLevel: existing.evidenceLevel,
              note: `Administrator marked work log as ${reviewStatus}`,
              changedByType: 'ADMIN',
              changedAt: now,
            },
          },
        },
        { new: true, runValidators: true, session }
      ).lean()

      await recordAuditEvent({
        actor,
        action: 'WORKLOG_REVIEWED',
        targetType: 'WORKER',
        targetId: existing.workerId.toString(),
        targetReference: existing.applicationId,
        summary: `Administrator reviewed work log (${reviewStatus})`,
        outcome: 'SUCCESS',
        metadata: {
          recordId: existing._id.toString(),
          reviewStatus,
        },
        req,
        session,
      })
    })

    return toSafeWorkLog(updated)
  } finally {
    await session.endSession()
  }
}

export {
  createWorkerWorkLog,
  updateWorkerWorkLog,
  getWorkerWorkLogs,
  getAdminProviderWorkLogs,
  adminReviewWorkLog,
}
