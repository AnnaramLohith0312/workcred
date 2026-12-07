
import Worker from '../models/Worker.js'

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
  // Never retrieve or return the complete Worker document.
  const worker = await Worker.findOne({ passId })
    .select([
      'fullName',
      'primaryTrade',
      'skills',
      'yearsOfExperience',
      'verificationTier',
      'passStatus',
      'applicationStatus',
      'consent.selectiveDisclosurePass',
    ].join(' '))
    .lean()

  // Unknown Pass IDs and non-public credentials receive
  // the same response to avoid exposing private records.
  if (!worker) {
    throw createNotFoundError()
  }

  if (worker.consent?.selectiveDisclosurePass !== true) {
    throw createNotFoundError()
  }

  if (!PUBLIC_PASS_STATUSES.includes(worker.passStatus)) {
    throw createNotFoundError()
  }

  // A publicly verifiable credential must belong to
  // an approved worker application.
  if (worker.applicationStatus !== 'APPROVED') {
    const error = new Error(
      'The Pass record is not eligible for public verification'
    )
    error.statusCode = 409
    throw error
  }

  const showProfile = [
    'ACTIVE',
    'EXPIRED',
  ].includes(worker.passStatus)

  // Construct an explicit public response.
  // Do not spread the database document here.
  const result = {
    passId,
    status: worker.passStatus,
    checkedAt: new Date().toISOString(),
  }

  if (showProfile) {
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
      verificationTier: worker.verificationTier,
    }
  }

  return result
}

export {
  getPublicPassById,
}
