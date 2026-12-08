import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { Readable, Writable } from 'node:stream'
import mongoose from 'mongoose'

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-verification-tests'
process.env.CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || 'test-cloud'
process.env.CLOUDINARY_API_KEY = process.env.CLOUDINARY_API_KEY || 'test-key'
process.env.CLOUDINARY_API_SECRET = process.env.CLOUDINARY_API_SECRET || 'test-secret'

const { default: app } = await import('../src/app.js')
const { default: Worker } = await import('../src/models/Worker.js')
const { default: WorkerDocument } = await import('../src/models/WorkerDocument.js')
const { default: VerificationRecord } = await import('../src/models/VerificationRecord.js')
const { default: Admin } = await import('../src/models/Admin.js')
const { default: AuditLog } = await import('../src/models/AuditLog.js')
const { default: Notification } = await import('../src/models/Notification.js')
const {
  generateWorkerAccessToken,
  generateAdminAccessToken,
} = await import('../src/services/token.service.js')

const invokeApp = ({ method = 'GET', url, headers = {}, body = null }) =>
  new Promise((resolve, reject) => {
    const req = new http.IncomingMessage(null)
    req.method = method
    req.url = url
    req.originalUrl = url
    req.headers = Object.fromEntries(
      Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])
    )
    if (req.headers['content-type']?.includes('application/json') && body) {
      req.body = JSON.parse(body.toString('utf8'))
      req._body = true
    }
    req.socket = { remoteAddress: '127.0.0.1', encrypted: false }
    req.connection = req.socket

    const res = new http.ServerResponse(req)
    const resChunks = []
    res.assignSocket(
      new Writable({
        write(chunk, encoding, callback) {
          if (chunk) {
            resChunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding))
          }
          callback()
        },
      })
    )

    const originalEnd = res.end.bind(res)
    res.end = (chunk, encoding, cb) => {
      if (chunk) {
        resChunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding))
      }
      originalEnd(chunk, encoding, cb)
      const full = Buffer.concat(resChunks).toString('utf8')
      const headerEnd = full.indexOf('\r\n\r\n')
      const bodyStr = headerEnd >= 0 ? full.slice(headerEnd + 4) : full
      let parsed = null
      try {
        parsed = bodyStr ? JSON.parse(bodyStr) : null
      } catch {
        parsed = bodyStr
      }
      resolve({
        status: res.statusCode,
        json: async () => parsed,
      })
      return res
    }

    let pushed = false
    req._read = () => {
      if (pushed) return
      pushed = true
      if (body) req.push(body)
      req.complete = true
      req.push(null)
    }

    app.handle(req, res, (err) => {
      if (err) reject(err)
      else res.status(404).json({ success: false, message: 'Not found' })
    })
  })

const workerId = new mongoose.Types.ObjectId()
const reviewerId = new mongoose.Types.ObjectId()
const complianceId = new mongoose.Types.ObjectId()
const workerMobile = '+919876543266'

let workerState
let docsStore
let recordsStore
let auditStore

const makeQuery = (result) => ({
  select() { return this },
  sort() { return this },
  session() { return this },
  lean() { return Promise.resolve(result) },
  then(resolve, reject) {
    return Promise.resolve(result).then(resolve, reject)
  },
})

const resetState = () => {
  workerState = {
    _id: workerId,
    applicationId: 'WC-2026-VER01',
    fullName: 'Prakash Joshi',
    mobileNumber: workerMobile,
    applicationStatus: 'DRAFT',
    verificationTier: 'TIER_0',
    passStatus: 'NOT_ISSUED',
    consent: { statusAlerts: true },
  }
  docsStore = [
    {
      _id: new mongoose.Types.ObjectId(),
      workerId,
      documentType: 'IDENTITY_PROOF',
      originalFileName: 'id.pdf',
      reviewStatus: 'PENDING',
      uploadedAt: new Date(),
    },
  ]
  recordsStore = []
  auditStore = []
}

