import Worker from '../models/Worker.js'
import Pass from '../models/Pass.js'

// Publicly permitted credential statuses.
const PUBLIC_PASS_STATUSES = [
  'ACTIVE',
  'EXPIRED',
  'SUSPENDED',
  'REVOKED',
]

const createNotFoundError = () => {
  const error = new Error(
    'No publicly verifiable WORKCRED Pass was found'
  )
  error.statusCode = 404
  return error
}

const getPublicPassById = async (passId) => {
  // Find only the fields needed for public verification.
  // Never retrieve or return database IDs, addresses, or contact details.
  const [worker, passRecord] = await Promise.all([
    Worker.findOne({ passId })
      .select([
        '-_id',
        'fullName',
        'primaryTrade',
        'skills',
        'yearsOfExperience',
        'verificationTier',
        'passStatus',
        'applicationStatus',
        'consent.selectiveDisclosurePass',
      ].join(' '))
      .lean(),
    Pass.findOne({ passId })
      .select('-_id passId status issuedAt expiresAt verificationTierAtIssuance')
      .lean(),
  ])

  // Unknown Pass IDs and non-public credentials receive
  // the same 404 response to prevent identifier enumeration.
  if (!worker) {
    throw createNotFoundError()
  }

  if (worker.consent?.selectiveDisclosurePass !== true) {
    throw createNotFoundError()
  }

  let effectiveStatus = passRecord?.status || worker.passStatus

  if (!PUBLIC_PASS_STATUSES.includes(effectiveStatus)) {
    throw createNotFoundError()
  }

  if (worker.applicationStatus !== 'APPROVED') {
    throw createNotFoundError()
  }

  // Enforce expiry timestamp even if status field has not been swept yet.
  if (
    effectiveStatus === 'ACTIVE' &&
    passRecord?.expiresAt &&
    new Date(passRecord.expiresAt).getTime() <= Date.now()
  ) {
    effectiveStatus = 'EXPIRED'
  }

  const showProfile = ['ACTIVE', 'EXPIRED'].includes(effectiveStatus)

  const result = {
    passId,
    status: effectiveStatus,
    checkedAt: new Date().toISOString(),
  }

  if (showProfile) {
    result.issuedAt = passRecord?.issuedAt || null
    result.expiresAt = passRecord?.expiresAt || null
    result.profile = {
      fullName: worker.fullName,
      primaryTrade: worker.primaryTrade || null,
      skills: Array.isArray(worker.skills)
        ? worker.skills
            .filter((skill) => typeof skill === 'string')
            .map((skill) => skill.trim().slice(0, 80))
            .filter(Boolean)
            .slice(0, 12)
        : [],
      yearsOfExperience:
        Number.isFinite(worker.yearsOfExperience)
          ? worker.yearsOfExperience
          : null,
      verificationTier:
        passRecord?.verificationTierAtIssuance || worker.verificationTier,
    }
  }

  return result
}

export {
  getPublicPassById,
}
