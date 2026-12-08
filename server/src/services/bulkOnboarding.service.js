import { randomBytes } from 'node:crypto'
import mongoose from 'mongoose'
import Worker from '../models/Worker.js'
import BulkImportBatch from '../models/BulkImportBatch.js'
import BulkOnboardingInvite from '../models/BulkOnboardingInvite.js'
import { validateWorkerTradeAndSkills } from './taxonomy.service.js'
import { maskMobileNumber } from './otp.service.js'
import { recordAuditEvent } from './auditLog.service.js'
import { csvRowSchema } from '../validators/bulkOnboarding.validator.js'

const MAX_BATCH_ROWS = 100
const PREVIEW_TTL_MINUTES = 30
const REQUIRED_HEADERS = [
  'fullName',
  'mobileNumber',
  'primaryTrade',
  'skills',
  'yearsOfExperience',
  'city',
  'state',
  'preferredLanguage',
]

const createHttpError = (message, statusCode) => {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

const generateBatchId = () => {
  const year = new Date().getFullYear()
  const suffix = randomBytes(3).toString('hex').toUpperCase()
  return `IMP-${year}-${suffix}`
}

const normalizeIndianMobile = (raw) => {
  const trimmed = String(raw || '').trim()
  return trimmed.startsWith('+91') ? trimmed : `+91${trimmed}`
}

const hasFormulaInjection = (value) => /^[=@\t\r]/.test(String(value || '').trim())

// RFC-4180-compatible CSV line parser supporting quoted fields.
const parseCsvLine = (line) => {
  const cells = []
  let current = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }
  cells.push(current.trim())
  return cells
}

const parseCsvContent = (csvContent) => {
  const rawLines = String(csvContent || '')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)

  if (rawLines.length < 2) {
    throw createHttpError(
      'CSV must include a header row and at least one worker row',
      400
    )
  }

  const headers = parseCsvLine(rawLines[0])
  const missingHeaders = REQUIRED_HEADERS.filter((h) => !headers.includes(h))
  if (missingHeaders.length > 0) {
    throw createHttpError(
      `Missing required CSV columns: ${missingHeaders.join(', ')}`,
      400
    )
  }

  const dataLines = rawLines.slice(1)
  if (dataLines.length > MAX_BATCH_ROWS) {
    throw createHttpError(
      `Batch size exceeds the maximum limit of ${MAX_BATCH_ROWS} rows per import`,
      400
    )
  }

  return dataLines.map((line, index) => {
    const values = parseCsvLine(line)
    const rowObj = {}
    headers.forEach((h, colIdx) => {
      rowObj[h] = values[colIdx] ?? ''
    })
    return {
      rowNumber: index + 2,
      raw: rowObj,
    }
  })
}

const getBulkOnboardingCsvTemplate = () => {
  const header = REQUIRED_HEADERS.join(',')
  const sample1 = [
    '"Ramesh Kumar"',
    '+919876543210',
    'electrician',
    '"House wiring|Earthing"',
    '5',
    'Bengaluru',
    'Karnataka',
    'en',
  ].join(',')
  const sample2 = [
    '"Sita Devi"',
    '+919876543211',
    'plumber',
    '"Pipe fitting|Tap and valve repair"',
    '3',
    'Hyderabad',
    'Telangana',
    'te',
  ].join(',')

  return `${header}\n${sample1}\n${sample2}\n`
}

const toSafeBatchSummary = (batch) => ({
  batchId: batch.batchId,
  sourceType: batch.sourceType,
  fileName: batch.fileName,
  status: batch.status,
  totalRows: batch.totalRows,
  acceptedCount: batch.acceptedCount,
  rejectedCount: batch.rejectedCount,
  duplicateCount: batch.duplicateCount,
  existingWorkerCount: batch.existingWorkerCount,
  rowResults: batch.rowResults || [],
  previewExpiresAt: batch.previewExpiresAt,
  confirmedAt: batch.confirmedAt || null,
  createdAt: batch.createdAt,
})