test.before(() => {
  mongoose.startSession = async () => ({
    async withTransaction(fn) { return fn() },
    async endSession() {},
  })

  Admin.findById = (id) => {
    if (String(id) === String(reviewerId)) {
      return makeQuery({
        _id: reviewerId,
        name: 'Senior Reviewer',
        email: 'senior@workcred.in',
        role: 'SENIOR_REVIEWER',
        status: 'ACTIVE',
      })
    }
    if (String(id) === String(complianceId)) {
      return makeQuery({
        _id: complianceId,
        name: 'Compliance Lead',
        email: 'lead@workcred.in',
        role: 'COMPLIANCE_LEAD',
        status: 'ACTIVE',
      })
    }
    return makeQuery(null)
  }

  Worker.findById = (id) =>
    makeQuery(String(id) === String(workerId) ? workerState : null)

  Worker.findOneAndUpdate = (filter, update) => {
    if (
      String(filter._id) !== String(workerId) ||
      workerState.verificationTier !== filter.verificationTier ||
      workerState.applicationStatus !== filter.applicationStatus
    ) {
      return makeQuery(null)
    }
    Object.assign(workerState, update.$set)
    return makeQuery({ ...workerState })
  }

  WorkerDocument.find = (filter) =>
    makeQuery(docsStore.filter((d) => String(d.workerId) === String(filter.workerId)))

  WorkerDocument.findOne = (filter) =>
    makeQuery(
      docsStore.find(
        (d) =>
          String(d._id) === String(filter._id) &&
          String(d.workerId) === String(filter.workerId)
      ) || null
    )

  VerificationRecord.find = (filter) =>
    makeQuery(recordsStore.filter((r) => String(r.workerId) === String(filter.workerId)))

  VerificationRecord.findById = (id) =>
    makeQuery(recordsStore.find((r) => String(r._id) === String(id)) || null)

  VerificationRecord.findOneAndUpdate = (filter, update) => {
    const rec = recordsStore.find((r) => {
      if (String(r._id) !== String(filter._id)) return false
      if (filter.status && r.status !== filter.status) return false
      return true
    })
    if (!rec) return makeQuery(null)
    if (update.$set) {
      for (const [k, v] of Object.entries(update.$set)) {
        if (k.startsWith('escalationDetails.')) {
          const sub = k.split('.')[1]
          rec.escalationDetails = rec.escalationDetails || {}
          rec.escalationDetails[sub] = v
        } else {
          rec[k] = v
        }
      }
    }
    if (update.$push?.humanReviewHistory) {
      rec.humanReviewHistory = rec.humanReviewHistory || []
      rec.humanReviewHistory.push(update.$push.humanReviewHistory)
    }
    return makeQuery(rec)
  }

  VerificationRecord.create = async (payload) => {
    const items = Array.isArray(payload) ? payload : [payload]
    const created = items.map((item) => ({
      _id: new mongoose.Types.ObjectId(),
      ...item,
      createdAt: new Date(),
    }))
    recordsStore.push(...created)
    return created
  }

  AuditLog.create = async (payload) => {
    const items = Array.isArray(payload) ? payload : [payload]
    auditStore.push(...items)
    return items
  }

  Notification.findOneAndUpdate = () => makeQuery(null)
})

test.beforeEach(() => {
  resetState()
})

const workerToken = () =>
  generateWorkerAccessToken({ _id: workerId.toString(), mobileNumber: workerMobile })

const reviewerToken = () =>
  generateAdminAccessToken({
    id: reviewerId.toString(),
    name: 'Senior Reviewer',
    email: 'senior@workcred.in',
    role: 'SENIOR_REVIEWER',
  })

const complianceToken = () =>
  generateAdminAccessToken({
    id: complianceId.toString(),
    name: 'Compliance Lead',
    email: 'lead@workcred.in',
    role: 'COMPLIANCE_LEAD',
  })

const postJson = (url, token, payload) => {
  const body = Buffer.from(JSON.stringify(payload))
  return invokeApp({
    method: 'POST',
    url,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      'Content-Type': 'application/json',
      'Content-Length': String(body.length),
    },
    body,
  })
}

test('1. Workers cannot access admin verification endpoints (401)', async () => {
  const res = await postJson(
    `/api/admin/providers/${workerId.toString()}/verification/tier`,
    workerToken(),
    { targetTier: 'TIER_1', reason: 'Attempting self-upgrade of verification tier.' }
  )
  assert.equal(res.status, 401)
})

test('2. Ineligible TIER_1 transition is blocked when document/app/evidence are incomplete (409)', async () => {
  // App is DRAFT and doc is PENDING
  const r1 = await postJson(
    `/api/admin/providers/${workerId.toString()}/verification/tier`,
    reviewerToken(),
    { targetTier: 'TIER_1', reason: 'Granting Tier 1 without approved application.' }
  )
  assert.equal(r1.status, 409)

  // App is APPROVED and doc is APPROVED, but no VerificationRecord exists yet
  workerState.applicationStatus = 'APPROVED'
  docsStore[0].reviewStatus = 'APPROVED'
  const r2 = await postJson(
    `/api/admin/providers/${workerId.toString()}/verification/tier`,
    reviewerToken(),
    { targetTier: 'TIER_1', reason: 'Application approved without verification record.' }
  )
  assert.equal(r2.status, 409)
})

