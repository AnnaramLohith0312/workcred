import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { Writable } from 'node:stream'
import mongoose from 'mongoose'

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-pass-tests'
process.env.CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || 'test-cloud'
process.env.CLOUDINARY_API_KEY = process.env.CLOUDINARY_API_KEY || 'test-key'
process.env.CLOUDINARY_API_SECRET = process.env.CLOUDINARY_API_SECRET || 'test-secret'

const { default: app } = await import('../src/app.js')
const { default: Worker } = await import('../src/models/Worker.js')
const { default: WorkerDocument } = await import('../src/models/WorkerDocument.js')
const { default: VerificationRecord } = await import('../src/models/VerificationRecord.js')
const { default: Pass } = await import('../src/models/Pass.js')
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
const workerMobile = '+919876543219'

let workerState
let docsStore
let verRecordsStore
let passesStore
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
    applicationId: 'WC-2026-PASS01',
    fullName: 'Arjun Mehta',
    mobileNumber: workerMobile,
    applicationStatus: 'APPROVED',
    verificationTier: 'TIER_0',
    passStatus: 'NOT_ISSUED',
    passId: null,
    consent: { statusAlerts: true },
  }
  docsStore = [
    {
      _id: new mongoose.Types.ObjectId(),
      workerId,
      documentType: 'IDENTITY_PROOF',
      reviewStatus: 'APPROVED',
    },
  ]
  verRecordsStore = [
    {
      _id: new mongoose.Types.ObjectId(),
      workerId,
      status: 'VERIFIED',
      revalidationRequired: false,
      expiresAt: new Date(Date.now() + 86400000 * 30),
    },
  ]
  passesStore = []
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
    if (String(filter._id) !== String(workerId)) return makeQuery(null)
    Object.assign(workerState, update.$set)
    return makeQuery({ ...workerState })
  }

  WorkerDocument.find = (filter) =>
    makeQuery(
      docsStore.filter(
        (d) =>
          String(d.workerId) === String(filter.workerId) &&
          (!filter.documentType || d.documentType === filter.documentType) &&
          (!filter.reviewStatus || d.reviewStatus === filter.reviewStatus)
      )
    )

  VerificationRecord.find = (filter) =>
    makeQuery(
      verRecordsStore.filter(
        (r) =>
          String(r.workerId) === String(filter.workerId) &&
          (!filter.status || r.status === filter.status) &&
          (filter.revalidationRequired === undefined ||
            r.revalidationRequired === filter.revalidationRequired)
      )
    )

  Pass.findOne = (filter) => {
    const found = passesStore.find((p) => {
      if (filter.workerId && String(p.workerId) !== String(filter.workerId)) return false
      if (filter.status && p.status !== filter.status) return false
      if (filter.passId && p.passId !== filter.passId) return false
      return true
    }) || null
    return makeQuery(found)
  }

  Pass.find = (filter) =>
    makeQuery(passesStore.filter((p) => String(p.workerId) === String(filter.workerId)))

  Pass.create = async (payload) => {
    const items = Array.isArray(payload) ? payload : [payload]
    const created = items.map((item) => ({
      _id: new mongoose.Types.ObjectId(),
      ...item,
      createdAt: new Date(),
    }))
    passesStore.push(...created)
    return created
  }

  Pass.findOneAndUpdate = (filter, update) => {
    const p = passesStore.find(
      (item) => String(item._id) === String(filter._id) && item.status === filter.status
    )
    if (!p) return makeQuery(null)
    if (update.$set) Object.assign(p, update.$set)
    if (update.$push?.statusHistory) p.statusHistory.push(update.$push.statusHistory)
    return makeQuery(p)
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

test('1. Workers cannot issue a Pass (401)', async () => {
  const res = await postJson(
    `/api/admin/providers/${workerId.toString()}/pass/issue`,
    workerToken(),
    { reason: 'Worker attempting self-issuance of Pass.' }
  )
  assert.equal(res.status, 401)
})

test('2. Approved application at TIER_0 cannot be issued a Pass (409)', async () => {
  const res = await postJson(
    `/api/admin/providers/${workerId.toString()}/pass/issue`,
    reviewerToken(),
    { reason: 'Attempting Pass issuance before TIER_1 verification.' }
  )
  assert.equal(res.status, 409)
  assert.equal(workerState.passStatus, 'NOT_ISSUED')
})

test('3. Eligible TIER_1 issuance, duplicate block, suspend, reactivate, expire, reissue, and revoke', async () => {
  workerState.verificationTier = 'TIER_1'

  // Issue Pass
  const issueRes = await postJson(
    `/api/admin/providers/${workerId.toString()}/pass/issue`,
    reviewerToken(),
    { reason: 'Identity and Tier 1 verification complete.', validityDays: 365 }
  )
  assert.equal(issueRes.status, 201)
  const firstPass = (await issueRes.json()).data.pass
  assert.match(firstPass.passId, /^WCP-\d{4}-[0-9A-F]{12}$/)
  assert.equal(workerState.passStatus, 'ACTIVE')
  assert.equal(workerState.passId, firstPass.passId)

  // Duplicate active Pass issuance blocked (409)
  const dupRes = await postJson(
    `/api/admin/providers/${workerId.toString()}/pass/issue`,
    reviewerToken(),
    { reason: 'Attempting duplicate active Pass issuance.' }
  )
  assert.equal(dupRes.status, 409)

  // Suspend Pass
  const suspRes = await postJson(
    `/api/admin/providers/${workerId.toString()}/pass/transition`,
    reviewerToken(),
    { action: 'SUSPEND', reason: 'Temporary suspension pending compliance check.' }
  )
  assert.equal(suspRes.status, 200)
  assert.equal(workerState.passStatus, 'SUSPENDED')

  // Reactivate Pass
  const reactRes = await postJson(
    `/api/admin/providers/${workerId.toString()}/pass/transition`,
    reviewerToken(),
    { action: 'REACTIVATE', reason: 'Compliance check cleared; reactivating Pass.' }
  )
  assert.equal(reactRes.status, 200)
  assert.equal(workerState.passStatus, 'ACTIVE')

  // Mark Expired
  const expRes = await postJson(
    `/api/admin/providers/${workerId.toString()}/pass/transition`,
    reviewerToken(),
    { action: 'EXPIRE', reason: 'Annual validity period has elapsed.' }
  )
  assert.equal(expRes.status, 200)
  assert.equal(workerState.passStatus, 'EXPIRED')

  // Reissue from EXPIRED
  const reissueRes = await postJson(
    `/api/admin/providers/${workerId.toString()}/pass/transition`,
    reviewerToken(),
    { action: 'REISSUE', reason: 'Reissuing Pass after annual renewal.' }
  )
  assert.equal(reissueRes.status, 200)
  const secondPass = (await reissueRes.json()).data.pass
  assert.notEqual(secondPass.passId, firstPass.passId)
  assert.equal(secondPass.reissuedFromPassId, firstPass.passId)
  assert.equal(workerState.passStatus, 'ACTIVE')
  assert.equal(passesStore.length, 2)

  // SENIOR_REVIEWER cannot revoke Pass (403)
  const forbiddenRevoke = await postJson(
    `/api/admin/providers/${workerId.toString()}/pass/transition`,
    reviewerToken(),
    { action: 'REVOKE', reason: 'Senior reviewer attempting revocation.' }
  )
  assert.equal(forbiddenRevoke.status, 403)

  // COMPLIANCE_LEAD revokes Pass
  const revokeRes = await postJson(
    `/api/admin/providers/${workerId.toString()}/pass/transition`,
    complianceToken(),
    { action: 'REVOKE', reason: 'Revoked due to confirmed compliance violation.' }
  )
  assert.equal(revokeRes.status, 200)
  assert.equal(workerState.passStatus, 'REVOKED')
  assert.equal(
    auditStore.filter((a) => a.action === 'WORKCRED_PASS_STATUS_CHANGED').length,
    6
  )
})

test('4. Worker Pass wallet handles all 5 Pass states and selectiveDisclosurePass consent', async () => {
  // NOT_ISSUED
  const rNotIssued = await invokeApp({
    url: '/api/workers/me/pass',
    headers: { Authorization: `Bearer ${workerToken()}` },
  })
  assert.equal(rNotIssued.status, 200)
  const d0 = (await rNotIssued.json()).data
  assert.equal(d0.passStatus, 'NOT_ISSUED')
  assert.equal(d0.publicVerificationPath, null)
  assert.equal(d0.mobileNumber, undefined)

  // ACTIVE with selectiveDisclosurePass: false -> hides publicVerificationPath
  workerState.verificationTier = 'TIER_1'
  workerState.passStatus = 'ACTIVE'
  workerState.passId = 'WCP-2026-AABBCCDDEEFF'
  workerState.consent.selectiveDisclosurePass = false
  passesStore.push({
    _id: new mongoose.Types.ObjectId(),
    workerId,
    passId: 'WCP-2026-AABBCCDDEEFF',
    status: 'ACTIVE',
    issuedAt: new Date('2026-12-01T00:00:00Z'),
    expiresAt: new Date('2027-12-01T00:00:00Z'),
  })

  const rNoConsent = await invokeApp({
    url: '/api/workers/me/pass',
    headers: { Authorization: `Bearer ${workerToken()}` },
  })
  assert.equal((await rNoConsent.json()).data.publicVerificationPath, null)

  // ACTIVE, EXPIRED, SUSPENDED, REVOKED with selectiveDisclosurePass: true
  workerState.consent.selectiveDisclosurePass = true
  for (const st of ['ACTIVE', 'EXPIRED', 'SUSPENDED', 'REVOKED']) {
    workerState.passStatus = st
    const res = await invokeApp({
      url: '/api/workers/me/pass',
      headers: { Authorization: `Bearer ${workerToken()}` },
    })
    assert.equal(res.status, 200)
    const d = (await res.json()).data
    assert.equal(d.passStatus, st)
    assert.equal(d.publicVerificationPath, '/verify/WCP-2026-AABBCCDDEEFF')
    assert.ok(d.issuedAt)
    assert.ok(d.expiresAt)
    assert.equal(d.mobileNumber, undefined)
  }
})