const previewBulkOnboardingBatch = async ({
  csvContent,
  fileName = 'bulk-onboarding.csv',
  sourceType,
  agency = null,
  actor,
  req = null,
}) => {
  if (sourceType === 'AGENCY') {
    if (!agency || agency.verificationStatus !== 'VERIFIED') {
      throw createHttpError('Only verified agencies can perform bulk onboarding', 403)
    }
    if (actor?.role !== 'AGENCY_ADMIN') {
      throw createHttpError('Only agency administrators can initiate bulk imports', 403)
    }
  } else if (
    !actor?.id ||
    !['COMPLIANCE_LEAD', 'SENIOR_REVIEWER'].includes(actor.role)
  ) {
    throw createHttpError('Unauthorised administrator for bulk onboarding', 403)
  }

  const parsedRows = parseCsvContent(csvContent)

  // First pass: normalize candidate mobiles to batch-check DB existence.
  const candidateMobiles = []
  for (const r of parsedRows) {
    const rawMob = String(r.raw.mobileNumber || '').trim()
    if (/^(\+91)?[6-9]\d{9}$/.test(rawMob)) {
      candidateMobiles.push(normalizeIndianMobile(rawMob))
    }
  }

  const uniqueMobiles = [...new Set(candidateMobiles)]
  const [existingWorkers, existingInvites] =
    uniqueMobiles.length > 0
      ? await Promise.all([
          Worker.find({ mobileNumber: { $in: uniqueMobiles } })
            .select('mobileNumber')
            .lean(),
          BulkOnboardingInvite.find({
            mobileNumber: { $in: uniqueMobiles },
            status: 'INVITED_PENDING_OTP_AND_CONSENT',
          })
            .select('mobileNumber')
            .lean(),
        ])
      : [[], []]

  const existingMobileSet = new Set([
    ...existingWorkers.map((w) => w.mobileNumber),
    ...existingInvites.map((i) => i.mobileNumber),
  ])

  const seenInFile = new Set()
  const rowResults = []
  const stagedRows = []
  let acceptedCount = 0
  let rejectedCount = 0
  let duplicateCount = 0
  let existingWorkerCount = 0

  for (const { rowNumber, raw } of parsedRows) {
    const safeName = String(raw.fullName || '').trim().slice(0, 100) || null
    const rawMob = String(raw.mobileNumber || '').trim()
    const maskedMob = /^(\+91)?[6-9]\d{9}$/.test(rawMob)
      ? maskMobileNumber(normalizeIndianMobile(rawMob))
      : null

    if (
      hasFormulaInjection(raw.fullName) ||
      hasFormulaInjection(raw.city) ||
      hasFormulaInjection(raw.state)
    ) {
      rejectedCount++
      rowResults.push({
        rowNumber,
        fullName: safeName,
        maskedMobile: maskedMob,
        primaryTrade: String(raw.primaryTrade || '').trim() || null,
        status: 'REJECTED',
        errors: ['Unsafe formula prefix detected in text field'],
      })
      continue
    }

    const skillsArray = String(raw.skills || '')
      .split(/[|;]/)
      .map((s) => s.trim())
      .filter(Boolean)

    const validation = csvRowSchema.safeParse({
      fullName: raw.fullName,
      mobileNumber: raw.mobileNumber,
      primaryTrade: raw.primaryTrade,
      skills: skillsArray,
      yearsOfExperience: raw.yearsOfExperience,
      city: raw.city,
      state: raw.state,
      preferredLanguage: (raw.preferredLanguage || 'en').toLowerCase().trim(),
    })

    if (!validation.success) {
      rejectedCount++
      rowResults.push({
        rowNumber,
        fullName: safeName,
        maskedMobile: maskedMob,
        primaryTrade: String(raw.primaryTrade || '').trim() || null,
        status: 'REJECTED',
        errors: validation.error.issues.map((i) => i.message),
      })
      continue
    }

    const validData = validation.data
    const normalizedMobile = normalizeIndianMobile(validData.mobileNumber)

    // Validate trade & skills against TradeTaxonomy.
    let taxonomyResult
    try {
      taxonomyResult = await validateWorkerTradeAndSkills({
        primaryTrade: validData.primaryTrade,
        skills: validData.skills,
      })
    } catch (taxErr) {
      rejectedCount++
      rowResults.push({
        rowNumber,
        fullName: validData.fullName,
        maskedMobile: maskMobileNumber(normalizedMobile),
        primaryTrade: validData.primaryTrade,
        status: 'REJECTED',
        errors: [taxErr.message],
      })
      continue
    }

    // Intra-CSV duplicate check.
    if (seenInFile.has(normalizedMobile)) {
      duplicateCount++
      rowResults.push({
        rowNumber,
        fullName: validData.fullName,
        maskedMobile: maskMobileNumber(normalizedMobile),
        primaryTrade: taxonomyResult.primaryTrade,
        status: 'DUPLICATE_IN_FILE',
        errors: ['Duplicate mobile number within this CSV file'],
      })
      continue
    }
    seenInFile.add(normalizedMobile)

    // Existing worker / invite check.
    if (existingMobileSet.has(normalizedMobile)) {
      existingWorkerCount++
      rowResults.push({
        rowNumber,
        fullName: validData.fullName,
        maskedMobile: maskMobileNumber(normalizedMobile),
        primaryTrade: taxonomyResult.primaryTrade,
        status: 'EXISTING_WORKER',
        errors: ['Worker or active onboarding invite already exists for this mobile number'],
      })
      continue
    }

    acceptedCount++
    rowResults.push({
      rowNumber,
      fullName: validData.fullName,
      maskedMobile: maskMobileNumber(normalizedMobile),
      primaryTrade: taxonomyResult.primaryTrade,
      status: 'ACCEPTED',
      errors: [],
    })

    stagedRows.push({
      rowNumber,
      fullName: validData.fullName,
      mobileNumber: normalizedMobile,
      primaryTrade: taxonomyResult.primaryTrade,
      skills: taxonomyResult.skills,
      skillIds: taxonomyResult.skillIds,
      yearsOfExperience: validData.yearsOfExperience,
      workingLocality: `${validData.city}, ${validData.state}`,
      preferredLanguage: validData.preferredLanguage,
    })
  }

  const batchId = generateBatchId()
  const previewExpiresAt = new Date(Date.now() + PREVIEW_TTL_MINUTES * 60 * 1000)

  const batch = await BulkImportBatch.create({
    batchId,
    sourceType,
    agencyId: sourceType === 'AGENCY' ? new mongoose.Types.ObjectId(agency.id) : null,
    fileName: String(fileName || 'bulk-onboarding.csv').slice(0, 140),
    status: 'PREVIEWED',
    totalRows: parsedRows.length,
    acceptedCount,
    rejectedCount,
    duplicateCount,
    existingWorkerCount,
    rowResults,
    stagedRows,
    previewExpiresAt,
    initiatedBy: {
      actorId: actor.id,
      name: actor.name,
      role: actor.role,
    },
  })

  await recordAuditEvent({
    actor:
      sourceType === 'AGENCY'
        ? { name: actor.name, email: actor.email, role: 'AGENCY_USER' }
        : actor,
    action: 'BULK_ONBOARDING_PREVIEWED',
    targetType: 'SYSTEM',
    targetReference: batchId,
    summary: `Bulk onboarding preview ${batchId}: ${acceptedCount} accepted, ${rejectedCount} rejected, ${duplicateCount} duplicates, ${existingWorkerCount} existing`,
    outcome: 'SUCCESS',
    metadata: {
      batchId,
      sourceType,
      ...(sourceType === 'AGENCY' ? { agencyId: agency.id } : {}),
      totalRows: parsedRows.length,
      acceptedCount,
    },
    req,
  })

  return toSafeBatchSummary(batch)
}

