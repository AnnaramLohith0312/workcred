import { randomBytes } from 'node:crypto'
import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import VerifierOrg from '../models/VerifierOrg.js'
import VerifierUser from '../models/VerifierUser.js'
import AuditLog from '../models/AuditLog.js'
import { getPublicPassById } from './publicPass.service.js'
import {
  getPublicAttestationChallenge,
  verifyWorkLogAttestation,
} from './workLogAttestation.service.js'
import { recordAuditEvent } from './auditLog.service.js'

const PASS_ID_REGEX = /^WCP-\d{4}-[A-F0-9]{12}$/

const createHttpError = (message, statusCode) => {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

const generateOrgCode = () => {
  const year = new Date().getFullYear()
  const suffix = randomBytes(3).toString('hex').toUpperCase()
  return `VER-${year}-${suffix}`
}

const extractPassIdFromQr = (qrValue) => {
  const trimmed = String(qrValue || '').trim()
  if (PASS_ID_REGEX.test(trimmed)) {
    return trimmed
  }

  // Support full verification URLs like https://.../verify/WCP-2026-XXXXXXXXXXXX
  const match = trimmed.match(/\/verify\/(WCP-\d{4}-[A-F0-9]{12})(?:[/?#]|$)/i)
  if (match && match[1]) {
    return match[1].toUpperCase()
  }

  return null
}

const registerVerifierOrg = async (payload, req = null) => {
  const normalizedAdminEmail = payload.adminEmail.toLowerCase().trim()
  const existingUser = await VerifierUser.findOne({ email: normalizedAdminEmail }).lean()
  if (existingUser) {
    throw createHttpError('A verifier user with this email already exists', 409)
  }

  const passwordHash = await bcrypt.hash(payload.password, 12)
  const orgCode = generateOrgCode()

  const session = await mongoose.startSession()
  let createdOrg = null
  let createdAdmin = null

  try {
    await session.withTransaction(async () => {
      const [org] = await VerifierOrg.create(
        [
          {
            orgCode,
            orgName: payload.orgName.trim(),
            orgType: payload.orgType,
            city: payload.city.trim(),
            state: payload.state.trim(),
            contactEmail: payload.contactEmail.toLowerCase().trim(),
            contactPhone: payload.contactPhone.trim(),
            status: 'ACTIVE',
          },
        ],
        { session }
      )

      const [adminUser] = await VerifierUser.create(
        [
          {
            verifierOrgId: org._id,
            name: payload.adminName.trim(),
            email: normalizedAdminEmail,
            passwordHash,
            role: 'VERIFIER_ADMIN',
            status: 'ACTIVE',
          },
        ],
        { session }
      )

      createdOrg = org
      createdAdmin = adminUser

      await recordAuditEvent({
        actor: {
          name: payload.adminName.trim(),
          email: normalizedAdminEmail,
          role: 'VERIFIER_USER',
        },
        action: 'VERIFIER_ORG_REGISTERED',
        targetType: 'SYSTEM',
        targetId: org._id.toString(),
        targetReference: orgCode,
        summary: `Verifier organisation ${org.orgName} (${org.orgType}) registered`,
        outcome: 'SUCCESS',
        metadata: {
          verifierOrgId: org._id.toString(),
          orgCode,
          orgType: org.orgType,
        },
        req,
        session,
      })
    })

    return {
      org: {
        id: createdOrg._id.toString(),
        orgCode: createdOrg.orgCode,
        orgName: createdOrg.orgName,
        orgType: createdOrg.orgType,
        city: createdOrg.city,
        state: createdOrg.state,
        status: createdOrg.status,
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

const authenticateVerifierUser = async (email, password) => {
  const user = await VerifierUser.findOne({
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
    throw createHttpError('Verifier user account is suspended', 403)
  }

  const org = await VerifierOrg.findById(user.verifierOrgId).lean()
  if (!org) {
    throw createHttpError('Associated verifier organisation was not found', 404)
  }

  if (org.status === 'SUSPENDED') {
    throw createHttpError('Verifier organisation is suspended', 403)
  }

  if (org.status === 'REVOKED') {
    throw createHttpError('Verifier organisation access has been revoked', 403)
  }

  user.lastLoginAt = new Date()
  await user.save()

  return {
    user: {
      id: user._id.toString(),
      verifierOrgId: user.verifierOrgId.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
    },
    org: {
      id: org._id.toString(),
      orgCode: org.orgCode,
      orgName: org.orgName,
      orgType: org.orgType,
      city: org.city,
      state: org.state,
      status: org.status,
    },
  }
}

const listVerifierUsers = async (verifierOrgId) => {
  const users = await VerifierUser.find({ verifierOrgId })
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

const createVerifierUser = async ({ org, actorUser, payload, req = null }) => {
  if (actorUser.role !== 'VERIFIER_ADMIN') {
    throw createHttpError('Only verifier administrators can manage accounts', 403)
  }

  const normalizedEmail = payload.email.toLowerCase().trim()
  const existing = await VerifierUser.findOne({ email: normalizedEmail }).lean()
  if (existing) {
    throw createHttpError('A verifier user with this email already exists', 409)
  }

  const passwordHash = await bcrypt.hash(payload.password, 12)
  const created = await VerifierUser.create({
    verifierOrgId: org.id,
    name: payload.name.trim(),
    email: normalizedEmail,
    passwordHash,
    role: payload.role,
    status: 'ACTIVE',
  })

  await recordAuditEvent({
    actor: {
      name: actorUser.name,
      email: actorUser.email,
      role: 'VERIFIER_USER',
    },
    action: 'VERIFIER_USER_CHANGED',
    targetType: 'SYSTEM',
    targetId: created._id.toString(),
    targetReference: org.orgCode,
    summary: `Added verifier user ${created.email} (${created.role})`,
    outcome: 'SUCCESS',
    metadata: {
      verifierOrgId: org.id,
      targetUserId: created._id.toString(),
      role: created.role,
    },
    req,
  })

  return {
    id: created._id.toString(),
    name: created.name,
    email: created.email,
    role: created.role,
    status: created.status,
  }
}

const updateVerifierUserStatus = async ({
  org,
  actorUser,
  targetUserId,
  status,
  reason,
  req = null,
}) => {
  if (actorUser.role !== 'VERIFIER_ADMIN') {
    throw createHttpError('Only verifier administrators can manage accounts', 403)
  }
  if (!mongoose.isValidObjectId(targetUserId)) {
    throw createHttpError('Invalid verifier user ID', 400)
  }
  if (String(targetUserId) === String(actorUser.id)) {
    throw createHttpError('You cannot suspend your own active admin account', 400)
  }

  const updated = await VerifierUser.findOneAndUpdate(
    { _id: targetUserId, verifierOrgId: org.id },
    { $set: { status } },
    { new: true }
  )
    .select('_id name email role status')
    .lean()

  if (!updated) {
    throw createHttpError('Verifier user was not found in your organisation', 404)
  }

  await recordAuditEvent({
    actor: {
      name: actorUser.name,
      email: actorUser.email,
      role: 'VERIFIER_USER',
    },
    action: 'VERIFIER_USER_CHANGED',
    targetType: 'SYSTEM',
    targetId: updated._id.toString(),
    targetReference: org.orgCode,
    summary: `Verifier user ${updated.email} status set to ${status}`,
    outcome: 'SUCCESS',
    metadata: {
      verifierOrgId: org.id,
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

const scanWorkerPassForVerifier = async ({ org, actorUser, qrValue, req = null }) => {
  const passId = extractPassIdFromQr(qrValue)
  if (!passId) {
    throw createHttpError(
      'Invalid WORKCRED Pass ID or verification QR URL format',
      400
    )
  }

  try {
    const passData = await getPublicPassById(passId)

    await recordAuditEvent({
      actor: {
        name: actorUser.name,
        email: actorUser.email,
        role: 'VERIFIER_USER',
      },
      action: 'VERIFIER_PASS_SCANNED',
      targetType: 'WORKCRED_PASS',
      targetReference: passId,
      summary: `Gate/RWA verifier checked Pass ${passId} (${passData.status})`,
      outcome: 'SUCCESS',
      metadata: {
        verifierOrgId: org.id,
        verifierUserId: actorUser.id,
        passStatus: passData.status,
      },
      req,
    })

    return passData
  } catch (err) {
    await recordAuditEvent({
      actor: {
        name: actorUser.name,
        email: actorUser.email,
        role: 'VERIFIER_USER',
      },
      action: 'VERIFIER_PASS_SCANNED',
      targetType: 'WORKCRED_PASS',
      targetReference: passId,
      summary: `Gate/RWA verifier Pass lookup returned not found for ${passId}`,
      outcome: 'FAILURE',
      metadata: {
        verifierOrgId: org.id,
        verifierUserId: actorUser.id,
      },
      req,
    })

    throw err
  }
}

const getVerifierAttestationChallenge = async ({ actorUser, challengeToken }) => {
  if (!['VERIFIER_ADMIN', 'RWA_ATTESTOR'].includes(actorUser.role)) {
    throw createHttpError('Your verifier role is not authorised for work-log attestation', 403)
  }
  return getPublicAttestationChallenge(challengeToken)
}

const submitVerifierAttestation = async ({
  org,
  actorUser,
  challengeToken,
  otp,
  outcome,
  remarks,
  req = null,
}) => {
  if (!['VERIFIER_ADMIN', 'RWA_ATTESTOR'].includes(actorUser.role)) {
    throw createHttpError('Your verifier role is not authorised for work-log attestation', 403)
  }

  const result = await verifyWorkLogAttestation({
    challengeToken,
    otp,
    outcome,
    remarks,
    req,
  })

  await recordAuditEvent({
    actor: {
      name: actorUser.name,
      email: actorUser.email,
      role: 'VERIFIER_USER',
    },
    action: 'VERIFIER_ATTESTATION_SUBMITTED',
    targetType: 'SYSTEM',
    targetReference: org.orgCode,
    summary: `Verifier ${actorUser.name} completed L2 OTP attestation (${result.outcome})`,
    outcome: 'SUCCESS',
    metadata: {
      verifierOrgId: org.id,
      verifierUserId: actorUser.id,
      attestationOutcome: result.outcome,
      evidenceLevel: result.evidenceLevel,
    },
    req,
  })

  return result
}

const getVerifierAuditLogs = async (org, { page = 1, limit = 20 } = {}) => {
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1)
  const safeLimit = Math.min(50, Math.max(1, Number.parseInt(limit, 10) || 20))
  const skip = (safePage - 1) * safeLimit

  const filter = {
    $or: [
      { 'metadata.verifierOrgId': org.id },
      { targetReference: org.orgCode },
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
      targetReference: l.targetReference || null,
      summary: l.summary,
      outcome: l.outcome,
      createdAt: l.createdAt,
    })),
    total,
  }
}

const listVerifierOrgsForAdmin = async (statusFilter = null) => {
  const filter = statusFilter ? { status: statusFilter } : {}
  const orgs = await VerifierOrg.find(filter).sort({ createdAt: -1 }).lean()
  return orgs.map((o) => ({
    id: o._id.toString(),
    orgCode: o.orgCode,
    orgName: o.orgName,
    orgType: o.orgType,
    city: o.city,
    state: o.state,
    status: o.status,
    statusReason: o.statusReason || null,
    createdAt: o.createdAt,
  }))
}

const updateVerifierOrgStatusByAdmin = async ({
  orgId,
  status,
  reason,
  actor,
  req = null,
}) => {
  if (!actor?.id || actor.role !== 'COMPLIANCE_LEAD') {
    throw createHttpError('Compliance Lead role is required to manage verifier organisations', 403)
  }
  if (!mongoose.isValidObjectId(orgId)) {
    throw createHttpError('Invalid verifier organisation ID', 400)
  }

  const session = await mongoose.startSession()
  const now = new Date()
  let updated = null

  try {
    await session.withTransaction(async () => {
      updated = await VerifierOrg.findOneAndUpdate(
        { _id: orgId },
        {
          $set: {
            status,
            statusReason: reason.trim(),
            statusUpdatedAt: now,
          },
        },
        { new: true, runValidators: true, session }
      ).lean()

      if (!updated) {
        throw createHttpError('Verifier organisation was not found', 404)
      }

      await recordAuditEvent({
        actor,
        action: 'VERIFIER_ORG_STATUS_CHANGED',
        targetType: 'SYSTEM',
        targetId: updated._id.toString(),
        targetReference: updated.orgCode,
        summary: `Verifier organisation ${updated.orgName} status set to ${status}`,
        outcome: 'SUCCESS',
        metadata: {
          verifierOrgId: updated._id.toString(),
          status,
          reason: reason.trim(),
        },
        req,
        session,
      })
    })

    return {
      id: updated._id.toString(),
      orgCode: updated.orgCode,
      orgName: updated.orgName,
      status: updated.status,
      statusReason: updated.statusReason,
    }
  } finally {
    await session.endSession()
  }
}

export {
  registerVerifierOrg,
  authenticateVerifierUser,
  listVerifierUsers,
  createVerifierUser,
  updateVerifierUserStatus,
  scanWorkerPassForVerifier,
  getVerifierAttestationChallenge,
  submitVerifierAttestation,
  getVerifierAuditLogs,
  listVerifierOrgsForAdmin,
  updateVerifierOrgStatusByAdmin,
}
