import { randomBytes } from 'node:crypto'
import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import Agency from '../models/Agency.js'
import AgencyUser from '../models/AgencyUser.js'
import AgencyWorkerLink from '../models/AgencyWorkerLink.js'
import Worker from '../models/Worker.js'
import WorkLog from '../models/WorkLog.js'
import AuditLog from '../models/AuditLog.js'
import { recordAuditEvent } from './auditLog.service.js'

const createHttpError = (message, statusCode) => {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

const generateAgencyCode = () => {
  const year = new Date().getFullYear()
  const suffix = randomBytes(3).toString('hex').toUpperCase()
  return `AGY-${year}-${suffix}`
}

const registerAgency = async (payload, req = null) => {
  const normalizedRegNumber = payload.registrationNumber.trim().toUpperCase()
  const normalizedAdminEmail = payload.adminEmail.toLowerCase().trim()

  const [existingAgency, existingUser] = await Promise.all([
    Agency.findOne({
      registrationNumber: normalizedRegNumber,
      registrationType: payload.registrationType,
    }).lean(),
    AgencyUser.findOne({ email: normalizedAdminEmail }).lean(),
  ])

  if (existingAgency) {
    throw createHttpError('An agency with this registration number already exists', 409)
  }
  if (existingUser) {
    throw createHttpError('An agency user with this email already exists', 409)
  }

  const passwordHash = await bcrypt.hash(payload.password, 12)
  const agencyCode = generateAgencyCode()

  const session = await mongoose.startSession()
  let createdAgency = null
  let createdAdmin = null

  try {
    await session.withTransaction(async () => {
      const [agency] = await Agency.create(
        [
          {
            agencyCode,
            legalName: payload.legalName.trim(),
            displayName: payload.displayName.trim(),
            registrationType: payload.registrationType,
            registrationNumber: normalizedRegNumber,
            city: payload.city.trim(),
            state: payload.state.trim(),
            contactEmail: payload.contactEmail.toLowerCase().trim(),
            contactPhone: payload.contactPhone.trim(),
            verificationStatus: 'PENDING_VERIFICATION',
          },
        ],
        { session }
      )

      const [adminUser] = await AgencyUser.create(
        [
          {
            agencyId: agency._id,
            name: payload.adminName.trim(),
            email: normalizedAdminEmail,
            passwordHash,
            role: 'AGENCY_ADMIN',
            status: 'ACTIVE',
          },
        ],
        { session }
      )

      createdAgency = agency
      createdAdmin = adminUser

      await recordAuditEvent({
        actor: {
          name: payload.adminName.trim(),
          email: normalizedAdminEmail,
          role: 'AGENCY_USER',
        },
        action: 'AGENCY_REGISTERED',
        targetType: 'SYSTEM',
        targetId: agency._id.toString(),
        targetReference: agencyCode,
        summary: `Agency ${agency.displayName} registered (PENDING_VERIFICATION)`,
        outcome: 'SUCCESS',
        metadata: {
          agencyCode,
          registrationType: payload.registrationType,
        },
        req,
        session,
      })
    })

    return {
      agency: {
        id: createdAgency._id.toString(),
        agencyCode: createdAgency.agencyCode,
        legalName: createdAgency.legalName,
        displayName: createdAgency.displayName,
        verificationStatus: createdAgency.verificationStatus,
      },
      user: {
        id: createdAdmin._id.toString(),
        name: createdAdmin.name,
        email: createdAdmin.email,
        role: createdAdmin.role,
      },
    }
  } finally {
    await session.endSession()
  }
}

const authenticateAgencyUser = async (email, password) => {
  const user = await AgencyUser.findOne({
    email: email.toLowerCase().trim(),
  }).select('+passwordHash')

  if (!user) {
    throw createHttpError('Invalid email or password', 401)
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash)
  if (!passwordMatches) {
    throw createHttpError('Invalid email or password', 401)
  }

  if (user.status !== 'ACTIVE') {
    throw createHttpError('Agency user account is suspended', 403)
  }

  const agency = await Agency.findById(user.agencyId).lean()
  if (!agency) {
    throw createHttpError('Associated agency was not found', 404)
  }

  if (agency.verificationStatus === 'SUSPENDED') {
    throw createHttpError('Agency account is suspended', 403)
  }

  if (agency.verificationStatus === 'REVOKED') {
    throw createHttpError('Agency access has been revoked', 403)
  }

  user.lastLoginAt = new Date()
  await user.save()

  return {
    user: {
      id: user._id.toString(),
      agencyId: user.agencyId.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
    },
    agency: {
      id: agency._id.toString(),
      agencyCode: agency.agencyCode,
      legalName: agency.legalName,
      displayName: agency.displayName,
      registrationType: agency.registrationType,
      registrationNumber: agency.registrationNumber,
      city: agency.city,
      state: agency.state,
      contactEmail: agency.contactEmail,
      contactPhone: agency.contactPhone,
      verificationStatus: agency.verificationStatus,
      verifiedAt: agency.verifiedAt || null,
    },
  }
}

const createAgencyUser = async ({ agency, actorUser, payload }) => {
  if (actorUser.role !== 'AGENCY_ADMIN') {
    throw createHttpError('Only agency administrators can add team members', 403)
  }

  const normalizedEmail = payload.email.toLowerCase().trim()
  const existing = await AgencyUser.findOne({ email: normalizedEmail }).lean()
  if (existing) {
    throw createHttpError('An agency user with this email already exists', 409)
  }

  const passwordHash = await bcrypt.hash(payload.password, 12)
  const created = await AgencyUser.create({
    agencyId: agency.id,
    name: payload.name.trim(),
    email: normalizedEmail,
    passwordHash,
    role: payload.role,
    status: 'ACTIVE',
  })

  return {
    id: created._id.toString(),
    agencyId: agency.id,
    name: created.name,
    email: created.email,
    role: created.role,
    status: created.status,
  }
}

const linkWorkerToAgency = async ({
  agency,
  actorUser,
  applicationId,
  relationshipType = 'CONTRACTED',
  req = null,
}) => {
  if (agency.verificationStatus !== 'VERIFIED') {
    throw createHttpError('Agency must be verified before linking workers', 403)
  }
  if (actorUser.role !== 'AGENCY_ADMIN') {
    throw createHttpError('Only agency administrators can link workers', 403)
  }

  const worker = await Worker.findOne({ applicationId: applicationId.trim() })
    .select('_id applicationId fullName primaryTrade')
    .lean()

  if (!worker) {
    throw createHttpError('Worker application ID was not found', 404)
  }

  const existingLink = await AgencyWorkerLink.findOne({
    agencyId: agency.id,
    workerId: worker._id,
    status: { $in: ['PENDING_WORKER_CONFIRMATION', 'ACTIVE'] },
  }).lean()

  if (existingLink) {
    throw createHttpError(
      'An active or pending link already exists between this agency and worker',
      409
    )
  }

  const link = await AgencyWorkerLink.create({
    agencyId: agency.id,
    workerId: worker._id,
    applicationId: worker.applicationId,
    relationshipType,
    status: 'PENDING_WORKER_CONFIRMATION',
    linkedBy: {
      agencyUserId: new mongoose.Types.ObjectId(actorUser.id),
      name: actorUser.name,
    },
  })

  await recordAuditEvent({
    actor: {
      name: actorUser.name,
      email: actorUser.email,
      role: 'AGENCY_USER',
    },
    action: 'AGENCY_WORKER_LINKED',
    targetType: 'WORKER',
    targetId: worker._id.toString(),
    targetReference: worker.applicationId,
    summary: `Agency ${agency.displayName} requested worker link (${relationshipType})`,
    outcome: 'SUCCESS',
    metadata: {
      agencyId: agency.id,
      agencyCode: agency.agencyCode,
      linkId: link._id.toString(),
    },
    req,
  })

  return {
    id: link._id.toString(),
    agencyId: agency.id,
    workerId: worker._id.toString(),
    applicationId: worker.applicationId,
    workerName: worker.fullName,
    relationshipType: link.relationshipType,
    status: link.status,
  }
}

const getAgencyWorkerLinks = async (agencyId, { status = null, search = '' } = {}) => {
  const query = { agencyId }
  if (status) {
    query.status = status
  }

  const links = await AgencyWorkerLink.find(query)
    .sort({ createdAt: -1 })
    .lean()

  const workerIds = links.map((l) => l.workerId)
  // Select only permitted non-private fields (never mobileNumber, Aadhaar, PAN, or private docs).
  const workers =
    workerIds.length > 0
      ? await Worker.find({ _id: { $in: workerIds } })
          .select(
            '_id fullName primaryTrade skills applicationId applicationStatus verificationTier passStatus workingLocation'
          )
          .lean()
      : []

  const workerMap = new Map(workers.map((w) => [w._id.toString(), w]))
  const q = String(search || '').trim().toLowerCase()

  const mapped = links.map((l) => {
    const w = workerMap.get(l.workerId.toString())
    return {
      id: l._id.toString(),
      applicationId: l.applicationId,
      workerName: w?.fullName || 'Worker',
      primaryTrade: w?.primaryTrade || null,
      skills: w?.skills || [],
      applicationStatus: w?.applicationStatus || null,
      verificationTier: w?.verificationTier || 'TIER_0',
      passStatus: w?.passStatus || 'NOT_ISSUED',
      workingLocation: w?.workingLocation
        ? [w.workingLocation.city, w.workingLocation.state].filter(Boolean).join(', ')
        : null,
      relationshipType: l.relationshipType,
      status: l.status,
      confirmedAt: l.confirmedAt || null,
      endedAt: l.endedAt || null,
      endReason: l.endReason || null,
      createdAt: l.createdAt,
    }
  })

  if (!q) return mapped

  return mapped.filter(
    (item) =>
      item.workerName.toLowerCase().includes(q) ||
      item.applicationId.toLowerCase().includes(q) ||
      (item.primaryTrade || '').toLowerCase().includes(q)
  )
}

const getWorkerAgencyLinks = async (workerId) => {
  const links = await AgencyWorkerLink.find({ workerId })
    .sort({ createdAt: -1 })
    .lean()

  const agencyIds = links.map((l) => l.agencyId)
  const agencies =
    agencyIds.length > 0
      ? await Agency.find({ _id: { $in: agencyIds } })
          .select('_id agencyCode displayName verificationStatus city state')
          .lean()
      : []

  const agencyMap = new Map(agencies.map((a) => [a._id.toString(), a]))

  return links.map((l) => {
    const a = agencyMap.get(l.agencyId.toString())
    return {
      id: l._id.toString(),
      agencyId: l.agencyId.toString(),
      agencyCode: a?.agencyCode || null,
      agencyName: a?.displayName || 'Agency',
      agencyVerificationStatus: a?.verificationStatus || null,
      location: a ? `${a.city}, ${a.state}` : null,
      relationshipType: l.relationshipType,
      status: l.status,
      confirmedAt: l.confirmedAt || null,
      createdAt: l.createdAt,
    }
  })
}

const respondToAgencyLink = async ({ workerId, linkId, decision }) => {
  if (!mongoose.isValidObjectId(linkId)) {
    throw createHttpError('Invalid link ID', 400)
  }

  const link = await AgencyWorkerLink.findOne({ _id: linkId, workerId }).lean()
  if (!link) {
    throw createHttpError('Agency link request was not found', 404)
  }

  if (link.status !== 'PENDING_WORKER_CONFIRMATION') {
    throw createHttpError('This agency link request has already been processed', 409)
  }

  if (decision === 'ACCEPT') {
    const agency = await Agency.findById(link.agencyId)
      .select('verificationStatus')
      .lean()
    if (!agency || agency.verificationStatus !== 'VERIFIED') {
      throw createHttpError('Agency is not currently verified', 409)
    }
  }

  const now = new Date()
  const nextStatus = decision === 'ACCEPT' ? 'ACTIVE' : 'DECLINED'

  const updated = await AgencyWorkerLink.findOneAndUpdate(
    { _id: link._id, workerId, status: 'PENDING_WORKER_CONFIRMATION' },
    {
      $set: {
        status: nextStatus,
        ...(decision === 'ACCEPT' ? { confirmedAt: now } : { endedAt: now }),
      },
    },
    { new: true }
  ).lean()

  if (!updated) {
    throw createHttpError('Agency link request could not be updated', 409)
  }

  return {
    id: updated._id.toString(),
    status: updated.status,
    confirmedAt: updated.confirmedAt || null,
  }
}

const endAgencyWorkerLink = async ({ agency, actorUser, linkId, reason, req = null }) => {
  if (actorUser.role !== 'AGENCY_ADMIN') {
    throw createHttpError('Only agency administrators can end worker links', 403)
  }
  if (!mongoose.isValidObjectId(linkId)) {
    throw createHttpError('Invalid link ID', 400)
  }

  const updated = await AgencyWorkerLink.findOneAndUpdate(
    {
      _id: linkId,
      agencyId: agency.id,
      status: { $in: ['PENDING_WORKER_CONFIRMATION', 'ACTIVE'] },
    },
    {
      $set: {
        status: 'ENDED',
        endedAt: new Date(),
        endReason: reason.trim(),
      },
    },
    { new: true }
  ).lean()

  if (!updated) {
    throw createHttpError('Active or pending agency link was not found', 404)
  }

  await recordAuditEvent({
    actor: {
      name: actorUser.name,
      email: actorUser.email,
      role: 'AGENCY_USER',
    },
    action: 'AGENCY_WORKER_LINK_ENDED',
    targetType: 'WORKER',
    targetId: updated.workerId.toString(),
    targetReference: updated.applicationId,
    summary: `Agency ${agency.displayName} ended worker association`,
    outcome: 'SUCCESS',
    metadata: {
      agencyId: agency.id,
      agencyCode: agency.agencyCode,
      linkId: updated._id.toString(),
      reason: reason.trim(),
    },
    req,
  })

  return {
    id: updated._id.toString(),
    status: updated.status,
    endedAt: updated.endedAt,
  }
}

const getAgencyWorkLogs = async (agencyId) => {
  const activeLinks = await AgencyWorkerLink.find({
    agencyId,
    status: 'ACTIVE',
  })
    .select('workerId')
    .lean()

  const workerIds = activeLinks.map((l) => l.workerId)
  if (workerIds.length === 0) {
    return []
  }

  const [logs, workers] = await Promise.all([
    WorkLog.find({ workerId: { $in: workerIds } })
      .sort({ completionDate: -1, createdAt: -1 })
      .lean(),
    Worker.find({ _id: { $in: workerIds } })
      .select('_id fullName applicationId')
      .lean(),
  ])

  const workerMap = new Map(workers.map((w) => [w._id.toString(), w]))

  return logs.map((log) => {
    const w = workerMap.get(log.workerId.toString())
    return {
      id: log._id.toString(),
      applicationId: log.applicationId,
      workerName: w?.fullName || 'Worker',
      workTitle: log.workTitle,
      workDescription: log.workDescription,
      trade: log.trade,
      skills: log.skills || [],
      completionDate: log.completionDate,
      locality: log.locality,
      evidenceLevel: log.evidenceLevel,
      attestationStatus: log.attestationStatus,
      agencyAttestation: log.agencyAttestation?.outcome
        ? {
            agencyId: log.agencyAttestation.agencyId?.toString?.() || null,
            agencyName: log.agencyAttestation.agencyName || null,
            signedByName: log.agencyAttestation.signedByName || null,
            evidenceReference: log.agencyAttestation.evidenceReference || null,
            outcome: log.agencyAttestation.outcome || null,
            remarks: log.agencyAttestation.remarks || null,
            attestedAt: log.agencyAttestation.attestedAt || null,
            revokedAt: log.agencyAttestation.revokedAt || null,
            revocationReason: log.agencyAttestation.revocationReason || null,
            history: log.agencyAttestation.history || [],
          }
        : null,
    }
  })
}

const attestWorkLogL3 = async ({
  agency,
  actorUser,
  workLogId,
  evidenceReference,
  remarks = null,
  req = null,
}) => {
  if (agency.verificationStatus !== 'VERIFIED') {
    throw createHttpError('Only verified agencies can issue L3 attestations', 403)
  }
  if (!['AGENCY_ADMIN', 'AGENCY_ATTESTOR'].includes(actorUser.role)) {
    throw createHttpError('Your agency role is not authorised to attest work logs', 403)
  }
  if (!mongoose.isValidObjectId(workLogId)) {
    throw createHttpError('Invalid work log ID', 400)
  }

  const workLog = await WorkLog.findById(workLogId).lean()
  if (!workLog) {
    throw createHttpError('Work log was not found', 404)
  }

  if (workLog.evidenceLevel === 'L3') {
    throw createHttpError('This work log is already L3 agency-verified', 409)
  }

  const activeLink = await AgencyWorkerLink.findOne({
    agencyId: agency.id,
    workerId: workLog.workerId,
    status: 'ACTIVE',
  }).lean()

  if (!activeLink) {
    throw createHttpError(
      'Worker does not have an active confirmed relationship with your agency',
      403
    )
  }

  const session = await mongoose.startSession()
  const now = new Date()
  let updated = null

  try {
    await session.withTransaction(async () => {
      const historyEntry = {
        action: 'ATTESTED_L3',
        agencyId: new mongoose.Types.ObjectId(agency.id),
        agencyName: agency.displayName,
        signedByUserId: new mongoose.Types.ObjectId(actorUser.id),
        signedByName: actorUser.name,
        evidenceReference: evidenceReference.trim(),
        reason: remarks ? remarks.trim() : 'Verified by authorised agency',
        previousEvidenceLevel: workLog.evidenceLevel,
        newEvidenceLevel: 'L3',
        recordedAt: now,
      }

      updated = await WorkLog.findOneAndUpdate(
        { _id: workLog._id, evidenceLevel: { $in: ['L1', 'L2'] } },
        {
          $set: {
            evidenceLevel: 'L3',
            attestationStatus: 'ATTESTED',
            provenance: {
              sourceType: 'AGENCY_VERIFIED',
              attestedByLabel: `${agency.displayName} (${agency.agencyCode})`,
              recordedAt: now,
            },
            'agencyAttestation.agencyId': new mongoose.Types.ObjectId(agency.id),
            'agencyAttestation.agencyCode': agency.agencyCode,
            'agencyAttestation.agencyName': agency.displayName,
            'agencyAttestation.signedByUserId': new mongoose.Types.ObjectId(actorUser.id),
            'agencyAttestation.signedByName': actorUser.name,
            'agencyAttestation.signedByRole': actorUser.role,
            'agencyAttestation.evidenceReference': evidenceReference.trim(),
            'agencyAttestation.outcome': 'ATTESTED',
            'agencyAttestation.remarks': remarks ? remarks.trim() : null,
            'agencyAttestation.attestedAt': now,
            'agencyAttestation.revokedAt': null,
            'agencyAttestation.revocationReason': null,
          },
          $push: {
            'agencyAttestation.history': historyEntry,
            updateHistory: {
              action: 'ATTESTED_L3',
              changedFields: ['evidenceLevel', 'attestationStatus', 'agencyAttestation', 'provenance'],
              previousEvidenceLevel: workLog.evidenceLevel,
              newEvidenceLevel: 'L3',
              note: `L3 verified by ${agency.displayName} (${actorUser.name})`,
              changedByType: 'AGENCY_USER',
              changedAt: now,
            },
          },
        },
        { new: true, runValidators: true, session }
      ).lean()

      if (!updated) {
        throw createHttpError('Work log could not be attested to L3', 409)
      }

      await recordAuditEvent({
        actor: {
          name: actorUser.name,
          email: actorUser.email,
          role: 'AGENCY_USER',
        },
        action: 'WORKLOG_L3_ATTESTED',
        targetType: 'WORKER',
        targetId: workLog.workerId.toString(),
        targetReference: workLog.applicationId,
        summary: `Agency ${agency.displayName} attested work log to L3`,
        outcome: 'SUCCESS',
        metadata: {
          workLogId: workLog._id.toString(),
          agencyId: agency.id,
          agencyCode: agency.agencyCode,
          evidenceReference: evidenceReference.trim(),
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

const correctWorkLogL3 = async ({
  agency,
  actorUser,
  workLogId,
  evidenceReference,
  remarks,
  reason,
  req = null,
}) => {
  if (agency.verificationStatus !== 'VERIFIED') {
    throw createHttpError('Only verified agencies can correct L3 attestations', 403)
  }
  if (!['AGENCY_ADMIN', 'AGENCY_ATTESTOR'].includes(actorUser.role)) {
    throw createHttpError('Your agency role is not authorised to correct L3 records', 403)
  }
  if (!mongoose.isValidObjectId(workLogId)) {
    throw createHttpError('Invalid work log ID', 400)
  }

  const workLog = await WorkLog.findById(workLogId).lean()
  if (!workLog) {
    throw createHttpError('Work log was not found', 404)
  }
  if (
    workLog.evidenceLevel !== 'L3' ||
    String(workLog.agencyAttestation?.agencyId) !== String(agency.id)
  ) {
    throw createHttpError('Only the issuing agency can correct its L3 attestation', 403)
  }

  const session = await mongoose.startSession()
  const now = new Date()
  let updated = null

  try {
    await session.withTransaction(async () => {
      const nextRef = evidenceReference ? evidenceReference.trim() : workLog.agencyAttestation.evidenceReference
      const setFields = {
        'agencyAttestation.outcome': 'CORRECTED',
        'agencyAttestation.evidenceReference': nextRef,
      }
      if (remarks !== undefined) {
        setFields['agencyAttestation.remarks'] = remarks.trim()
      }

      updated = await WorkLog.findOneAndUpdate(
        { _id: workLog._id, evidenceLevel: 'L3' },
        {
          $set: setFields,
          $push: {
            'agencyAttestation.history': {
              action: 'CORRECTED_L3',
              agencyId: new mongoose.Types.ObjectId(agency.id),
              agencyName: agency.displayName,
              signedByUserId: new mongoose.Types.ObjectId(actorUser.id),
              signedByName: actorUser.name,
              evidenceReference: nextRef,
              reason: reason.trim(),
              previousEvidenceLevel: 'L3',
              newEvidenceLevel: 'L3',
              recordedAt: now,
            },
            updateHistory: {
              action: 'CORRECTED_L3',
              changedFields: ['agencyAttestation'],
              previousEvidenceLevel: 'L3',
              newEvidenceLevel: 'L3',
              note: `L3 attestation corrected by ${agency.displayName}: ${reason.trim()}`,
              changedByType: 'AGENCY_USER',
              changedAt: now,
            },
          },
        },
        { new: true, runValidators: true, session }
      ).lean()

      await recordAuditEvent({
        actor: {
          name: actorUser.name,
          email: actorUser.email,
          role: 'AGENCY_USER',
        },
        action: 'WORKLOG_L3_CORRECTED',
        targetType: 'WORKER',
        targetId: workLog.workerId.toString(),
        targetReference: workLog.applicationId,
        summary: `Agency ${agency.displayName} corrected L3 attestation`,
        outcome: 'SUCCESS',
        metadata: {
          workLogId: workLog._id.toString(),
          agencyId: agency.id,
          reason: reason.trim(),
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

const revokeWorkLogL3 = async ({
  agency,
  actorUser,
  workLogId,
  reason,
  req = null,
}) => {
  if (agency.verificationStatus !== 'VERIFIED') {
    throw createHttpError('Only verified agencies can revoke L3 attestations', 403)
  }
  if (actorUser.role !== 'AGENCY_ADMIN') {
    throw createHttpError('Only agency administrators can revoke L3 attestations', 403)
  }
  if (!mongoose.isValidObjectId(workLogId)) {
    throw createHttpError('Invalid work log ID', 400)
  }

  const workLog = await WorkLog.findById(workLogId).lean()
  if (!workLog) {
    throw createHttpError('Work log was not found', 404)
  }
  if (
    workLog.evidenceLevel !== 'L3' ||
    String(workLog.agencyAttestation?.agencyId) !== String(agency.id)
  ) {
    throw createHttpError('Only the issuing agency can revoke its L3 attestation', 403)
  }

  const hasValidL2 = workLog.attestation?.outcome === 'ATTESTED'
  const fallbackLevel = hasValidL2 ? 'L2' : 'L1'
  const fallbackStatus = hasValidL2 ? 'ATTESTED' : 'SELF_RECORDED'
  const fallbackProvenance = hasValidL2
    ? {
        sourceType: 'CLIENT_RWA_OTP',
        attestedByLabel: `${workLog.attestation.attestorType}: ${workLog.attestation.attestorName} [${workLog.attestation.maskedAttestorMobile}]`,
        recordedAt: workLog.attestation.attestedAt || new Date(),
      }
    : {
        sourceType: 'WORKER_SELF_DECLARED',
        attestedByLabel: null,
        recordedAt: workLog.createdAt || new Date(),
      }

  const session = await mongoose.startSession()
  const now = new Date()
  let updated = null

  try {
    await session.withTransaction(async () => {
      updated = await WorkLog.findOneAndUpdate(
        { _id: workLog._id, evidenceLevel: 'L3' },
        {
          $set: {
            evidenceLevel: fallbackLevel,
            attestationStatus: fallbackStatus,
            provenance: fallbackProvenance,
            'agencyAttestation.outcome': 'REVOKED',
            'agencyAttestation.revokedAt': now,
            'agencyAttestation.revocationReason': reason.trim(),
          },
          $push: {
            'agencyAttestation.history': {
              action: 'REVOKED_L3',
              agencyId: new mongoose.Types.ObjectId(agency.id),
              agencyName: agency.displayName,
              signedByUserId: new mongoose.Types.ObjectId(actorUser.id),
              signedByName: actorUser.name,
              evidenceReference: workLog.agencyAttestation.evidenceReference || null,
              reason: reason.trim(),
              previousEvidenceLevel: 'L3',
              newEvidenceLevel: fallbackLevel,
              recordedAt: now,
            },
            updateHistory: {
              action: 'REVOKED_L3',
              changedFields: ['evidenceLevel', 'attestationStatus', 'agencyAttestation', 'provenance'],
              previousEvidenceLevel: 'L3',
              newEvidenceLevel: fallbackLevel,
              note: `L3 attestation revoked by ${agency.displayName}: ${reason.trim()}`,
              changedByType: 'AGENCY_USER',
              changedAt: now,
            },
          },
        },
        { new: true, runValidators: true, session }
      ).lean()

      await recordAuditEvent({
        actor: {
          name: actorUser.name,
          email: actorUser.email,
          role: 'AGENCY_USER',
        },
        action: 'WORKLOG_L3_REVOKED',
        targetType: 'WORKER',
        targetId: workLog.workerId.toString(),
        targetReference: workLog.applicationId,
        summary: `Agency ${agency.displayName} revoked L3 attestation`,
        outcome: 'SUCCESS',
        metadata: {
          workLogId: workLog._id.toString(),
          agencyId: agency.id,
          reason: reason.trim(),
          revertedTo: fallbackLevel,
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

const listAgenciesForAdmin = async (statusFilter = null) => {
  const filter = statusFilter ? { verificationStatus: statusFilter } : {}
  const agencies = await Agency.find(filter).sort({ createdAt: -1 }).lean()
  return agencies.map((a) => ({
    id: a._id.toString(),
    agencyCode: a.agencyCode,
    legalName: a.legalName,
    displayName: a.displayName,
    registrationType: a.registrationType,
    registrationNumber: a.registrationNumber,
    city: a.city,
    state: a.state,
    verificationStatus: a.verificationStatus,
    verifiedAt: a.verifiedAt || null,
    verificationReason: a.verificationReason || null,
    createdAt: a.createdAt,
  }))
}

const verifyAgencyByAdmin = async ({
  agencyId,
  verificationStatus,
  reason,
  actor,
  req = null,
}) => {
  if (!actor?.id || actor.role !== 'COMPLIANCE_LEAD') {
    throw createHttpError('Compliance Lead role is required to verify agencies', 403)
  }
  if (!mongoose.isValidObjectId(agencyId)) {
    throw createHttpError('Invalid agency ID', 400)
  }

  const session = await mongoose.startSession()
  const now = new Date()
  let updated = null

  try {
    await session.withTransaction(async () => {
      updated = await Agency.findOneAndUpdate(
        { _id: agencyId },
        {
          $set: {
            verificationStatus,
            verifiedBy: {
              adminId: new mongoose.Types.ObjectId(actor.id),
              name: actor.name,
              role: actor.role,
            },
            verifiedAt: now,
            verificationReason: reason.trim(),
          },
        },
        { new: true, runValidators: true, session }
      ).lean()

      if (!updated) {
        throw createHttpError('Agency was not found', 404)
      }

      await recordAuditEvent({
        actor,
        action: 'AGENCY_VERIFICATION_CHANGED',
        targetType: 'SYSTEM',
        targetId: updated._id.toString(),
        targetReference: updated.agencyCode,
        summary: `Agency ${updated.displayName} verification status set to ${verificationStatus}`,
        outcome: 'SUCCESS',
        metadata: {
          agencyId: updated._id.toString(),
          verificationStatus,
          reason: reason.trim(),
        },
        req,
        session,
      })
    })

    return {
      id: updated._id.toString(),
      agencyCode: updated.agencyCode,
      displayName: updated.displayName,
      verificationStatus: updated.verificationStatus,
      verifiedAt: updated.verifiedAt,
      verificationReason: updated.verificationReason,
    }
  } finally {
    await session.endSession()
  }
}

const updateAgencyProfile = async ({ agency, actorUser, payload, req = null }) => {
  if (actorUser.role !== 'AGENCY_ADMIN') {
    throw createHttpError('Only agency administrators can update agency profile', 403)
  }

  const setFields = {}
  if (payload.displayName !== undefined) setFields.displayName = payload.displayName.trim()
  if (payload.city !== undefined) setFields.city = payload.city.trim()
  if (payload.state !== undefined) setFields.state = payload.state.trim()
  if (payload.contactEmail !== undefined) setFields.contactEmail = payload.contactEmail.toLowerCase().trim()
  if (payload.contactPhone !== undefined) setFields.contactPhone = payload.contactPhone.trim()

  const updated = await Agency.findOneAndUpdate(
    { _id: agency.id },
    { $set: setFields },
    { new: true, runValidators: true }
  ).lean()

  if (!updated) {
    throw createHttpError('Agency was not found', 404)
  }

  await recordAuditEvent({
    actor: {
      name: actorUser.name,
      email: actorUser.email,
      role: 'AGENCY_USER',
    },
    action: 'AGENCY_PROFILE_UPDATED',
    targetType: 'SYSTEM',
    targetId: updated._id.toString(),
    targetReference: updated.agencyCode,
    summary: `Agency ${updated.displayName} updated profile details`,
    outcome: 'SUCCESS',
    metadata: {
      agencyId: updated._id.toString(),
      updatedFields: Object.keys(setFields),
    },
    req,
  })

  return {
    id: updated._id.toString(),
    agencyCode: updated.agencyCode,
    legalName: updated.legalName,
    displayName: updated.displayName,
    registrationType: updated.registrationType,
    registrationNumber: updated.registrationNumber,
    city: updated.city,
    state: updated.state,
    contactEmail: updated.contactEmail,
    contactPhone: updated.contactPhone,
    verificationStatus: updated.verificationStatus,
    verifiedAt: updated.verifiedAt || null,
  }
}

const listAgencyUsers = async (agencyId) => {
  const users = await AgencyUser.find({ agencyId })
    .select('_id name email role status lastLoginAt createdAt')
    .sort({ createdAt: -1 })
    .lean()

  return users.map((u) => ({
    id: u._id.toString(),
    name: u.name,
    email: u.email,
    role: u.role,
    status: u.status,
    lastLoginAt: u.lastLoginAt || null,
    createdAt: u.createdAt,
  }))
}

const updateAgencyUserStatus = async ({
  agency,
  actorUser,
  targetUserId,
  status,
  reason,
  req = null,
}) => {
  if (actorUser.role !== 'AGENCY_ADMIN') {
    throw createHttpError('Only agency administrators can manage team access', 403)
  }
  if (!mongoose.isValidObjectId(targetUserId)) {
    throw createHttpError('Invalid agency user ID', 400)
  }
  if (String(targetUserId) === String(actorUser.id)) {
    throw createHttpError('You cannot suspend or revoke your own active admin account', 400)
  }

  const updated = await AgencyUser.findOneAndUpdate(
    { _id: targetUserId, agencyId: agency.id },
    { $set: { status } },
    { new: true }
  )
    .select('_id name email role status')
    .lean()

  if (!updated) {
    throw createHttpError('Agency user was not found in your organisation', 404)
  }

  await recordAuditEvent({
    actor: {
      name: actorUser.name,
      email: actorUser.email,
      role: 'AGENCY_USER',
    },
    action: 'AGENCY_USER_ACCESS_CHANGED',
    targetType: 'SYSTEM',
    targetId: updated._id.toString(),
    targetReference: agency.agencyCode,
    summary: `Agency user ${updated.email} access set to ${status}`,
    outcome: 'SUCCESS',
    metadata: {
      agencyId: agency.id,
      targetUserId: updated._id.toString(),
      status,
      reason: reason.trim(),
    },
    req,
  })

  return {
    id: updated._id.toString(),
    name: updated.name,
    email: updated.email,
    role: updated.role,
    status: updated.status,
  }
}

const getAgencyAuditLogs = async (agency, { page = 1, limit = 20 } = {}) => {
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1)
  const safeLimit = Math.min(50, Math.max(1, Number.parseInt(limit, 10) || 20))
  const skip = (safePage - 1) * safeLimit

  const filter = {
    $or: [
      { 'metadata.agencyId': agency.id },
      { targetReference: agency.agencyCode },
    ],
  }

  const [logs, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    AuditLog.countDocuments(filter),
  ])

  return {
    auditLogs: logs.map((l) => ({
      id: l._id.toString(),
      action: l.action,
      actorName: l.actor?.name || 'System',
      actorRole: l.actor?.role || 'SYSTEM',
      targetReference: l.targetReference || null,
      summary: l.summary,
      outcome: l.outcome,
      createdAt: l.createdAt,
    })),
    total,
  }
}

export {
  registerAgency,
  authenticateAgencyUser,
  createAgencyUser,
  linkWorkerToAgency,
  getAgencyWorkerLinks,
  getWorkerAgencyLinks,
  respondToAgencyLink,
  endAgencyWorkerLink,
  getAgencyWorkLogs,
  attestWorkLogL3,
  correctWorkLogL3,
  revokeWorkLogL3,
  listAgenciesForAdmin,
  verifyAgencyByAdmin,
  updateAgencyProfile,
  listAgencyUsers,
  updateAgencyUserStatus,
  getAgencyAuditLogs,
}