test('3. Eligible TIER_1 -> TIER_2 -> TIER_3 progression, role guard, and no automatic Pass', async () => {
  workerState.applicationStatus = 'APPROVED'
  docsStore[0].reviewStatus = 'APPROVED'

  // Record TIER_1 evidence
  const rec1 = await postJson(
    `/api/admin/providers/${workerId.toString()}/verification/records`,
    reviewerToken(),
    {
      verificationType: 'IDENTITY_DOCUMENT_CHECK',
      targetTier: 'TIER_1',
      status: 'VERIFIED',
      sourceType: 'DOCUMENT_REVIEW',
      sourceReference: 'Approved IDENTITY_PROOF',
      decisionReason: 'Identity document matches profile details clearly.',
      documentId: docsStore[0]._id.toString(),
    }
  )
  assert.equal(rec1.status, 201)

  // Cannot skip directly to TIER_2 before TIER_1
  const skipRes = await postJson(
    `/api/admin/providers/${workerId.toString()}/verification/tier`,
    reviewerToken(),
    { targetTier: 'TIER_2', reason: 'Attempting to skip Tier 1 directly to Tier 2.' }
  )
  assert.equal(skipRes.status, 409)

  // Grant TIER_1
  const t1Res = await postJson(
    `/api/admin/providers/${workerId.toString()}/verification/tier`,
    reviewerToken(),
    { targetTier: 'TIER_1', reason: 'All Tier 1 identity requirements are verified.' }
  )
  assert.equal(t1Res.status, 200)
  assert.equal(workerState.verificationTier, 'TIER_1')
  assert.equal(workerState.passStatus, 'NOT_ISSUED')

  // Record TIER_2 skill review and grant TIER_2
  const rec2 = await postJson(
    `/api/admin/providers/${workerId.toString()}/verification/records`,
    reviewerToken(),
    {
      verificationType: 'SKILL_EXPERIENCE_REVIEW',
      targetTier: 'TIER_2',
      status: 'VERIFIED',
      sourceType: 'HUMAN_REVIEW',
      sourceReference: 'Skill & Trade Assessment',
      decisionReason: 'Reviewed trade skills and experience records thoroughly.',
    }
  )
  assert.equal(rec2.status, 201)

  const t2Res = await postJson(
    `/api/admin/providers/${workerId.toString()}/verification/tier`,
    reviewerToken(),
    { targetTier: 'TIER_2', reason: 'All Tier 2 skill and experience checks verified.' }
  )
  assert.equal(t2Res.status, 200)
  assert.equal(workerState.verificationTier, 'TIER_2')

  // SENIOR_REVIEWER cannot record POLICE_BACKGROUND_CHECK or grant TIER_3 (403)
  const forbiddenRec3 = await postJson(
    `/api/admin/providers/${workerId.toString()}/verification/records`,
    reviewerToken(),
    {
      verificationType: 'POLICE_BACKGROUND_CHECK',
      targetTier: 'TIER_3',
      status: 'VERIFIED',
      sourceType: 'AUTHORISED_EXTERNAL_CHECK',
      sourceReference: 'Telangana Police Clearance',
      decisionReason: 'Authorised police clearance certificate verified.',
    }
  )
  assert.equal(forbiddenRec3.status, 403)

  // COMPLIANCE_LEAD records POLICE_BACKGROUND_CHECK and grants TIER_3
  const rec3 = await postJson(
    `/api/admin/providers/${workerId.toString()}/verification/records`,
    complianceToken(),
    {
      verificationType: 'POLICE_BACKGROUND_CHECK',
      targetTier: 'TIER_3',
      status: 'VERIFIED',
      sourceType: 'AUTHORISED_EXTERNAL_CHECK',
      sourceReference: 'Telangana Police Clearance Ref',
      decisionReason: 'Authorised police verification certificate confirmed.',
    }
  )
  assert.equal(rec3.status, 201)

  const t3Res = await postJson(
    `/api/admin/providers/${workerId.toString()}/verification/tier`,
    complianceToken(),
    { targetTier: 'TIER_3', reason: 'All Tier 3 high-trust requirements verified.' }
  )
  assert.equal(t3Res.status, 200)
  assert.equal(workerState.verificationTier, 'TIER_3')
  assert.equal(workerState.passStatus, 'NOT_ISSUED')
  assert.equal(auditStore.filter((a) => a.action === 'VERIFICATION_TIER_CHANGED').length, 3)

  // Worker verification progress endpoint hides admin IDs
  const workerVerRes = await invokeApp({
    url: '/api/workers/me/verification',
    headers: { Authorization: `Bearer ${workerToken()}` },
  })
  assert.equal(workerVerRes.status, 200)
  const workerVerData = (await workerVerRes.json()).data
  assert.equal(workerVerData.currentTier, 'TIER_3')
  assert.equal(workerVerData.records.length, 3)
  assert.equal(workerVerData.records[0].reviewedBy, undefined)
})

