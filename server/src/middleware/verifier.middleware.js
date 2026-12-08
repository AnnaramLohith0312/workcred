import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import VerifierOrg from '../models/VerifierOrg.js'
import VerifierUser from '../models/VerifierUser.js'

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

const requireVerifierAccessToken = async (req, res, next) => {
  try {
    const token = getBearerToken(req)
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Verifier authentication is required',
      })
    }

    const decoded = jwt.verify(token, getJwtSecret(), {
      algorithms: ['HS256'],
      issuer: 'workcred-api',
      audience: 'workcred-verifier-access',
    })

    if (
      decoded.purpose !== 'VERIFIER_ACCESS' ||
      typeof decoded.verifierUserId !== 'string' ||
      !mongoose.isValidObjectId(decoded.verifierUserId)
    ) {
      return res.status(401).json({
        success: false,
        message: 'Invalid verifier access token',
      })
    }

    const verifierUser = await VerifierUser.findById(decoded.verifierUserId)
      .select('verifierOrgId name email role status')
      .lean()

    if (!verifierUser) {
      return res.status(401).json({
        success: false,
        message: 'Verifier user account was not found',
      })
    }

    if (verifierUser.status !== 'ACTIVE') {
      return res.status(403).json({
        success: false,
        message: 'Verifier user account is suspended',
      })
    }

    const org = await VerifierOrg.findById(verifierUser.verifierOrgId)
      .select('orgCode orgName orgType city state status')
      .lean()

    if (!org) {
      return res.status(401).json({
        success: false,
        message: 'Associated verifier organisation was not found',
      })
    }

    if (org.status === 'SUSPENDED') {
      return res.status(403).json({
        success: false,
        message: 'Verifier organisation is suspended',
      })
    }

    if (org.status === 'REVOKED') {
      return res.status(403).json({
        success: false,
        message: 'Verifier organisation access has been revoked',
      })
    }

    req.verifierUser = {
      id: verifierUser._id.toString(),
      verifierOrgId: verifierUser.verifierOrgId.toString(),
      name: verifierUser.name,
      email: verifierUser.email,
      role: verifierUser.role,
    }

    req.verifierOrg = {
      id: org._id.toString(),
      orgCode: org.orgCode,
      orgName: org.orgName,
      orgType: org.orgType,
      city: org.city,
      state: org.state,
      status: org.status,
    }

    next()
  } catch {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired verifier access token',
    })
  }
}

const requireVerifierRole = (...allowedRoles) => (req, res, next) => {
  if (!req.verifierUser || !allowedRoles.includes(req.verifierUser.role)) {
    return res.status(403).json({
      success: false,
      message: 'You do not have permission to perform this verifier action',
    })
  }
  next()
}

export {
  requireVerifierAccessToken,
  requireVerifierRole,
}
