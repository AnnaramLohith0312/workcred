import {
  registerVerifierOrg,
  authenticateVerifierUser,
  listVerifierUsers,
  createVerifierUser,
  updateVerifierUserStatus,
  scanWorkerPassForVerifier,
  getVerifierAttestationChallenge,
  submitVerifierAttestation,
  getVerifierAuditLogs,
} from '../services/verifier.service.js'
import { generateVerifierAccessToken } from '../services/token.service.js'

const registerVerifierOrgHandler = async (req, res, next) => {
  try {
    const result = await registerVerifierOrg(req.validatedBody, req)
    return res.status(201).json({
      success: true,
      message: 'Verifier organisation registered successfully',
      data: result,
    })
  } catch (error) {
    next(error)
  }
}

const loginVerifierHandler = async (req, res, next) => {
  try {
    const { email, password } = req.validatedBody
    const { user, org } = await authenticateVerifierUser(email, password)
    const token = generateVerifierAccessToken(user)
    return res.status(200).json({
      success: true,
      message: 'Verifier login successful',
      data: { token, user, org },
    })
  } catch (error) {
    next(error)
  }
}

const getVerifierMeHandler = async (req, res) => {
  return res.status(200).json({
    success: true,
    message: 'Verifier profile retrieved',
    data: {
      user: req.verifierUser,
      org: req.verifierOrg,
    },
  })
}

const listVerifierUsersHandler = async (req, res, next) => {
  try {
    const users = await listVerifierUsers(req.verifierOrg.id)
    return res.status(200).json({
      success: true,
      message: 'Verifier users retrieved',
      data: { users },
    })
  } catch (error) {
    next(error)
  }
}

const createVerifierUserHandler = async (req, res, next) => {
  try {
    const user = await createVerifierUser({
      org: req.verifierOrg,
      actorUser: req.verifierUser,
      payload: req.validatedBody,
      req,
    })
    return res.status(201).json({
      success: true,
      message: 'Verifier user created',
      data: { user },
    })
  } catch (error) {
    next(error)
  }
}

const updateVerifierUserStatusHandler = async (req, res, next) => {
  try {
    const user = await updateVerifierUserStatus({
      org: req.verifierOrg,
      actorUser: req.verifierUser,
      targetUserId: req.params.userId,
      status: req.validatedBody.status,
      reason: req.validatedBody.reason,
      req,
    })
    return res.status(200).json({
      success: true,
      message: 'Verifier user status updated',
      data: { user },
    })
  } catch (error) {
    next(error)
  }
}

const scanPassHandler = async (req, res, next) => {
  try {
    const pass = await scanWorkerPassForVerifier({
      org: req.verifierOrg,
      actorUser: req.verifierUser,
      qrValue: req.validatedBody.qrValue,
      req,
    })
    return res.status(200).json({
      success: true,
      message: 'WORKCRED Pass verified',
      data: { pass },
    })
  } catch (error) {
    next(error)
  }
}

const getVerifierAttestationHandler = async (req, res, next) => {
  try {
    const challenge = await getVerifierAttestationChallenge({
      actorUser: req.verifierUser,
      challengeToken: req.params.challengeToken,
    })
    return res.status(200).json({
      success: true,
      message: 'Attestation challenge retrieved',
      data: { challenge },
    })
  } catch (error) {
    next(error)
  }
}

const submitVerifierAttestationHandler = async (req, res, next) => {
  try {
    const attestation = await submitVerifierAttestation({
      org: req.verifierOrg,
      actorUser: req.verifierUser,
      challengeToken: req.params.challengeToken,
      otp: req.validatedBody.otp,
      outcome: req.validatedBody.outcome,
      remarks: req.validatedBody.remarks,
      req,
    })
    return res.status(200).json({
      success: true,
      message: 'Work-log attestation recorded',
      data: { attestation },
    })
  } catch (error) {
    next(error)
  }
}

const getVerifierAuditLogsHandler = async (req, res, next) => {
  try {
    const result = await getVerifierAuditLogs(req.verifierOrg, {
      page: req.query.page,
      limit: req.query.limit,
    })
    return res.status(200).json({
      success: true,
      message: 'Verifier access and attestation logs retrieved',
      data: result,
    })
  } catch (error) {
    next(error)
  }
}

export {
  registerVerifierOrgHandler,
  loginVerifierHandler,
  getVerifierMeHandler,
  listVerifierUsersHandler,
  createVerifierUserHandler,
  updateVerifierUserStatusHandler,
  scanPassHandler,
  getVerifierAttestationHandler,
  submitVerifierAttestationHandler,
  getVerifierAuditLogsHandler,
}