test('4. Provenance classification, NEEDS_HUMAN_REVIEW, escalation, Compliance Lead resolution, and revalidation', async () => {
  workerState.applicationStatus = 'APPROVED'
  docsStore[0].reviewStatus = 'APPROVED'

  // Record ambiguous case needing human review
  const recRes = await postJson(
    `/api/admin/providers/${workerId.toString()}/verification/records`,
    reviewerToken(),
    {
      verificationType: 'IDENTITY_DOCUMENT_CHECK',
      targetTier: 'TIER_1',
      status: 'NEEDS_HUMAN_REVIEW',
      sourceType: 'HUMAN_REVIEW',
      sourceReference: 'Manual Name Mismatch Check',
      decisionReason: 'Spelling differs slightly between profile and ID card.',
    }
  )
  assert.equal(recRes.status, 201)
  const recordId = (await recRes.json()).data.record._id.toString()
  assert.equal(recordsStore[0].provenance.evidenceClassification, 'REVIEWED_EVIDENCE')

  // Cannot grant TIER_1 while NEEDS_HUMAN_REVIEW
  const blockedTier = await postJson(
    `/api/admin/providers/${workerId.toString()}/verification/tier`,
    reviewerToken(),
    { targetTier: 'TIER_1', reason: 'Trying to grant Tier 1 while ambiguous.' }
  )
  assert.equal(blockedTier.status, 409)

  // Escalate to Compliance Lead
  const escRes = await postJson(
    `/api/admin/verification/records/${recordId}/escalate`,
    reviewerToken(),
    { reason: 'Escalating spelling discrepancy to Compliance Lead.' }
  )
  assert.equal(escRes.status, 200)
  assert.equal(recordsStore[0].status, 'ESCALATED')
  assert.equal(recordsStore[0].humanReviewHistory.length, 2)

  // SENIOR_REVIEWER cannot resolve escalated verification record (403)
  const forbiddenResolve = await postJson(
    `/api/admin/verification/records/${recordId}/resolve`,
    reviewerToken(),
    { outcome: 'VERIFIED', reason: 'Senior reviewer trying to resolve escalation.' }
  )
  assert.equal(forbiddenResolve.status, 403)

  // COMPLIANCE_LEAD resolves escalated record as VERIFIED
  const resolveRes = await postJson(
    `/api/admin/verification/records/${recordId}/resolve`,
    complianceToken(),
    { outcome: 'VERIFIED', reason: 'Verified supporting name affidavit and approved.' }
  )
  assert.equal(resolveRes.status, 200)
  assert.equal(recordsStore[0].status, 'VERIFIED')
  assert.equal(recordsStore[0].humanReviewHistory.length, 3)

  // Flag for revalidation
  const revalRes = await postJson(
    `/api/admin/verification/records/${recordId}/revalidate`,
    reviewerToken(),
    { reason: 'Periodic audit requires document revalidation.' }
  )
  assert.equal(revalRes.status, 200)
  assert.equal(recordsStore[0].revalidationRequired, true)
  assert.equal(recordsStore[0].status, 'NEEDS_HUMAN_REVIEW')
  assert.equal(auditStore.filter((a) => a.action === 'VERIFICATION_ESCALATED').length, 1)
  assert.equal(auditStore.filter((a) => a.action === 'VERIFICATION_HUMAN_REVIEWED').length, 1)
  assert.equal(auditStore.filter((a) => a.action === 'VERIFICATION_REVALIDATION_FLAGGED').length, 1)
})
