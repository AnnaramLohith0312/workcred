import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import Agency from '../models/Agency.js'
import AgencyUser from '../models/AgencyUser.js'

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET
  if (!secret) {
    throw new Error('JWT_SECRET is not configured')
  }
  return secret
}

const getBearerToken = (req) => {
  const authorization = req.headers.authorization
  if (!authorization || !authorization.startsWith('Bearer ')) {
    return null
  }
  return authorization.slice(7).trim()
}

const requireAgencyAccessToken = async (req, res, next) => {
  try {
    const token = getBearerToken(req)
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Agency authentication is required',
      })
    }

    const decoded = jwt.verify(token, getJwtSecret(), {
      algorithms: ['HS256'],
      issuer: 'workcred-api',
      audience: 'workcred-agency-access',
    })

    if (
      decoded.purpose !== 'AGENCY_ACCESS' ||
      typeof decoded.agencyUserId !== 'string' ||
      !mongoose.isValidObjectId(decoded.agencyUserId)
    ) {
      return res.status(401).json({
        success: false,
        message: 'Invalid agency access token',
      })
    }

    const agencyUser = await AgencyUser.findById(decoded.agencyUserId)
      .select('agencyId name email role status')
      .lean()

    if (!agencyUser) {
      return res.status(401).json({
        success: false,
        message: 'Agency user account was not found',
      })
    }

    if (agencyUser.status !== 'ACTIVE') {
      return res.status(403).json({
        success: false,
        message: 'Agency user account is suspended',
      })
    }

    const agency = await Agency.findById(agencyUser.agencyId)
      .select(
        'agencyCode legalName displayName registrationType registrationNumber city state contactEmail contactPhone verificationStatus verifiedAt'
      )
      .lean()

    if (!agency) {
      return res.status(401).json({
        success: false,
        message: 'Associated agency was not found',
      })
    }

    if (agency.verificationStatus === 'SUSPENDED') {
      return res.status(403).json({
        success: false,
        message: 'Agency account is suspended',
      })
    }

    if (agency.verificationStatus === 'REVOKED') {
      return res.status(403).json({
        success: false,
        message: 'Agency access has been revoked',
      })
    }

    req.agencyUser = {
      id: agencyUser._id.toString(),
      agencyId: agencyUser.agencyId.toString(),
      name: agencyUser.name,
      email: agencyUser.email,
      role: agencyUser.role,
    }

    req.agency = {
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
    }

    next()
  } catch {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired agency access token',
    })
  }
}

const requireVerifiedAgency = (req, res, next) => {
  if (!req.agency || req.agency.verificationStatus !== 'VERIFIED') {
    return res.status(403).json({
      success: false,
      message: 'Agency must be verified by WORKCRED Compliance before performing this action',
    })
  }
  next()
}

const requireAgencyRole = (...allowedRoles) => (req, res, next) => {
  if (!req.agencyUser || !allowedRoles.includes(req.agencyUser.role)) {
    return res.status(403).json({
      success: false,
      message: 'You do not have permission to perform this agency action',
    })
  }
  next()
}

export {
  requireAgencyAccessToken,
  requireVerifiedAgency,
  requireAgencyRole,
}
