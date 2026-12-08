import {
  registerAgency,
  authenticateAgencyUser,
  createAgencyUser,
  linkWorkerToAgency,
  getAgencyWorkerLinks,
  endAgencyWorkerLink,
  getAgencyWorkLogs,
  attestWorkLogL3,
  correctWorkLogL3,
  revokeWorkLogL3,
  updateAgencyProfile,
  listAgencyUsers,
  updateAgencyUserStatus,
  getAgencyAuditLogs,
} from '../services/agency.service.js'
import { generateAgencyAccessToken } from '../services/token.service.js'

const registerAgencyHandler = async (req, res, next) => {
  try {
    const result = await registerAgency(req.validatedBody, req)
    return res.status(201).json({
      success: true,
      message: 'Agency registered and awaiting WORKCRED verification',
      data: result,
    })
  } catch (error) {
    next(error)
  }
}

const loginAgencyHandler = async (req, res, next) => {
  try {
    const { email, password } = req.validatedBody
    const { user, agency } = await authenticateAgencyUser(email, password)
    const token = generateAgencyAccessToken(user)
    return res.status(200).json({
      success: true,
      message: 'Agency login successful',
      data: {
        token,
        user,
        agency,
      },
    })
  } catch (error) {
    next(error)
  }
}

const getAgencyMeHandler = async (req, res) => {
  return res.status(200).json({
    success: true,
    message: 'Agency profile retrieved',
    data: {
      user: req.agencyUser,
      agency: req.agency,
    },
  })
}

const addAgencyUserHandler = async (req, res, next) => {
  try {
    const user = await createAgencyUser({
      agency: req.agency,
      actorUser: req.agencyUser,
      payload: req.validatedBody,
    })
    return res.status(201).json({
      success: true,
      message: 'Agency team member created',
      data: { user },
    })
  } catch (error) {
    next(error)
  }
}

const listAgencyWorkersHandler = async (req, res, next) => {
  try {
    const links = await getAgencyWorkerLinks(req.agency.id, {
      status: req.query.status || null,
      search: req.query.search || '',
    })
    return res.status(200).json({
      success: true,
      message: 'Agency worker directory retrieved',
      data: { links },
    })
  } catch (error) {
    next(error)
  }
}

const linkWorkerHandler = async (req, res, next) => {
  try {
    const link = await linkWorkerToAgency({
      agency: req.agency,
      actorUser: req.agencyUser,
      applicationId: req.validatedBody.applicationId,
      relationshipType: req.validatedBody.relationshipType,
      req,
    })
    return res.status(201).json({
      success: true,
      message: 'Worker link requested (awaiting worker confirmation)',
      data: { link },
    })
  } catch (error) {
    next(error)
  }
}

const endWorkerLinkHandler = async (req, res, next) => {
  try {
    const link = await endAgencyWorkerLink({
      agency: req.agency,
      actorUser: req.agencyUser,
      linkId: req.params.linkId,
      reason: req.validatedBody.reason,
      req,
    })
    return res.status(200).json({
      success: true,
      message: 'Worker relationship ended',
      data: { link },
    })
  } catch (error) {
    next(error)
  }
}

const getAgencyWorkLogsHandler = async (req, res, next) => {
  try {
    const workLogs = await getAgencyWorkLogs(req.agency.id)
    return res.status(200).json({
      success: true,
      message: 'Linked workers work logs retrieved',
      data: { workLogs },
    })
  } catch (error) {
    next(error)
  }
}

const attestWorkLogL3Handler = async (req, res, next) => {
  try {
    const workLog = await attestWorkLogL3({
      agency: req.agency,
      actorUser: req.agencyUser,
      workLogId: req.params.workLogId,
      evidenceReference: req.validatedBody.evidenceReference,
      remarks: req.validatedBody.remarks,
      req,
    })
    return res.status(200).json({
      success: true,
      message: 'Work log attested to L3 by agency',
      data: { workLog },
    })
  } catch (error) {
    next(error)
  }
}

const correctWorkLogL3Handler = async (req, res, next) => {
  try {
    const workLog = await correctWorkLogL3({
      agency: req.agency,
      actorUser: req.agencyUser,
      workLogId: req.params.workLogId,
      evidenceReference: req.validatedBody.evidenceReference,
      remarks: req.validatedBody.remarks,
      reason: req.validatedBody.reason,
      req,
    })
    return res.status(200).json({
      success: true,
      message: 'L3 agency attestation updated',
      data: { workLog },
    })
  } catch (error) {
    next(error)
  }
}

const revokeWorkLogL3Handler = async (req, res, next) => {
  try {
    const workLog = await revokeWorkLogL3({
      agency: req.agency,
      actorUser: req.agencyUser,
      workLogId: req.params.workLogId,
      reason: req.validatedBody.reason,
      req,
    })
    return res.status(200).json({
      success: true,
      message: 'L3 agency attestation revoked',
      data: { workLog },
    })
  } catch (error) {
    next(error)
  }
}

const updateAgencyProfileHandler = async (req, res, next) => {
  try {
    const agency = await updateAgencyProfile({
      agency: req.agency,
      actorUser: req.agencyUser,
      payload: req.validatedBody,
      req,
    })
    return res.status(200).json({
      success: true,
      message: 'Agency profile updated',
      data: { agency },
    })
  } catch (error) {
    next(error)
  }
}

const listAgencyUsersHandler = async (req, res, next) => {
  try {
    const users = await listAgencyUsers(req.agency.id)
    return res.status(200).json({
      success: true,
      message: 'Agency team members retrieved',
      data: { users },
    })
  } catch (error) {
    next(error)
  }
}

const updateAgencyUserStatusHandler = async (req, res, next) => {
  try {
    const user = await updateAgencyUserStatus({
      agency: req.agency,
      actorUser: req.agencyUser,
      targetUserId: req.params.userId,
      status: req.validatedBody.status,
      reason: req.validatedBody.reason,
      req,
    })
    return res.status(200).json({
      success: true,
      message: 'Agency user access updated',
      data: { user },
    })
  } catch (error) {
    next(error)
  }
}

const getAgencyAuditLogsHandler = async (req, res, next) => {
  try {
    const result = await getAgencyAuditLogs(req.agency, {
      page: req.query.page,
      limit: req.query.limit,
    })
    return res.status(200).json({
      success: true,
      message: 'Agency audit history retrieved',
      data: result,
    })
  } catch (error) {
    next(error)
  }
}

export {
  registerAgencyHandler,
  loginAgencyHandler,
  getAgencyMeHandler,
  addAgencyUserHandler,
  listAgencyWorkersHandler,
  linkWorkerHandler,
  endWorkerLinkHandler,
  getAgencyWorkLogsHandler,
  attestWorkLogL3Handler,
  correctWorkLogL3Handler,
  revokeWorkLogL3Handler,
  updateAgencyProfileHandler,
  listAgencyUsersHandler,
  updateAgencyUserStatusHandler,
  getAgencyAuditLogsHandler,
}
