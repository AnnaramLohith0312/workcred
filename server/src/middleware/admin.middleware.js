import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'

import Admin from '../models/Admin.js'

// ============================================
// ADMIN JWT CONFIGURATION
// ============================================

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET

  if (!secret) {
    throw new Error('JWT_SECRET is not configured')
  }

  return secret
}

// ============================================
// BEARER TOKEN EXTRACTION
// ============================================

const getBearerToken = (req) => {
  const authorization = req.headers.authorization

  if (!authorization || !authorization.startsWith('Bearer ')) {
    return null
  }

  return authorization.slice(7).trim()
}

// ============================================
// ADMIN AUTHENTICATION
// ============================================

const requireAdminAccessToken = async (req, res, next) => {
  try {
    const token = getBearerToken(req)

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Admin authentication is required',
      })
    }

    // Verify Admin-specific JWT.
    const decoded = jwt.verify(token, getJwtSecret(), {
      algorithms: ['HS256'],
      issuer: 'workcred-api',
      audience: 'workcred-admin-access',
    })

    // Validate token purpose and identity.
    if (
      decoded.purpose !== 'ADMIN_ACCESS' ||
      typeof decoded.adminId !== 'string' ||
      !mongoose.isValidObjectId(decoded.adminId)
    ) {
      return res.status(401).json({
        success: false,
        message: 'Invalid Admin access token',
      })
    }

    // Retrieve the current Admin account from MongoDB.
    const admin = await Admin.findById(decoded.adminId)
      .select('name email role status')
      .lean()

    if (!admin) {
      return res.status(401).json({
        success: false,
        message: 'Admin account was not found',
      })
    }

    // Immediately block suspended Admin accounts.
    if (admin.status !== 'ACTIVE') {
      return res.status(403).json({
        success: false,
        message: 'Admin account is suspended',
      })
    }

    // Attach trusted database identity to the request.
    req.admin = {
      id: admin._id.toString(),
      name: admin.name,
      email: admin.email,
      role: admin.role,
    }

    next()
  } catch (error) {
    if (
      error.name === 'TokenExpiredError' ||
      error.name === 'JsonWebTokenError' ||
      error.name === 'NotBeforeError'
    ) {
      return res.status(401).json({
        success: false,
        message: 'Admin session is invalid or expired',
      })
    }

    next(error)
  }
}

// ============================================
// ADMIN ROLE AUTHORIZATION
// ============================================

const VALID_ADMIN_ROLES = [
  'SENIOR_REVIEWER',
  'COMPLIANCE_LEAD',
]

const requireAdminRole = (...allowedRoles) => {

  if (
    allowedRoles.length === 0 ||
    allowedRoles.some((role) => !VALID_ADMIN_ROLES.includes(role))
  ) {
    throw new Error('Invalid Admin role configuration')
  }

  return (req, res, next) => {

    if (!req.admin) {
      return res.status(401).json({
        success: false,
        message: 'Admin authentication is required',
      })
    }

    if (!allowedRoles.includes(req.admin.role)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to perform this action',
      })
    }

    next()
  }
}

// ============================================
// EXPORT MIDDLEWARE
// ============================================

export {
  requireAdminAccessToken,
  requireAdminRole,
}
