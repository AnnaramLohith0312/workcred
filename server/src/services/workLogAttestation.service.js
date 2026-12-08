import { randomBytes, randomInt } from 'node:crypto'
import mongoose from 'mongoose'
import Worker from '../models/Worker.js'
import WorkLog from '../models/WorkLog.js'
import OtpChallenge from '../models/OtpChallenge.js'
import {
  hashOtp,
  compareOtp,
  maskMobileNumber,
  deliverOtpMessage,
} from './otp.service.js'
import { recordAuditEvent } from './auditLog.service.js'

const ATTESTATION_PURPOSE = 'WORKLOG_L2_ATTESTATION'
const ATTESTATION_TTL_MINUTES = 10
const MAX_ATTESTATION_ATTEMPTS = 5

const createHttpError = (message, statusCode) => {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

const normalizeIndianMobile = (raw) => {
  const trimmed = String(raw || '').trim()
  return trimmed.startsWith('+91') ? trimmed : `+91${trimmed}`
}

const formatAttestorLabel = ({ attestorType, attestorName, attestorOrg, maskedMobile }) => {
  const prefix = attestorType === 'RWA' ? 'RWA' : 'Client'
  const orgPart = attestorOrg ? ` (${attestorOrg})` : ''
  return `${prefix}: ${attestorName}${orgPart} [${maskedMobile}]`
}

const requestWorkLogAttestation = async ({
  workerId,
  mobileNumber,
  workLogId,
  attestorType,
  attestorName,
  attestorOrg = null,
  attestorMobile,
  req = null,
}) => {
  if (!mongoose.isValidObjectId(workLogId)) {
    throw createHttpError('Invalid work log ID', 400)
  }

  const worker = await Worker.findById(workerId)
    .select('_id mobileNumber applicationId fullName')
    .lean()

  if (!worker) {
    throw createHttpError('Worker account was not found', 404)
  }
  if (worker.mobileNumber !== mobileNumber) {
    throw createHttpError('Worker identity verification failed', 403)
  }

  const normalizedAttestorMobile = normalizeIndianMobile(attestorMobile)

  // Prevent worker self-attestation.
  if (normalizedAttestorMobile === worker.mobileNumber) {
    await recordAuditEvent({
      actor: {
        name: worker.fullName || worker.applicationId,
        role: 'WORKER',
      },
      action: 'WORKLOG_ATTESTATION_FAILED',
      targetType: 'WORKER',
      targetId: worker._id.toString(),
      targetReference: worker.applicationId,
      summary: 'Blocked worker self-attestation attempt on work log',
      outcome: 'FAILURE',
      metadata: {
        workLogId: String(workLogId),
        reason: 'SELF_ATTESTATION_BLOCKED',
      },
      req,
    })

    throw createHttpError(
      'Workers cannot self-attest their own work logs. Enter the client or RWA mobile number.',
      403
    )
  }

  const workLog = await WorkLog.findOne({ _id: workLogId, workerId }).lean()
  if (!workLog) {
    throw createHttpError('Work log was not found', 404)
  }

  if (workLog.evidenceLevel !== 'L1' || workLog.attestationStatus === 'ATTESTED') {
    throw createHttpError(
      'This work log is already attested or at a higher evidence level',
      409
    )
  }

  const otp = randomInt(100000, 1000000).toString()
  const otpHash = hashOtp(otp)
  const mobileHash = hashOtp(normalizedAttestorMobile)
  const maskedMobile = maskMobileNumber(normalizedAttestorMobile)
  const challengeToken = randomBytes(24).toString('hex')
  const now = new Date()
  const expiresAt = new Date(now.getTime() + ATTESTATION_TTL_MINUTES * 60 * 1000)

  // Deliver OTP through the configured provider before persisting active challenge.
  const deliveryProvider = await deliverOtpMessage({
    mobileNumber: normalizedAttestorMobile,
    otp,
    purpose: ATTESTATION_PURPOSE,
    contextLabel: `L2 work attestation (${workLog.workTitle})`,
    expiresInMinutes: ATTESTATION_TTL_MINUTES,
  })

  // Invalidate any prior unconsumed L2 attestation challenges for this work log.
  await OtpChallenge.deleteMany({
    workLogId: workLog._id,
    purpose: ATTESTATION_PURPOSE,
    consumedAt: null,
  })

  const challenge = await OtpChallenge.create({
    mobileNumber: normalizedAttestorMobile,
    purpose: ATTESTATION_PURPOSE,
    challengeToken,
    workLogId: workLog._id,
    workerId: worker._id,
    attestorType,
    attestorName: attestorName.trim(),
    attestorOrg: attestorOrg ? attestorOrg.trim() : null,
    maskedMobileNumber: maskedMobile,
    mobileHash,
    deliveryProvider,
    outcome: 'PENDING',
    otpHash,
    expiresAt,
    attempts: 0,
    maxAttempts: MAX_ATTESTATION_ATTEMPTS,
  })

  await WorkLog.findOneAndUpdate(
    { _id: workLog._id, workerId, evidenceLevel: 'L1' },
    {
      $set: {
        attestationStatus: 'PENDING_ATTESTATION',
        attestation: {
          challengeId: challenge._id,
          attestorType,
          attestorName: attestorName.trim(),
          attestorOrg: attestorOrg ? attestorOrg.trim() : null,
          maskedAttestorMobile: maskedMobile,
          attestorMobileHash: mobileHash,
          outcome: 'PENDING',
          remarks: null,
          requestedAt: now,
          attestedAt: null,
          deliveryProvider,
        },
      },
      $push: {
        updateHistory: {
          action: 'ATTESTATION_REQUESTED',
          changedFields: ['attestationStatus', 'attestation'],
          previousEvidenceLevel: workLog.evidenceLevel,
          newEvidenceLevel: workLog.evidenceLevel,
          note: `${attestorType} OTP attestation requested (${maskedMobile})`,
          changedByType: 'WORKER',
          changedAt: now,
        },
      },
    },
    { new: true, runValidators: true }
  )

  await recordAuditEvent({
    actor: {
      name: worker.fullName || worker.applicationId,
      role: 'WORKER',
    },
    action: 'WORKLOG_ATTESTATION_REQUESTED',
    targetType: 'WORKER',
    targetId: worker._id.toString(),
    targetReference: worker.applicationId,
    summary: `Requested ${attestorType} L2 OTP attestation for work log`,
    outcome: 'SUCCESS',
    metadata: {
      workLogId: workLog._id.toString(),
      attestorType,
      deliveryProvider,
    },
    req,
  })

  return {
    challengeToken,
    workLogId: workLog._id.toString(),
    attestorType,
    attestorName: attestorName.trim(),
    attestorOrg: attestorOrg ? attestorOrg.trim() : null,
    maskedAttestorMobile: maskedMobile,
    deliveryProvider,
    expiresAt,
    expiresInSeconds: ATTESTATION_TTL_MINUTES * 60,
  }
}

const getPublicAttestationChallenge = async (challengeToken) => {
  if (!/^[0-9a-f]{48}$/.test(String(challengeToken || ''))) {
    throw createHttpError('Invalid attestation link', 400)
  }

  const challenge = await OtpChallenge.findOne({
    challengeToken,
    purpose: ATTESTATION_PURPOSE,
  }).lean()

  if (!challenge) {
    throw createHttpError('Attestation challenge was not found', 404)
  }

  const [workLog, worker] = await Promise.all([
    WorkLog.findById(challenge.workLogId)
      .select(
        'workTitle workDescription trade skills completionDate locality evidenceLevel attestationStatus attestation'
      )
      .lean(),
    Worker.findById(challenge.workerId)
      .select('fullName applicationId')
      .lean(),
  ])

  if (!workLog || !worker) {
    throw createHttpError('Associated work log was not found', 404)
  }

  const now = new Date()
  let challengeState = 'ACTIVE'
  if (challenge.consumedAt) {
    challengeState = 'CONSUMED'
  } else if (new Date(challenge.expiresAt) <= now) {
    challengeState = 'EXPIRED'
  } else if (challenge.attempts >= challenge.maxAttempts) {
    challengeState = 'LOCKED'
  }

  const workerDisplayName = worker.fullName
    ? worker.fullName.split(/\s+/)[0]
    : 'Worker'

  return {
    challengeState,
    expiresAt: challenge.expiresAt,
    attemptsRemaining: Math.max(0, challenge.maxAttempts - challenge.attempts),
    attestorType: challenge.attestorType,
    attestorName: challenge.attestorName,
    attestorOrg: challenge.attestorOrg,
    maskedAttestorMobile: challenge.maskedMobileNumber,
    outcome: challenge.outcome,
    workLog: {
      workTitle: workLog.workTitle,
      workDescription: workLog.workDescription,
      trade: workLog.trade,
      skills: workLog.skills || [],
      completionDate: workLog.completionDate,
      locality: workLog.locality,
      evidenceLevel: workLog.evidenceLevel,
      attestationStatus: workLog.attestationStatus,
      attestedAt: workLog.attestation?.attestedAt || null,
    },
    workerSummary: {
      firstName: workerDisplayName,
      applicationReference: worker.applicationId,
    },
  }
}

const verifyWorkLogAttestation = async ({
  challengeToken,
  otp,
  outcome = 'ATTESTED',
  remarks = null,
  req = null,
}) => {
  if (!/^[0-9a-f]{48}$/.test(String(challengeToken || ''))) {
    throw createHttpError('Invalid attestation link', 400)
  }

  const now = new Date()
  const challenge = await OtpChallenge.findOne({
    challengeToken,
    purpose: ATTESTATION_PURPOSE,
  })
    .select('+otpHash +mobileHash')
    .lean()

  if (!challenge) {
    throw createHttpError('Attestation challenge was not found', 404)
  }

  if (challenge.consumedAt) {
    throw createHttpError('This attestation OTP has already been used', 409)
  }

  if (new Date(challenge.expiresAt) <= now) {
    throw createHttpError('Attestation OTP has expired', 400)
  }

  if (challenge.attempts >= challenge.maxAttempts) {
    throw createHttpError('Maximum OTP verification attempts exceeded', 429)
  }

  // Atomically reserve one verification attempt.
  const updatedChallenge = await OtpChallenge.findOneAndUpdate(
    {
      _id: challenge._id,
      consumedAt: null,
      expiresAt: { $gt: now },
      $expr: { $lt: ['$attempts', '$maxAttempts'] },
    },
    { $inc: { attempts: 1 } },
    { new: true }
  )
    .select('+otpHash +mobileHash')
    .lean()

  if (!updatedChallenge) {
    throw createHttpError('OTP expired or maximum verification attempts exceeded', 400)
  }

  const isValid = compareOtp(otp, updatedChallenge.otpHash)
  if (!isValid) {
    await recordAuditEvent({
      actor: {
        name: `${updatedChallenge.attestorType}: ${updatedChallenge.attestorName}`,
        role: 'ATTESTOR',
      },
      action: 'WORKLOG_ATTESTATION_FAILED',
      targetType: 'WORKER',
      targetId: updatedChallenge.workerId.toString(),
      summary: 'Invalid OTP submitted during L2 work-log attestation',
      outcome: 'FAILURE',
      metadata: {
        workLogId: updatedChallenge.workLogId.toString(),
        attempts: updatedChallenge.attempts,
        maxAttempts: updatedChallenge.maxAttempts,
      },
      req,
    })

    if (updatedChallenge.attempts >= updatedChallenge.maxAttempts) {
      throw createHttpError('Incorrect OTP. Maximum verification attempts exceeded.', 429)
    }
    throw createHttpError('Incorrect OTP', 400)
  }

  // Enforce non-self-attestation invariant at verification time too.
  const worker = await Worker.findById(updatedChallenge.workerId)
    .select('_id mobileNumber applicationId')
    .lean()

  if (!worker) {
    throw createHttpError('Associated worker account was not found', 404)
  }

  if (hashOtp(worker.mobileNumber) === updatedChallenge.mobileHash) {
    throw createHttpError('Self-attestation is not permitted', 403)
  }

  const session = await mongoose.startSession()
  let updatedWorkLog = null
  const verifiedAt = new Date()

  try {
    await session.withTransaction(async () => {
      const consumed = await OtpChallenge.updateOne(
        {
          _id: updatedChallenge._id,
          consumedAt: null,
          expiresAt: { $gt: verifiedAt },
        },
        {
          $set: {
            consumedAt: verifiedAt,
            outcome,
          },
        },
        { session }
      )

      if (consumed.modifiedCount !== 1) {
        throw createHttpError('This attestation OTP has already been used', 409)
      }

      const nextEvidenceLevel = outcome === 'ATTESTED' ? 'L2' : 'L1'
      const nextAttestationStatus = outcome === 'ATTESTED' ? 'ATTESTED' : 'DISPUTED'
      const attestedByLabel = formatAttestorLabel({
        attestorType: updatedChallenge.attestorType,
        attestorName: updatedChallenge.attestorName,
        attestorOrg: updatedChallenge.attestorOrg,
        maskedMobile: updatedChallenge.maskedMobileNumber,
      })

      const setFields = {
        evidenceLevel: nextEvidenceLevel,
        attestationStatus: nextAttestationStatus,
        'attestation.outcome': outcome,
        'attestation.remarks': remarks ? remarks.trim() : null,
        'attestation.attestedAt': verifiedAt,
      }

      if (outcome === 'ATTESTED') {
        setFields.provenance = {
          sourceType: 'CLIENT_RWA_OTP',
          attestedByLabel,
          recordedAt: verifiedAt,
        }
      }

      updatedWorkLog = await WorkLog.findOneAndUpdate(
        {
          _id: updatedChallenge.workLogId,
          workerId: updatedChallenge.workerId,
          evidenceLevel: 'L1',
        },
        {
          $set: setFields,
          $push: {
            updateHistory: {
              action: outcome === 'ATTESTED' ? 'ATTESTED_L2' : 'ATTESTATION_DISPUTED',
              changedFields: ['evidenceLevel', 'attestationStatus', 'attestation', 'provenance'],
              previousEvidenceLevel: 'L1',
              newEvidenceLevel: nextEvidenceLevel,
              note:
                outcome === 'ATTESTED'
                  ? `Verified by ${attestedByLabel}`
                  : `Disputed by ${attestedByLabel}`,
              changedByType: 'ATTESTOR',
              changedAt: verifiedAt,
            },
          },
        },
        { new: true, runValidators: true, session }
      ).lean()

      if (!updatedWorkLog) {
        throw createHttpError('Work log is no longer eligible for L2 attestation', 409)
      }

      await recordAuditEvent({
        actor: {
          name: `${updatedChallenge.attestorType}: ${updatedChallenge.attestorName}`,
          role: 'ATTESTOR',
        },
        action: 'WORKLOG_ATTESTATION_VERIFIED',
        targetType: 'WORKER',
        targetId: worker._id.toString(),
        targetReference: worker.applicationId,
        summary:
          outcome === 'ATTESTED'
            ? `Work log upgraded to L2 via ${updatedChallenge.attestorType} OTP attestation`
            : `Work log disputed during ${updatedChallenge.attestorType} OTP verification`,
        outcome: 'SUCCESS',
        metadata: {
          workLogId: updatedWorkLog._id.toString(),
          attestorType: updatedChallenge.attestorType,
          evidenceLevel: nextEvidenceLevel,
          attestationOutcome: outcome,
        },
        req,
        session,
      })
    })

    return {
      outcome,
      evidenceLevel: updatedWorkLog.evidenceLevel,
      attestationStatus: updatedWorkLog.attestationStatus,
      attestedAt: verifiedAt,
      maskedAttestorMobile: updatedChallenge.maskedMobileNumber,
      attestorType: updatedChallenge.attestorType,
      attestorName: updatedChallenge.attestorName,
      attestorOrg: updatedChallenge.attestorOrg,
    }
  } finally {
    await session.endSession()
  }
}

export {
  requestWorkLogAttestation,
  getPublicAttestationChallenge,
  verifyWorkLogAttestation,
}
