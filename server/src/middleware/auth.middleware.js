
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'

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

// Authentication for creating a worker application.
const requireRegistrationToken = (req, res, next) => {
  try {
    const token = getBearerToken(req)

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Registration token is required',
      })
    }

    const decoded = jwt.verify(token, getJwtSecret(), {
      algorithms: ['HS256'],
      issuer: 'workcred-api',
      audience: 'workcred-worker-registration',
    })

    if (
      decoded.purpose !== 'WORKER_REGISTRATION' ||
      typeof decoded.mobileNumber !== 'string'
    ) {
      return res.status(401).json({
        success: false,
        message: 'Invalid registration token',
      })
    }

    req.auth = {
      mobileNumber: decoded.mobileNumber,
      purpose: decoded.purpose,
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
        message: 'Invalid or expired registration token',
      })
    }

    next(error)
  }
}

// Authentication for an already registered worker.
const requireWorkerAccessToken = (req, res, next) => {
  try {
    const token = getBearerToken(req)

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Worker authentication is required',
      })
    }

    const decoded = jwt.verify(token, getJwtSecret(), {
      algorithms: ['HS256'],
      issuer: 'workcred-api',
      audience: 'workcred-worker-access',
    })

    if (
      decoded.purpose !== 'WORKER_ACCESS' ||
      typeof decoded.workerId !== 'string' ||
      !mongoose.isValidObjectId(decoded.workerId) ||
      typeof decoded.mobileNumber !== 'string'
    ) {
      return res.status(401).json({
        success: false,
        message: 'Invalid worker access token',
      })
    }

    req.auth = {
      workerId: decoded.workerId,
      mobileNumber: decoded.mobileNumber,
      purpose: decoded.purpose,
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
        message: 'Worker session is invalid or expired',
      })
    }

    next(error)
  }
}

export {
  requireRegistrationToken,
  requireWorkerAccessToken,
}