const confirmBulkOnboardingBatch = async ({
  batchId,
  confirm,
  sourceType,
  agency = null,
  actor,
  req = null,
}) => {
  if (confirm !== true) {
    throw createHttpError('Explicit confirmation is required to import batch', 400)
  }

  if (sourceType === 'AGENCY') {
    if (!agency || agency.verificationStatus !== 'VERIFIED') {
      throw createHttpError('Only verified agencies can confirm bulk onboarding', 403)
    }
    if (actor?.role !== 'AGENCY_ADMIN') {
      throw createHttpError('Only agency administrators can confirm bulk imports', 403)
    }
  } else if (
    !actor?.id ||
    !['COMPLIANCE_LEAD', 'SENIOR_REVIEWER'].includes(actor.role)
  ) {
    throw createHttpError('Unauthorised administrator for bulk onboarding', 403)
  }

  const filter = { batchId: String(batchId || '').trim().toUpperCase(), sourceType }
  if (sourceType === 'AGENCY') {
    filter.agencyId = agency.id
  }

  const batch = await BulkImportBatch.findOne(filter).select('+stagedRows').lean()
  if (!batch) {
    throw createHttpError('Import batch was not found', 404)
  }

  if (batch.status !== 'PREVIEWED') {
    throw createHttpError(`Batch ${batch.batchId} has already been ${batch.status}`, 409)
  }

  if (new Date(batch.previewExpiresAt) <= new Date()) {
    await BulkImportBatch.updateOne(
      { _id: batch._id, status: 'PREVIEWED' },
      { $set: { status: 'EXPIRED' } }
    )
    throw createHttpError('Preview has expired. Please re-upload and preview again.', 400)
  }

  if (!batch.stagedRows || batch.stagedRows.length === 0) {
    throw createHttpError('No valid rows are available to import in this batch', 400)
  }

  const session = await mongoose.startSession()
  const now = new Date()
  let createdCount = 0
  let updatedBatch = null

  try {
    await session.withTransaction(async () => {
      const stagedMobiles = batch.stagedRows.map((r) => r.mobileNumber)
      const [existingWorkers, existingInvites] = await Promise.all([
        Worker.find({ mobileNumber: { $in: stagedMobiles } })
          .select('mobileNumber')
          .session(session)
          .lean(),
        BulkOnboardingInvite.find({
          mobileNumber: { $in: stagedMobiles },
          status: 'INVITED_PENDING_OTP_AND_CONSENT',
        })
          .select('mobileNumber')
          .session(session)
          .lean(),
      ])

      const skipSet = new Set([
        ...existingWorkers.map((w) => w.mobileNumber),
        ...existingInvites.map((i) => i.mobileNumber),
      ])

      const invitesToCreate = batch.stagedRows
        .filter((r) => !skipSet.has(r.mobileNumber))
        .map((r) => ({
          batchId: batch.batchId,
          sourceType,
          agencyId: sourceType === 'AGENCY' ? new mongoose.Types.ObjectId(agency.id) : null,
          fullName: r.fullName,
          mobileNumber: r.mobileNumber,
          primaryTrade: r.primaryTrade,
          skills: r.skills,
          skillIds: r.skillIds,
          yearsOfExperience: r.yearsOfExperience,
          workingLocality: r.workingLocality,
          preferredLanguage: r.preferredLanguage,
          requiresOtpVerification: true,
          requiresExplicitConsent: true,
          status: 'INVITED_PENDING_OTP_AND_CONSENT',
        }))

      if (invitesToCreate.length > 0) {
        await BulkOnboardingInvite.insertMany(invitesToCreate, { session })
        createdCount = invitesToCreate.length
      }

      updatedBatch = await BulkImportBatch.findOneAndUpdate(
        { _id: batch._id, status: 'PREVIEWED' },
        {
          $set: {
            status: 'CONFIRMED',
            acceptedCount: createdCount,
            confirmedBy: {
              actorId: actor.id,
              name: actor.name,
              role: actor.role,
            },
            confirmedAt: now,
          },
        },
        { new: true, session }
      ).lean()

      if (!updatedBatch) {
        throw createHttpError('Batch was already confirmed concurrently', 409)
      }

      await recordAuditEvent({
        actor:
          sourceType === 'AGENCY'
            ? { name: actor.name, email: actor.email, role: 'AGENCY_USER' }
            : actor,
        action: 'BULK_ONBOARDING_CONFIRMED',
        targetType: 'SYSTEM',
        targetReference: batch.batchId,
        summary: `Confirmed bulk onboarding batch ${batch.batchId} (${createdCount} invites created; OTP & consent required)`,
        outcome: 'SUCCESS',
        metadata: {
          batchId: batch.batchId,
          sourceType,
          ...(sourceType === 'AGENCY' ? { agencyId: agency.id } : {}),
          createdCount,
        },
        req,
        session,
      })
    })

    return toSafeBatchSummary(updatedBatch)
  } finally {
    await session.endSession()
  }
}

const listBulkOnboardingBatches = async ({ sourceType, agencyId = null }) => {
  const filter = { sourceType }
  if (sourceType === 'AGENCY') {
    filter.agencyId = agencyId
  }

  const batches = await BulkImportBatch.find(filter)
    .sort({ createdAt: -1 })
    .limit(25)
    .lean()

  return batches.map(toSafeBatchSummary)
}

export {
  MAX_BATCH_ROWS,
  getBulkOnboardingCsvTemplate,
  previewBulkOnboardingBatch,
  confirmBulkOnboardingBatch,
  listBulkOnboardingBatches,
}
