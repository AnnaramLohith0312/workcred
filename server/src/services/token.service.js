
import jwt from 'jsonwebtoken'

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET

  if (!secret) {
    throw new Error('JWT_SECRET is not configured')
  }

  return secret
}

// Short-lived token used only to create a worker application.
const generateRegistrationToken = (mobileNumber) => {
  return jwt.sign(
    {
      mobileNumber,
      purpose: 'WORKER_REGISTRATION',
    },
    getJwtSecret(),
    {
      algorithm: 'HS256',
      expiresIn: '10m',
      issuer: 'workcred-api',
      audience: 'workcred-worker-registration',
    }
  )
}

// Token issued after a worker application has been created.
// This token is used to access that worker's own account.
const generateWorkerAccessToken = (worker) => {
  return jwt.sign(
    {
      workerId: worker._id.toString(),
      mobileNumber: worker.mobileNumber,
      purpose: 'WORKER_ACCESS',
    },
    getJwtSecret(),
    {
      algorithm: 'HS256',
      expiresIn: '1h',
      issuer: 'workcred-api',
      audience: 'workcred-worker-access',
    }
  )
}

export {
  generateRegistrationToken,
  generateWorkerAccessToken,
}
