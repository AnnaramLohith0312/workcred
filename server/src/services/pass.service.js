import { randomBytes } from 'node:crypto'
import mongoose from 'mongoose'
import Worker from '../models/Worker.js'
import WorkerDocument from '../models/WorkerDocument.js'
import VerificationRecord from '../models/VerificationRecord.js'
import Pass from '../models/Pass.js'
import { recordAuditEvent } from './auditLog.service.js'
import { createWorkerNotification } from './notification.service.js'

const VALID_ADMIN_ROLES = ['SENIOR_REVIEWER', 'COMPLIANCE_LEAD']
const ELIGIBLE_TIERS = ['TIER_1', 'TIER_2', 'TIER_3']
const DEFAULT_VALIDITY_DAYS = 365

const createHttpError = (message, statusCode) => {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

const validateAdminActor = (actor) => {
  if (!actor?.id || !mongoose.isValidObjectId(actor.id)) {
    throw createHttpError('Authenticated administrator is required', 401)
  }
  if (!VALID_ADMIN_ROLES.includes(actor.role)) {
    throw createHttpError('You are not authorized to manage WORKCRED Passes', 403)
  }
}

const generateUniquePassId = () => {
  const year = new Date().getFullYear()
  // 48 bits of cryptographic randomness -> non-guessable Pass ID
  const code = randomBytes(6).toString('hex').toUpperCase()
  return `WCP-${year}-${code}`
}

const evaluatePassEligibility = async (workerId, session = null) => {
  const workerQuery = Worker.findById(workerId).select(
    '_id applicationId applicationStatus verificationTier passStatus passId'
  )
  if (session) workerQuery.session(session)
  const worker = await workerQuery.lean()

  if (!worker) {
    throw createHttpError('Worker application not found', 404)
  }

  const docQuery = WorkerDocument.find({
    workerId: worker._id,
    documentType: 'IDENTITY_PROOF',
    reviewStatus: 'APPROVED',
  }).select('_id')
  if (session) docQuery.session(session)

  const verQuery = VerificationRecord.find({
    workerId: worker._id,
    status: 'VERIFIED',
    revalidationRequired: false,
  }).select('_id expiresAt')
  if (session) verQuery.session(session)

  const [approvedIdentityDocs, verifiedRecords] = await Promise.all([
    docQuery.lean(),
    verQuery.lean(),
  ])

  const now = Date.now()
  const activeVerified = verifiedRecords.filter(
    (r) => !r.expiresAt || new Date(r.expiresAt).getTime() > now
  )

  const missingRequirements = []

  if (worker.applicationStatus !== 'APPROVED') {
    missingRequirements.push('Application must be APPROVED')
  }

  if (!ELIGIBLE_TIERS.includes(worker.verificationTier)) {
    missingRequirements.push('Worker must hold at least TIER_1 verification')
  }

  if (approvedIdentityDocs.length === 0) {
    missingRequirements.push('Approved IDENTITY_PROOF document is required')
  }

  if (activeVerified.length === 0) {
    missingRequirements.push('At least one active VERIFIED VerificationRecord is required')
  }

  return {
    worker,
    eligible: missingRequirements.length === 0,
    missingRequirements,
  }
}

const issueWorkcredPass = async ({
  workerId,
  reason,
  validityDays = DEFAULT_VALIDITY_DAYS,
  actor,
  req = null,
}) => {
  validateAdminActor(actor)
  if (!mongoose.isValidObjectId(workerId)) {
    throw createHttpError('Invalid worker ID', 400)
  }

  const session = await mongoose.startSession()
  let issuedPass = null

  try {
    await session.withTransaction(async () => {
      const existingActive = await Pass.findOne({
        workerId,
        status: 'ACTIVE',
      })
        .select('_id passId')
        .session(session)
        .lean()

      if (existingActive) {
        throw createHttpError(
          `Worker already has an active WORKCRED Pass (${existingActive.passId})`,
          409
        )
      }

      const { worker, eligible, missingRequirements } =
        await evaluatePassEligibility(workerId, session)

      if (!eligible) {
        throw createHttpError(
          `Worker is not eligible for Pass issuance: ${missingRequirements.join('; ')}`,
          409
        )
      }

      const issuedAt = new Date()
      const expiresAt = new Date(
        issuedAt.getTime() + validityDays * 24 * 60 * 60 * 1000
      )
      const passId = generateUniquePassId()

      const [passDoc] = await Pass.create(
        [
          {
            passId,
            workerId: worker._id,
            applicationId: worker.applicationId,
            status: 'ACTIVE',
            verificationTierAtIssuance: worker.verificationTier,
            issuedBy: {
              adminId: new mongoose.Types.ObjectId(actor.id),
              name: actor.name,
              role: actor.role,
            },
            issuedAt,
            expiresAt,
            statusHistory: [
              {
                previousStatus: worker.passStatus || 'NOT_ISSUED',
                newStatus: 'ACTIVE',
                action: 'ISSUE',
                actorId: new mongoose.Types.ObjectId(actor.id),
                actorName: actor.name,
                actorRole: actor.role,
                reason: reason.trim(),
                changedAt: issuedAt,
              },
            ],
          },
        ],
        { session }
      )

      await Worker.findOneAndUpdate(
        { _id: worker._id },
        { $set: { passStatus: 'ACTIVE', passId } },
        { new: true, runValidators: true, session }
      )

      await recordAuditEvent({
        actor,
        action: 'WORKCRED_PASS_STATUS_CHANGED',
        targetType: 'WORKCRED_PASS',
        targetId: passDoc._id.toString(),
        targetReference: passId,
        summary: `Issued active WORKCRED Pass (${passId})`,
        outcome: 'SUCCESS',
        metadata: {
          previousStatus: worker.passStatus || 'NOT_ISSUED',
          newStatus: 'ACTIVE',
          verificationTier: worker.verificationTier,
        },
        req,
        session,
      })

      await createWorkerNotification({
        workerId: worker._id,
        applicationId: worker.applicationId,
        eventKey: `PASS_ISSUED:${passId}`,
        category: 'PASS',
        title: 'WORKCRED Pass Issued',
        message: `Your WORKCRED Pass (${passId}) has been issued and is now ACTIVE.`,
        session,
      })

      issuedPass = passDoc
    })

    return issuedPass
  } finally {
    await session.endSession()
  }
}

const transitionPassStatus = async ({
  workerId,
  action,
  reason,
  validityDays = DEFAULT_VALIDITY_DAYS,
  actor,
  req = null,
}) => {
  validateAdminActor(actor)
  if (!mongoose.isValidObjectId(workerId)) {
    throw createHttpError('Invalid worker ID', 400)
  }

  if (action === 'REVOKE' && actor.role !== 'COMPLIANCE_LEAD') {
    throw createHttpError(
      'Only a Compliance Lead can revoke a WORKCRED Pass',
      403
    )
  }

  const session = await mongoose.startSession()
  let result = null

  try {
    await session.withTransaction(async () => {
      const worker = await Worker.findById(workerId)
        .select('_id applicationId applicationStatus verificationTier passStatus passId')
        .session(session)
        .lean()

      if (!worker) {
        throw createHttpError('Worker application not found', 404)
      }

      if (!worker.passId) {
        throw createHttpError('Worker does not have an issued WORKCRED Pass', 409)
      }

      const currentPass = await Pass.findOne({ passId: worker.passId })
        .session(session)

      if (!currentPass) {
        throw createHttpError('Current WORKCRED Pass record was not found', 404)
      }

      const now = new Date()
      const previousStatus = currentPass.status

      if (action === 'REISSUE') {
        if (!['EXPIRED', 'SUSPENDED', 'REVOKED'].includes(previousStatus)) {
          throw createHttpError(
            `Cannot reissue while current Pass is ${previousStatus}. Suspend, expire, or revoke it first.`,
            409
          )
        }

        if (previousStatus === 'REVOKED' && actor.role !== 'COMPLIANCE_LEAD') {
          throw createHttpError(
            'Only a Compliance Lead can reissue a previously revoked Pass',
            403
          )
        }

        const { eligible, missingRequirements } =
          await evaluatePassEligibility(workerId, session)

        if (!eligible) {
          throw createHttpError(
            `Worker is not eligible for Pass reissuance: ${missingRequirements.join('; ')}`,
            409
          )
        }

        const newPassId = generateUniquePassId()
        const expiresAt = new Date(
          now.getTime() + validityDays * 24 * 60 * 60 * 1000
        )

        const [reissuedPass] = await Pass.create(
          [
            {
              passId: newPassId,
              workerId: worker._id,
              applicationId: worker.applicationId,
              status: 'ACTIVE',
              verificationTierAtIssuance: worker.verificationTier,
              issuedBy: {
                adminId: new mongoose.Types.ObjectId(actor.id),
                name: actor.name,
                role: actor.role,
              },
              issuedAt: now,
              expiresAt,
              reissuedFromPassId: currentPass.passId,
              statusHistory: [
                {
                  previousStatus,
                  newStatus: 'ACTIVE',
                  action: 'REISSUE',
                  actorId: new mongoose.Types.ObjectId(actor.id),
                  actorName: actor.name,
                  actorRole: actor.role,
                  reason: reason.trim(),
                  changedAt: now,
                },
              ],
            },
          ],
          { session }
        )

        await Worker.findOneAndUpdate(
          { _id: worker._id },
          { $set: { passStatus: 'ACTIVE', passId: newPassId } },
          { new: true, runValidators: true, session }
        )

        await recordAuditEvent({
          actor,
          action: 'WORKCRED_PASS_STATUS_CHANGED',
          targetType: 'WORKCRED_PASS',
          targetId: reissuedPass._id.toString(),
          targetReference: newPassId,
          summary: `Reissued WORKCRED Pass (${newPassId}) replacing ${currentPass.passId}`,
          outcome: 'SUCCESS',
          metadata: {
            previousStatus,
            newStatus: 'ACTIVE',
            previousPassId: currentPass.passId,
          },
          req,
          session,
        })

        await createWorkerNotification({
          workerId: worker._id,
          applicationId: worker.applicationId,
          eventKey: `PASS_REISSUED:${newPassId}`,
          category: 'PASS',
          title: 'WORKCRED Pass Reissued',
          message: `A new WORKCRED Pass (${newPassId}) has been issued and is now ACTIVE.`,
          session,
        })

        result = reissuedPass
        return
      }

      const VALID_TRANSITIONS = {
        SUSPEND: { from: ['ACTIVE'], to: 'SUSPENDED', set: { suspendedAt: now } },
        REVOKE: { from: ['ACTIVE', 'SUSPENDED'], to: 'REVOKED', set: { revokedAt: now } },
        EXPIRE: { from: ['ACTIVE'], to: 'EXPIRED', set: {} },
        REACTIVATE: { from: ['SUSPENDED'], to: 'ACTIVE', set: { suspendedAt: null } },
      }

      const rule = VALID_TRANSITIONS[action]
      if (!rule) {
        throw createHttpError('Invalid Pass lifecycle action', 400)
      }

      if (!rule.from.includes(previousStatus)) {
        throw createHttpError(
          `Cannot ${action} a Pass with status ${previousStatus}`,
          409
        )
      }

      if (action === 'REACTIVATE') {
        if (currentPass.expiresAt && new Date(currentPass.expiresAt) <= now) {
          throw createHttpError(
            'Cannot reactivate an expired Pass; reissue a new Pass instead',
            409
          )
        }
        const { eligible, missingRequirements } =
          await evaluatePassEligibility(workerId, session)
        if (!eligible) {
          throw createHttpError(
            `Worker is no longer eligible to reactivate Pass: ${missingRequirements.join('; ')}`,
            409
          )
        }
      }

      const updatedPass = await Pass.findOneAndUpdate(
        { _id: currentPass._id, status: previousStatus },
        {
          $set: { status: rule.to, ...rule.set },
          $push: {
            statusHistory: {
              previousStatus,
              newStatus: rule.to,
              action,
              actorId: new mongoose.Types.ObjectId(actor.id),
              actorName: actor.name,
              actorRole: actor.role,
              reason: reason.trim(),
              changedAt: now,
            },
          },
        },
        { new: true, runValidators: true, session }
      )

      await Worker.findOneAndUpdate(
        { _id: worker._id },
        { $set: { passStatus: rule.to } },
        { new: true, runValidators: true, session }
      )

      await recordAuditEvent({
        actor,
        action: 'WORKCRED_PASS_STATUS_CHANGED',
        targetType: 'WORKCRED_PASS',
        targetId: updatedPass._id.toString(),
        targetReference: updatedPass.passId,
        summary: `WORKCRED Pass (${updatedPass.passId}) changed from ${previousStatus} to ${rule.to}`,
        outcome: 'SUCCESS',
        metadata: {
          previousStatus,
          newStatus: rule.to,
          action,
        },
        req,
        session,
      })

      await createWorkerNotification({
        workerId: worker._id,
        applicationId: worker.applicationId,
        eventKey: `PASS:${action}:${updatedPass.passId}:${now.toISOString()}`,
        category: 'PASS',
        title: `WORKCRED Pass ${rule.to}`,
        message: `Your WORKCRED Pass (${updatedPass.passId}) status is now ${rule.to}.`,
        session,
      })

      result = updatedPass
    })

    return result
  } finally {
    await session.endSession()
  }
}

const getAdminPassSummary = async (workerId, actor) => {
  validateAdminActor(actor)
  if (!mongoose.isValidObjectId(workerId)) {
    throw createHttpError('Invalid worker ID', 400)
  }

  const { worker, eligible, missingRequirements } =
    await evaluatePassEligibility(workerId)

  const passes = await Pass.find({ workerId: worker._id })
    .sort({ createdAt: -1 })
    .lean()

  return {
    workerId: worker._id.toString(),
    applicationId: worker.applicationId,
    passStatus: worker.passStatus,
    passId: worker.passId || null,
    eligibility: {
      eligible,
      missingRequirements,
    },
    passes: passes.map((p) => ({
      id: p._id.toString(),
      passId: p.passId,
      status: p.status,
      verificationTierAtIssuance: p.verificationTierAtIssuance,
      issuedBy: {
        name: p.issuedBy?.name,
        role: p.issuedBy?.role,
      },
      issuedAt: p.issuedAt,
      expiresAt: p.expiresAt,
      suspendedAt: p.suspendedAt || null,
      revokedAt: p.revokedAt || null,
      reissuedFromPassId: p.reissuedFromPassId || null,
      statusHistory: p.statusHistory || [],
    })),
  }
}

const getWorkerPassWallet = async (workerId, mobileNumber) => {
  const worker = await Worker.findById(workerId)
    .select(
      [
        'applicationId',
        'fullName',
        'mobileNumber',
        'primaryTrade',
        'skills',
        'yearsOfExperience',
        'workingLocality',
        'applicationStatus',
        'verificationTier',
        'passStatus',
        'passId',
        'consent.selectiveDisclosurePass',
      ].join(' ')
    )
    .lean()

  if (!worker) {
    throw createHttpError('Worker account was not found', 404)
  }

  if (worker.mobileNumber !== mobileNumber) {
    throw createHttpError('Worker identity verification failed', 403)
  }

  let latestPass = null
  if (worker.passId) {
    latestPass = await Pass.findOne({ passId: worker.passId })
      .select('passId status verificationTierAtIssuance issuedAt expiresAt suspendedAt revokedAt')
      .lean()
  }

  const selectiveDisclosureEnabled = worker.consent?.selectiveDisclosurePass === true
  const hasIssuedPass = Boolean(worker.passId && worker.passStatus && worker.passStatus !== 'NOT_ISSUED')
  const publicVerificationPath =
    hasIssuedPass && selectiveDisclosureEnabled ? `/verify/${worker.passId}` : null

  return {
    applicationId: worker.applicationId,
    applicationStatus: worker.applicationStatus,
    fullName: worker.fullName,
    primaryTrade: worker.primaryTrade || null,
    skills: Array.isArray(worker.skills) ? worker.skills : [],
    yearsOfExperience: worker.yearsOfExperience ?? null,
    workingLocality: worker.workingLocality || null,
    verificationTier: worker.verificationTier || 'TIER_0',
    passStatus: worker.passStatus || 'NOT_ISSUED',
    passId: worker.passId || null,
    issuedAt: latestPass?.issuedAt || null,
    expiresAt: latestPass?.expiresAt || null,
    suspendedAt: latestPass?.suspendedAt || null,
    revokedAt: latestPass?.revokedAt || null,
    selectiveDisclosurePass: selectiveDisclosureEnabled,
    publicVerificationPath,
  }
}

export {
  evaluatePassEligibility,
  issueWorkcredPass,
  transitionPassStatus,
  getAdminPassSummary,
  getWorkerPassWallet,
}
