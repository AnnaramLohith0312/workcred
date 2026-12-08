
import mongoose from 'mongoose'
import AuditLog from '../models/AuditLog.js'

// ============================================
// SENSITIVE METADATA FILTER
// ============================================

// These keys must never be stored inside audit metadata.
// Actor identity is stored separately in the actor field.

const SENSITIVE_KEY_PATTERN =
  /password|token|secret|otp|aadhaar|aadhar|pan|mobile|phone|address|document|file|selfie|authorization|cookie/i

// ============================================
// METADATA SANITIZATION
// ============================================

const sanitizeMetadata = (value, depth = 0) => {
  // Prevent deeply nested or excessively complex metadata.
  if (depth > 3) {
    return '[OMITTED]'
  }

  if (value === null || value === undefined) {
    return value ?? null
  }

  if (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    if (typeof value === 'string') {
      return value.slice(0, 500)
    }

    return value
  }

  if (value instanceof Date) {
    return value
  }

  if (Array.isArray(value)) {
    return value
      .slice(0, 20)
      .map((item) => sanitizeMetadata(item, depth + 1))
  }

  if (typeof value === 'object') {
    const sanitized = {}

    for (const [key, item] of Object.entries(value)) {
      // Exclude sensitive fields.
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        continue
      }

      // Exclude MongoDB internal identifiers and prototype keys.
      if (
        key === '__proto__' ||
        key === 'constructor' ||
        key === 'prototype'
      ) {
        continue
      }

      sanitized[key.slice(0, 100)] =
        sanitizeMetadata(item, depth + 1)
    }

    return sanitized
  }

  // Do not serialize functions, symbols or other unsupported values.
  return '[OMITTED]'
}

// ============================================
// RECORD AUDIT EVENT
// ============================================

const recordAuditEvent = async ({
  actor,
  action,
  targetType,
  targetId = null,
  targetReference = null,
  summary,
  outcome = 'SUCCESS',
  metadata = {},
  req = null,
  session = null,
}) => {
  const isNonAdminActor = [
    'WORKER',
    'ATTESTOR',
    'AGENCY_USER',
    'VERIFIER_USER',
    'SYSTEM',
  ].includes(actor?.role)

  // Validate the trusted actor identity.
  if (isNonAdminActor) {
    if (!actor?.name) {
      throw new Error('Actor name is required for audit logging')
    }
  } else {
    if (
      !actor ||
      !actor.id ||
      !mongoose.isValidObjectId(actor.id)
    ) {
      throw new Error(
        'A valid authenticated Admin identity is required for audit logging'
      )
    }

    if (!actor.name || !actor.email || !actor.role) {
      throw new Error(
        'Complete Admin identity is required for audit logging'
      )
    }
  }

  // Only plain object metadata is accepted.
  const safeMetadata =
    metadata &&
    typeof metadata === 'object' &&
    !Array.isArray(metadata)
      ? sanitizeMetadata(metadata)
      : {}

  // Record request context without storing authentication credentials.
  const ipAddress = req?.ip
    ? String(req.ip).slice(0, 100)
    : null

  const userAgent = req?.get?.('user-agent')
    ? String(req.get('user-agent')).slice(0, 500)
    : null

  // Prepare the audit record.
  const auditPayload = {
    actor: {
      adminId: isNonAdminActor ? null : new mongoose.Types.ObjectId(actor.id),
      name: actor.name,
      email: isNonAdminActor ? (actor.email || null) : actor.email,
      role: actor.role,
    },

    action,
    targetType,
    targetId: targetId ? String(targetId) : null,
    targetReference,
    summary,
    outcome,
    metadata: safeMetadata,
    ipAddress,
    userAgent,
  }

  // Transaction-aware audit logging:
  // If a MongoDB session is supplied, the audit event is saved
  // inside the same transaction as the related business operation.
  //
  // This ensures that an application decision and its audit event
  // either both succeed or both roll back.

  let auditLog

  if (session) {
    const createdLogs = await AuditLog.create(
      [auditPayload],
      { session }
    )

    auditLog = createdLogs[0]
  } else {
    auditLog = await AuditLog.create(auditPayload)
  }

  return auditLog
}

// ============================================
// AUDIT LOG RETRIEVAL
// ============================================

const getAuditLogs = async (filters = {}) => {
  const {
    page = 1,
    limit = 10,
    action,
    outcome,
    actorId,
    targetReference,
    search,
    from,
    to,
  } = filters

  const currentPage = Number(page)
  const pageSize = Number(limit)

  const query = {}

  // Filter by action category.
  if (action) {
    query.action = action
  }

  // Filter by event outcome.
  if (outcome) {
    query.outcome = outcome
  }

  // Filter by administrator.
  if (actorId) {
    if (!mongoose.isValidObjectId(actorId)) {
      const error = new Error('Invalid Admin ID filter')
      error.statusCode = 400
      throw error
    }

    query['actor.adminId'] =
      new mongoose.Types.ObjectId(actorId)
  }

  // Filter by application or target reference.
  if (targetReference) {
    query.targetReference = targetReference
  }

  // Filter by date range.
  if (from || to) {
    query.createdAt = {}

    if (from) {
      query.createdAt.$gte = new Date(from)
    }

    if (to) {
      query.createdAt.$lte = new Date(to)
    }
  }

  // Search across event descriptions and administrator identity.
  if (search) {
    const escapedSearch = String(search).replace(
      /[.*+?^${}()|[\]\\]/g,
      '\\$&'
    )

    const searchRegex = new RegExp(escapedSearch, 'i')

    query.$or = [
      { summary: searchRegex },
      { targetReference: searchRegex },
      { 'actor.name': searchRegex },
      { 'actor.email': searchRegex },
    ]
  }

  const skip = (currentPage - 1) * pageSize

  // Retrieve records and total count together.
  const [logs, totalRecords] = await Promise.all([
    AuditLog.find(query)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(pageSize)
      .lean(),

    AuditLog.countDocuments(query),
  ])

  const totalPages = Math.ceil(totalRecords / pageSize)

  return {
    logs: logs.map((log) => ({
      id: log._id.toString(),

      actor: {
        adminId: log.actor.adminId.toString(),
        name: log.actor.name,
        email: log.actor.email,
        role: log.actor.role,
      },

      action: log.action,
      targetType: log.targetType,
      targetId: log.targetId,
      targetReference: log.targetReference,
      summary: log.summary,
      outcome: log.outcome,
      metadata: log.metadata || {},
      ipAddress: log.ipAddress,
      userAgent: log.userAgent,
      createdAt: log.createdAt,
    })),

    pagination: {
      currentPage,
      pageSize,
      totalRecords,
      totalPages,
      hasNextPage: currentPage < totalPages,
      hasPreviousPage: currentPage > 1,
    },

    filters: {
      action: action || null,
      outcome: outcome || null,
      actorId: actorId || null,
      targetReference: targetReference || null,
      search: search || null,
      from: from || null,
      to: to || null,
    },

    generatedAt: new Date(),
  }
}

// ============================================
// EXPORT SERVICE FUNCTIONS
// ============================================

export {
  recordAuditEvent,
  getAuditLogs,
}
