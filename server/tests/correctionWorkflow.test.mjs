import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { Readable, Writable } from 'node:stream'
import mongoose from 'mongoose'

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-correction-tests'
process.env.CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || 'test-cloud'
process.env.CLOUDINARY_API_KEY = process.env.CLOUDINARY_API_KEY || 'test-key'
process.env.CLOUDINARY_API_SECRET = process.env.CLOUDINARY_API_SECRET || 'test-secret'

const { default: app } = await import('../src/app.js')
const { default: cloudinary } = await import('../src/config/cloudinary.js')
const { default: Worker } = await import('../src/models/Worker.js')
const { default: WorkerDocument } = await import('../src/models/WorkerDocument.js')
const { default: CorrectionRequest } = await import('../src/models/CorrectionRequest.js')
const { default: Admin } = await import('../src/models/Admin.js')
const { default: AuditLog } = await import('../src/models/AuditLog.js')
const { default: Notification } = await import('../src/models/Notification.js')
const {
  generateWorkerAccessToken,
  generateAdminAccessToken,
} = await import('../src/services/token.service.js')

const VALID_PDF_BUFFER = Buffer.from(
  '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n'
)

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

const createMultipartBody = ({ fileName, mimeType, buffer, fields = {} }) => {
  const boundary = '----WorkcredCorrectionBoundary7MA4YWxk'
  const parts = []
  for (const [key, value] of Object.entries(fields)) {
    parts.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${key}"\r\n\r\n${value}\r\n`
      )
    )
  }
  parts.push(
    Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="document"; filename="${fileName}"\r\nContent-Type: ${mimeType}\r\n\r\n`
    )
  )
  parts.push(buffer)
  parts.push(Buffer.from(`\r\n--${boundary}--\r\n`))
  return { boundary, body: Buffer.concat(parts) }
}

const workerId = new mongoose.Types.ObjectId()
const adminId = new mongoose.Types.ObjectId()
const workerMobile = '+919876543299'

let workerState
let docsStore
let correctionsStore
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
    applicationId: 'WC-2026-CORR01',
    fullName: 'Vikram Rao',
    yearOfBirth: 1991,
    mobileNumber: workerMobile,
    email: null,
    preferredLanguage: 'en',
    workAffiliation: 'INDEPENDENT',
    primaryTrade: 'electrician',
    skills: ['Wiring'],
    yearsOfExperience: 6,
    workSummary: 'Residential wiring',
    workingLocality: 'Gachibowli, Hyderabad',
    consent: { identityDocumentReview: true },
    applicationStatus: 'SUBMITTED',
    applicationStatusHistory: [],
    verificationTier: 'TIER_0',
    passStatus: 'NOT_ISSUED',
  }
  docsStore = [
    {
      _id: new mongoose.Types.ObjectId(),
      workerId,
      documentType: 'IDENTITY_PROOF',
      originalFileName: 'old_id.pdf',
      mimeType: 'application/pdf',
      fileSize: 1024,
      reviewStatus: 'REUPLOAD_REQUIRED',
      reviewNote: 'Blurry ID scan',
      uploadedAt: new Date(Date.now() - 60000),
    },
  ]
  correctionsStore = []
  auditStore = []
}

test.before(() => {
  cloudinary.uploader.upload_stream = (options, cb) => ({
    end() {
      cb(null, {
        public_id: `${options.folder}/${options.public_id}`,
        asset_id: `asset_${Date.now()}`,
      })
    },
  })

  mongoose.startSession = async () => ({
    async withTransaction(fn) { return fn() },
    async endSession() {},
  })

  Admin.findById = (id) =>
    makeQuery(
      String(id) === String(adminId)
        ? {
            _id: adminId,
            name: 'Reviewer One',
            email: 'reviewer1@workcred.in',
            role: 'SENIOR_REVIEWER',
            status: 'ACTIVE',
          }
        : null
    )

  Worker.findById = (id) =>
    makeQuery(String(id) === String(workerId) ? workerState : null)

  Worker.findOne = (filter) => {
    let ok = String(filter._id) === String(workerId)
    if (ok && filter.mobileNumber) ok = workerState.mobileNumber === filter.mobileNumber
    if (ok && filter.applicationStatus) ok = workerState.applicationStatus === filter.applicationStatus
    return makeQuery(ok ? workerState : null)
  }

  Worker.findOneAndUpdate = (filter, update) => {
    let ok = String(filter._id) === String(workerId)
    if (ok && filter.mobileNumber) ok = workerState.mobileNumber === filter.mobileNumber
    if (ok && filter.applicationStatus) ok = workerState.applicationStatus === filter.applicationStatus
    if (!ok) return makeQuery(null)
    if (update.$set) Object.assign(workerState, update.$set)
    if (update.$push?.applicationStatusHistory) {
      workerState.applicationStatusHistory.push(update.$push.applicationStatusHistory)
    }
    return makeQuery({ ...workerState })
  }

  WorkerDocument.find = (filter) =>
    makeQuery(
      docsStore
        .filter((d) => String(d.workerId) === String(filter.workerId))
        .slice()
        .sort((a, b) => b.uploadedAt - a.uploadedAt)
    )

  WorkerDocument.findOne = (filter) => {
    const doc = docsStore.find((d) => {
      if (filter.workerId && String(d.workerId) !== String(filter.workerId)) return false
      if (filter.documentType && d.documentType !== filter.documentType) return false
      if (filter.reviewStatus?.$in && !filter.reviewStatus.$in.includes(d.reviewStatus)) return false
      return true
    }) || null
    return makeQuery(doc)
  }

  WorkerDocument.exists = (filter) => {
    const doc = docsStore.find((d) => {
      if (filter.workerId && String(d.workerId) !== String(filter.workerId)) return false
      if (filter.documentType && d.documentType !== filter.documentType) return false
      if (filter.reviewStatus?.$in && !filter.reviewStatus.$in.includes(d.reviewStatus)) return false
      if (filter.uploadedAt?.$gte && d.uploadedAt < filter.uploadedAt.$gte) return false
      return true
    })
    return makeQuery(doc ? { _id: doc._id } : null)
  }

  WorkerDocument.create = async (payload) => {
    const doc = { _id: new mongoose.Types.ObjectId(), ...payload }
    docsStore.push(doc)
    return doc
  }

  CorrectionRequest.create = async (payload) => {
    const items = Array.isArray(payload) ? payload : [payload]
    const created = items.map((item) => ({
      _id: new mongoose.Types.ObjectId(),
      ...item,
      createdAt: new Date(),
    }))
    correctionsStore.push(...created)
    return Array.isArray(payload) ? created : created[0]
  }

  CorrectionRequest.find = (filter) => {
    const list = correctionsStore.filter((c) => {
      if (filter.workerId && String(c.workerId) !== String(filter.workerId)) return false
      if (filter.status && c.status !== filter.status) return false
      return true
    })
    return makeQuery(list)
  }

  CorrectionRequest.updateMany = async (filter, update) => {
    for (const c of correctionsStore) {
      if (filter.workerId && String(c.workerId) !== String(filter.workerId)) continue
      if (filter.category?.$in && !filter.category.$in.includes(c.category)) continue
      if (filter.category && typeof filter.category === 'string' && c.category !== filter.category) continue
      if (filter.affectedDocumentType && c.affectedDocumentType !== filter.affectedDocumentType) continue
      if (filter.status?.$in && !filter.status.$in.includes(c.status)) continue
      if (filter.status && typeof filter.status === 'string' && c.status !== filter.status) continue
      Object.assign(c, update.$set)
    }
    return { modifiedCount: 1 }
  }

  AuditLog.create = async (payload) => {
    const items = Array.isArray(payload) ? payload : [payload]
    auditStore.push(...items)
    return Array.isArray(payload) ? items : items[0]
  }

  Notification.findOneAndUpdate = () => makeQuery(null)
})

test.beforeEach(() => {
  resetState()
})

const workerToken = () =>
  generateWorkerAccessToken({ _id: workerId.toString(), mobileNumber: workerMobile })

const adminToken = () =>
  generateAdminAccessToken({
    id: adminId.toString(),
    name: 'Reviewer One',
    email: 'reviewer1@workcred.in',
    role: 'SENIOR_REVIEWER',
  })

test('1. Unauthorised access to correction endpoints is rejected (401)', async () => {
  const r1 = await invokeApp({ url: '/api/workers/me/corrections' })
  assert.equal(r1.status, 401)
  const r2 = await invokeApp({ method: 'PATCH', url: '/api/workers/me/corrections/profile' })
  assert.equal(r2.status, 401)
  const r3 = await invokeApp({ method: 'POST', url: '/api/workers/me/resubmit' })
  assert.equal(r3.status, 401)
})

test('2. Workers cannot edit or resubmit APPROVED or REJECTED applications (409)', async () => {
  for (const status of ['APPROVED', 'REJECTED']) {
    workerState.applicationStatus = status
    const editBody = Buffer.from(JSON.stringify({ workingLocality: 'Madhapur' }))
    const editRes = await invokeApp({
      method: 'PATCH',
      url: '/api/workers/me/corrections/profile',
      headers: {
        Authorization: `Bearer ${workerToken()}`,
        'Content-Type': 'application/json',
        'Content-Length': String(editBody.length),
      },
      body: editBody,
    })
    assert.equal(editRes.status, 409)

    const resubmitBody = Buffer.from(JSON.stringify({}))
    const resubmitRes = await invokeApp({
      method: 'POST',
      url: '/api/workers/me/resubmit',
      headers: {
        Authorization: `Bearer ${workerToken()}`,
        'Content-Type': 'application/json',
        'Content-Length': String(resubmitBody.length),
      },
      body: resubmitBody,
    })
    assert.equal(resubmitRes.status, 409)
  }
})

test('3. Workers cannot modify verificationTier, passStatus, or applicationStatus (400)', async () => {
  workerState.applicationStatus = 'ACTION_NEEDED'
  const badBody = Buffer.from(JSON.stringify({ verificationTier: 'TIER_3' }))
  const res = await invokeApp({
    method: 'PATCH',
    url: '/api/workers/me/corrections/profile',
    headers: {
      Authorization: `Bearer ${workerToken()}`,
      'Content-Type': 'application/json',
      'Content-Length': String(badBody.length),
    },
    body: badBody,
  })
  assert.equal(res.status, 400)
})

test('4. Full admin REQUEST_CORRECTION -> incomplete block -> profile edit -> replacement upload -> resubmit', async () => {
  // Admin requests document re-upload correction
  const decisionBody = Buffer.from(
    JSON.stringify({
      decision: 'REQUEST_CORRECTION',
      reason: 'Please re-upload a clear identity document and confirm your working locality.',
      correctionCategory: 'DOCUMENT_REUPLOAD',
      affectedDocumentType: 'IDENTITY_PROOF',
      internalNote: 'Internal check: blurry scan.',
    })
  )
  const decisionRes = await invokeApp({
    method: 'POST',
    url: `/api/admin/providers/${workerId.toString()}/decision`,
    headers: {
      Authorization: `Bearer ${adminToken()}`,
      'Content-Type': 'application/json',
      'Content-Length': String(decisionBody.length),
    },
    body: decisionBody,
  })
  assert.equal(decisionRes.status, 200)
  assert.equal(workerState.applicationStatus, 'ACTION_NEEDED')
  assert.equal(correctionsStore.length, 1)
  assert.equal(auditStore.filter((a) => a.action === 'CORRECTION_REQUESTED').length, 1)

  // Worker fetches corrections and internal note is never exposed
  const corrRes = await invokeApp({
    url: '/api/workers/me/corrections',
    headers: { Authorization: `Bearer ${workerToken()}` },
  })
  assert.equal(corrRes.status, 200)
  const corrJson = await corrRes.json()
  assert.equal(corrJson.data.corrections.length, 1)
  assert.equal(corrJson.data.corrections[0].internalReviewerNote, undefined)

  // Resubmission before uploading replacement document is blocked (400)
  const emptyBody = Buffer.from(JSON.stringify({}))
  const blockedResubmit = await invokeApp({
    method: 'POST',
    url: '/api/workers/me/resubmit',
    headers: {
      Authorization: `Bearer ${workerToken()}`,
      'Content-Type': 'application/json',
      'Content-Length': String(emptyBody.length),
    },
    body: emptyBody,
  })
  assert.equal(blockedResubmit.status, 400)

  // Worker updates permitted profile field
  const patchBody = Buffer.from(JSON.stringify({ workingLocality: 'Madhapur, Hyderabad' }))
  const patchRes = await invokeApp({
    method: 'PATCH',
    url: '/api/workers/me/corrections/profile',
    headers: {
      Authorization: `Bearer ${workerToken()}`,
      'Content-Type': 'application/json',
      'Content-Length': String(patchBody.length),
    },
    body: patchBody,
  })
  assert.equal(patchRes.status, 200)
  assert.equal(workerState.workingLocality, 'Madhapur, Hyderabad')

  // Worker uploads replacement IDENTITY_PROOF (preserving previous REUPLOAD_REQUIRED record)
  const { boundary, body: docBody } = createMultipartBody({
    fileName: 'clear_id.pdf',
    mimeType: 'application/pdf',
    buffer: VALID_PDF_BUFFER,
    fields: { documentType: 'IDENTITY_PROOF' },
  })
  const uploadRes = await invokeApp({
    method: 'POST',
    url: '/api/workers/me/documents',
    headers: {
      Authorization: `Bearer ${workerToken()}`,
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
      'Content-Length': String(docBody.length),
    },
    body: docBody,
  })
  assert.equal(uploadRes.status, 201)
  assert.equal(docsStore.length, 2)
  assert.equal(docsStore[0].reviewStatus, 'REUPLOAD_REQUIRED')
  assert.equal(correctionsStore[0].status, 'ADDRESSED')

  // Worker resubmits application
  const resubmitBody = Buffer.from(
    JSON.stringify({ workerResponseNote: 'Uploaded a clear PDF and updated locality.' })
  )
  const resubmitRes = await invokeApp({
    method: 'POST',
    url: '/api/workers/me/resubmit',
    headers: {
      Authorization: `Bearer ${workerToken()}`,
      'Content-Type': 'application/json',
      'Content-Length': String(resubmitBody.length),
    },
    body: resubmitBody,
  })
  assert.equal(resubmitRes.status, 200)
  const resubmitJson = await resubmitRes.json()
  assert.equal(resubmitJson.data.applicationStatus, 'SUBMITTED')
  assert.equal(resubmitJson.data.verificationTier, 'TIER_0')
  assert.equal(resubmitJson.data.passStatus, 'NOT_ISSUED')
  assert.equal(correctionsStore[0].status, 'RESUBMITTED')
})
