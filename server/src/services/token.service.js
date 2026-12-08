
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


// Token issued after successful Admin authentication.
const generateAdminAccessToken = (admin) => {
  return jwt.sign(
    {
      adminId: admin.id || admin._id.toString(),
      purpose: 'ADMIN_ACCESS',
    },
    getJwtSecret(),
    {
      algorithm: 'HS256',
      expiresIn: '1h',
      issuer: 'workcred-api',
      audience: 'workcred-admin-access',
    }
  )
}


// Token issued after successful Agency User authentication.
const generateAgencyAccessToken = (agencyUser) => {
  return jwt.sign(
    {
      agencyUserId: agencyUser.id || agencyUser._id.toString(),
      agencyId: agencyUser.agencyId.toString(),
      purpose: 'AGENCY_ACCESS',
    },
    getJwtSecret(),
    {
      algorithm: 'HS256',
      expiresIn: '2h',
      issuer: 'workcred-api',
      audience: 'workcred-agency-access',
    }
  )
}

// Token issued after successful Verifier User authentication.
const generateVerifierAccessToken = (verifierUser) => {
  return jwt.sign(
    {
      verifierUserId: verifierUser.id || verifierUser._id.toString(),
      verifierOrgId: verifierUser.verifierOrgId.toString(),
      purpose: 'VERIFIER_ACCESS',
    },
    getJwtSecret(),
    {
      algorithm: 'HS256',
      expiresIn: '4h',
      issuer: 'workcred-api',
      audience: 'workcred-verifier-access',
    }
  )
}

export {
  generateRegistrationToken,
  generateWorkerAccessToken,
  generateAdminAccessToken,
  generateAgencyAccessToken,
  generateVerifierAccessToken,
}