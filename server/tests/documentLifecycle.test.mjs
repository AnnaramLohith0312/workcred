import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { Readable, Writable } from 'node:stream'
import mongoose from 'mongoose'

// Set required env vars before importing app/cloudinary/token services
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-document-lifecycle-tests'
process.env.CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || 'test-cloud'
process.env.CLOUDINARY_API_KEY = process.env.CLOUDINARY_API_KEY || 'test-key'
process.env.CLOUDINARY_API_SECRET = process.env.CLOUDINARY_API_SECRET || 'test-secret'

const { default: app } = await import('../src/app.js')
const { default: cloudinary } = await import('../src/config/cloudinary.js')
const { default: Worker } = await import('../src/models/Worker.js')
const { default: WorkerDocument } = await import('../src/models/WorkerDocument.js')
const { default: Admin } = await import('../src/models/Admin.js')
const { default: AuditLog } = await import('../src/models/AuditLog.js')
const { default: CorrectionRequest } = await import('../src/models/CorrectionRequest.js')
const {
  generateWorkerAccessToken,
  generateAdminAccessToken,
} = await import('../src/services/token.service.js')

// ============================================
// DUMMY FILE BUFFERS WITH VALID MAGIC BYTES
// ============================================

const VALID_PDF_BUFFER = Buffer.from(
  '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n'
)

// Minimal valid 1x1 PNG
const VALID_PNG_BUFFER = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
)

// Minimal valid JPEG SOI + APP0 + EOI
const VALID_JPEG_BUFFER = Buffer.from(
  'ffd8ffe000104a46494600010101004800480000ffdb004300ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffc0000b080001000101011100ffc40014000100000000000000000000000000000009ffda0008010100003f00d2cf20ffd9',
  'hex'
)

const INVALID_TEXT_BUFFER = Buffer.from('Not a real PDF or image file')

// ============================================
// IN-MEMORY EXPRESS REQUEST HELPER & MULTIPART
// ============================================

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
    const mockSocket = new Writable({
      write(chunk, encoding, callback) {
        if (chunk) {
          resChunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding))
        }
        callback()
      },
    })
    res.assignSocket(mockSocket)

    const originalEnd = res.end.bind(res)
    res.end = (chunk, encoding, cb) => {
      if (chunk) {
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding)
        resChunks.push(buf)
      }
      originalEnd(chunk, encoding, cb)
      // ServerResponse prepends HTTP headers to socket.write; strip header block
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
        headers: res.getHeaders(),
        json: async () => parsed,
      })
      return res
    }

    let pushed = false
    req._read = () => {
      if (pushed) return
      pushed = true
      if (body) {
        req.push(body)
      }
      req.complete = true
      req.push(null)
    }

    app.handle(req, res, (err) => {
      if (err) reject(err)
      else res.status(404).json({ success: false, message: 'Not found' })
    })
  })

const createMultipartBody = ({ fieldName = 'document', fileName, mimeType, buffer, fields = {} }) => {
  const boundary = '----WorkcredTestBoundary7MA4YWxkTrZu0gW'
  const parts = []

  for (const [key, value] of Object.entries(fields)) {
    parts.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${key}"\r\n\r\n${value}\r\n`
      )
    )
  }

  if (buffer !== undefined) {
    parts.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${fieldName}"; filename="${fileName}"\r\nContent-Type: ${mimeType}\r\n\r\n`
      )
    )
    parts.push(buffer)
    parts.push(Buffer.from('\r\n'))
  }

  parts.push(Buffer.from(`--${boundary}--\r\n`))

  return {
    boundary,
    body: Buffer.concat(parts),
  }
}

// ============================================
// IN-MEMORY MODEL & CLOUDINARY STUBS
// ============================================

const workerId = new mongoose.Types.ObjectId()
const adminId = new mongoose.Types.ObjectId()
const workerMobile = '+919876543210'

let workerState = null
let documentsStore = []
let auditLogsStore = []
let destroyedPublicIds = []
let forceDbCreateError = false
let cloudinaryCounter = 0

const makeQuery = (result) => ({
  select() { return this },
  sort() { return this },
  session() { return this },
  lean() { return Promise.resolve(result) },
  then(resolve, reject) {
    return Promise.resolve(result).then(resolve, reject)
  },
})

const resetTestState = () => {
  workerState = {
    _id: workerId,
    applicationId: 'WC-2026-TEST01',
    fullName: 'Ramesh Kumar',
    yearOfBirth: 1992,
    mobileNumber: workerMobile,
    workAffiliation: 'INDEPENDENT',
    primaryTrade: 'electrician',
    skills: ['Wiring'],
    yearsOfExperience: 5,
    workingLocality: 'Madhapur, Hyderabad',
    consent: { identityDocumentReview: true },
    applicationStatus: 'DRAFT',
    verificationTier: 'TIER_0',
    passStatus: 'NOT_ISSUED',
  }
  documentsStore = []
  auditLogsStore = []
  destroyedPublicIds = []
  forceDbCreateError = false
  cloudinaryCounter = 0
}

// Install stubs
const installStubs = () => {
  cloudinary.uploader.upload_stream = (options, cb) => {
    const chunks = []
    return {
      end(buf) {
        chunks.push(buf)
        cloudinaryCounter += 1
        cb(null, {
          public_id: `${options.folder}/${options.public_id}`,
          asset_id: `asset_${cloudinaryCounter}`,
        })
      },
    }
  }

  cloudinary.uploader.destroy = async (publicId) => {
    destroyedPublicIds.push(publicId)
    return { result: 'ok' }
  }

  cloudinary.utils.private_download_url = (publicId, format, options) => {
    return `https://api.cloudinary.com/v1_1/test-cloud/raw/download?public_id=${encodeURIComponent(publicId)}&format=${format}&type=${options.type}&expires_at=${options.expires_at}&signature=test_sig`
  }

  mongoose.startSession = async () => ({
    async withTransaction(fn) {
      return fn()
    },
    async endSession() {},
  })

  Worker.findById = (id) => {
    const found = String(id) === String(workerId) ? workerState : null
    return makeQuery(found)
  }

  Worker.findOne = (filter) => {
    let match = String(filter._id) === String(workerId)
    if (match && filter.mobileNumber) match = workerState.mobileNumber === filter.mobileNumber
    if (match && filter.applicationStatus) match = workerState.applicationStatus === filter.applicationStatus
    return makeQuery(match ? workerState : null)
  }

  Worker.findOneAndUpdate = (filter, update) => {
    let match = String(filter._id) === String(workerId)
    if (match && filter.mobileNumber) match = workerState.mobileNumber === filter.mobileNumber
    if (match && filter.applicationStatus) match = workerState.applicationStatus === filter.applicationStatus
    if (!match) return makeQuery(null)
    if (update.$set) {
      Object.assign(workerState, update.$set)
    }
    return makeQuery({ ...workerState })
  }

  WorkerDocument.findOne = (filter) => {
    const doc = documentsStore.find((d) => {
      if (filter._id && String(d._id) !== String(filter._id)) return false
      if (filter.workerId && String(d.workerId) !== String(filter.workerId)) return false
      if (filter.documentType && d.documentType !== filter.documentType) return false
      if (filter.reviewStatus?.$in && !filter.reviewStatus.$in.includes(d.reviewStatus)) return false
      return true
    }) || null
    return makeQuery(doc)
  }

  WorkerDocument.findById = (id) => {
    const doc = documentsStore.find((d) => String(d._id) === String(id)) || null
    return makeQuery(doc)
  }

  WorkerDocument.find = (filter) => {
    const list = documentsStore
      .filter((d) => !filter.workerId || String(d.workerId) === String(filter.workerId))
      .slice()
      .sort((a, b) => b.uploadedAt - a.uploadedAt)
    return makeQuery(list)
  }

  WorkerDocument.exists = async (filter) => {
    const doc = documentsStore.find((d) => {
      if (filter.workerId && String(d.workerId) !== String(filter.workerId)) return false
      if (filter.documentType && d.documentType !== filter.documentType) return false
      if (filter.reviewStatus?.$in && !filter.reviewStatus.$in.includes(d.reviewStatus)) return false
      return true
    })
    return doc ? { _id: doc._id } : null
  }

  WorkerDocument.create = async (payload) => {
    if (forceDbCreateError) {
      throw new Error('Simulated MongoDB persistence failure')
    }
    const now = new Date()
    const doc = {
      _id: new mongoose.Types.ObjectId(),
      ...payload,
      reviewedBy: null,
      reviewedAt: null,
      reviewNote: null,
      createdAt: now,
      updatedAt: now,
    }
    documentsStore.push(doc)
    return doc
  }

  WorkerDocument.findOneAndUpdate = (filter, update) => {
    const doc = documentsStore.find((d) => {
      if (filter._id && String(d._id) !== String(filter._id)) return false
      if (filter.reviewStatus?.$in && !filter.reviewStatus.$in.includes(d.reviewStatus)) return false
      return true
    })
    if (!doc) return makeQuery(null)
    Object.assign(doc, update.$set, { updatedAt: new Date() })
    return makeQuery(doc)
  }

  Admin.findById = (id) => {
    const admin = String(id) === String(adminId)
      ? {
          _id: adminId,
          name: 'Test Reviewer',
          email: 'reviewer@workcred.in',
          role: 'SENIOR_REVIEWER',
          status: 'ACTIVE',
        }
      : null
    return makeQuery(admin)
  }

  AuditLog.create = async (payload) => {
    const items = Array.isArray(payload) ? payload : [payload]
    const created = items.map((item) => ({
      _id: new mongoose.Types.ObjectId(),
      ...item,
      createdAt: new Date(),
    }))
    auditLogsStore.push(...created)
    return Array.isArray(payload) ? created : created[0]
  }

  CorrectionRequest.create = async (payload) => {
    const items = Array.isArray(payload) ? payload : [payload]
    const created = items.map((item) => ({
      _id: new mongoose.Types.ObjectId(),
      ...item,
      createdAt: new Date(),
    }))
    return Array.isArray(payload) ? created : created[0]
  }

  CorrectionRequest.updateMany = async () => ({ modifiedCount: 0 })
}

test.before(async () => {
  installStubs()
  resetTestState()
})

test.after(async () => {})

test.beforeEach(() => {
  resetTestState()
})

const workerToken = () =>
  generateWorkerAccessToken({ _id: workerId.toString(), mobileNumber: workerMobile })

const adminToken = () =>
  generateAdminAccessToken({
    id: adminId.toString(),
    name: 'Test Reviewer',
    email: 'reviewer@workcred.in',
    role: 'SENIOR_REVIEWER',
  })

test('1. Unauthorised upload is rejected (401)', async () => {
  const { boundary, body } = createMultipartBody({
    fileName: 'id.pdf',
    mimeType: 'application/pdf',
    buffer: VALID_PDF_BUFFER,
    fields: { documentType: 'IDENTITY_PROOF' },
  })

  const res = await invokeApp({
    method: 'POST',
    url: '/api/workers/me/documents',
    headers: { 'Content-Type': `multipart/form-data; boundary=${boundary}`, 'Content-Length': String(body.length) },
    body,
  })
  assert.equal(res.status, 401)
})

test('2. Missing file is rejected (400)', async () => {
  const { boundary, body } = createMultipartBody({
    fields: { documentType: 'IDENTITY_PROOF' },
  })

  const res = await invokeApp({
    method: 'POST',
    url: '/api/workers/me/documents',
    headers: {
      Authorization: `Bearer ${workerToken()}`,
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
      'Content-Length': String(body.length),
    },
    body,
  })
  assert.equal(res.status, 400)
})

test('3. Invalid file signature is rejected (400)', async () => {
  const { boundary, body } = createMultipartBody({
    fileName: 'fake.pdf',
    mimeType: 'application/pdf',
    buffer: INVALID_TEXT_BUFFER,
    fields: { documentType: 'IDENTITY_PROOF' },
  })

  const res = await invokeApp({
    method: 'POST',
    url: '/api/workers/me/documents',
    headers: {
      Authorization: `Bearer ${workerToken()}`,
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
      'Content-Length': String(body.length),
    },
    body,
  })
  assert.equal(res.status, 400)
  const json = await res.json()
  assert.equal(json.success, false)
})

test('4. MIME and extension mismatch is rejected (400)', async () => {
  const { boundary, body } = createMultipartBody({
    fileName: 'photo.jpg',
    mimeType: 'image/jpeg',
    buffer: VALID_PNG_BUFFER,
    fields: { documentType: 'IDENTITY_PROOF' },
  })

  const res = await invokeApp({
    method: 'POST',
    url: '/api/workers/me/documents',
    headers: {
      Authorization: `Bearer ${workerToken()}`,
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
      'Content-Length': String(body.length),
    },
    body,
  })
  assert.equal(res.status, 400)
})

test('5. Oversized file (> 5 MB) is rejected (413)', async () => {
  const oversized = Buffer.concat([
    VALID_PDF_BUFFER,
    Buffer.alloc(5 * 1024 * 1024 + 1024, 0x20),
  ])
  const { boundary, body } = createMultipartBody({
    fileName: 'big.pdf',
    mimeType: 'application/pdf',
    buffer: oversized,
    fields: { documentType: 'IDENTITY_PROOF' },
  })

  const res = await invokeApp({
    method: 'POST',
    url: '/api/workers/me/documents',
    headers: {
      Authorization: `Bearer ${workerToken()}`,
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
      'Content-Length': String(body.length),
    },
    body,
  })
  assert.equal(res.status, 413)
})

test('6. Valid PDF, JPEG, PNG uploads succeed and never expose private storage IDs', async () => {
  const cases = [
    { fileName: 'id.pdf', mimeType: 'application/pdf', buffer: VALID_PDF_BUFFER, documentType: 'IDENTITY_PROOF' },
    { fileName: 'cert.jpg', mimeType: 'image/jpeg', buffer: VALID_JPEG_BUFFER, documentType: 'SKILL_CERTIFICATE' },
    { fileName: 'addr.png', mimeType: 'image/png', buffer: VALID_PNG_BUFFER, documentType: 'ADDRESS_PROOF' },
  ]

  for (const item of cases) {
    const { boundary, body } = createMultipartBody({
      ...item,
      fields: { documentType: item.documentType },
    })
    const res = await invokeApp({
      method: 'POST',
      url: '/api/workers/me/documents',
      headers: {
        Authorization: `Bearer ${workerToken()}`,
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        'Content-Length': String(body.length),
      },
      body,
    })
    assert.equal(res.status, 201)
    const json = await res.json()
    assert.equal(json.success, true)
    assert.equal(json.data.document.documentType, item.documentType)
    assert.equal(json.data.document.reviewStatus, 'PENDING')
    assert.equal(json.data.document.cloudinaryPublicId, undefined)
    assert.equal(json.data.document.cloudinaryAssetId, undefined)
  }
})

test('7. Duplicate active upload for same category is rejected (409)', async () => {
  const { boundary, body } = createMultipartBody({
    fileName: 'id.pdf',
    mimeType: 'application/pdf',
    buffer: VALID_PDF_BUFFER,
    fields: { documentType: 'IDENTITY_PROOF' },
  })

  const first = await invokeApp({
    method: 'POST',
    url: '/api/workers/me/documents',
    headers: {
      Authorization: `Bearer ${workerToken()}`,
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
      'Content-Length': String(body.length),
    },
    body,
  })
  assert.equal(first.status, 201)

  const second = await invokeApp({
    method: 'POST',
    url: '/api/workers/me/documents',
    headers: {
      Authorization: `Bearer ${workerToken()}`,
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
      'Content-Length': String(body.length),
    },
    body,
  })
  assert.equal(second.status, 409)
})

test('8. Cloudinary asset is cleaned up if MongoDB persistence fails', async () => {
  forceDbCreateError = true
  const { boundary, body } = createMultipartBody({
    fileName: 'id.pdf',
    mimeType: 'application/pdf',
    buffer: VALID_PDF_BUFFER,
    fields: { documentType: 'IDENTITY_PROOF' },
  })

  const res = await invokeApp({
    method: 'POST',
    url: '/api/workers/me/documents',
    headers: {
      Authorization: `Bearer ${workerToken()}`,
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
      'Content-Length': String(body.length),
    },
    body,
  })
  assert.equal(res.status, 500)
  assert.equal(destroyedPublicIds.length, 1)
  assert.equal(documentsStore.length, 0)
})

test('9. Backend blocks application submission without uploaded IDENTITY_PROOF (400)', async () => {
  const res = await invokeApp({
    method: 'POST',
    url: '/api/workers/me/submit',
    headers: { Authorization: `Bearer ${workerToken()}` },
  })
  assert.equal(res.status, 400)
  const json = await res.json()
  assert.match(json.message, /identity document/i)
})

test('10. Unauthorised preview is rejected (401)', async () => {
  const fakeDocId = new mongoose.Types.ObjectId().toString()
  const noAuth = await invokeApp({
    method: 'GET',
    url: `/api/admin/documents/${fakeDocId}/preview`,
  })
  assert.equal(noAuth.status, 401)

  const workerAuth = await invokeApp({
    method: 'GET',
    url: `/api/admin/documents/${fakeDocId}/preview`,
    headers: { Authorization: `Bearer ${workerToken()}` },
  })
  assert.equal(workerAuth.status, 401)
})

test('11. Admin listing, preview (60s expiry + audit), approval, rejection, and re-upload workflow', async () => {
  // Upload identity proof
  const { boundary, body } = createMultipartBody({
    fileName: 'id.pdf',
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
      'Content-Length': String(body.length),
    },
    body,
  })
  assert.equal(uploadRes.status, 201)
  const doc1Id = (await uploadRes.json()).data.document.id

  // Admin list documents
  const listRes = await invokeApp({
    method: 'GET',
    url: `/api/admin/providers/${workerId.toString()}/documents`,
    headers: { Authorization: `Bearer ${adminToken()}` },
  })
  assert.equal(listRes.status, 200)
  const listJson = await listRes.json()
  assert.equal(listJson.data.documents.length, 1)
  assert.equal(listJson.data.documents[0].cloudinaryPublicId, undefined)

  // Admin preview
  const previewRes = await invokeApp({
    method: 'GET',
    url: `/api/admin/documents/${doc1Id}/preview`,
    headers: { Authorization: `Bearer ${adminToken()}` },
  })
  assert.equal(previewRes.status, 200)
  const previewJson = await previewRes.json()
  assert.equal(previewJson.data.expiresInSeconds, 60)
  assert.ok(previewJson.data.previewUrl.includes('expires_at='))
  assert.equal(auditLogsStore.filter((l) => l.action === 'DOCUMENT_PREVIEWED').length, 1)

  // Admin requests re-upload
  const reqBody1 = Buffer.from(JSON.stringify({
    decision: 'REUPLOAD_REQUIRED',
    reason: 'The uploaded identity document is blurry. Please upload a clearer copy.',
  }))
  const reuploadReqRes = await invokeApp({
    method: 'PATCH',
    url: `/api/admin/documents/${doc1Id}/review`,
    headers: {
      Authorization: `Bearer ${adminToken()}`,
      'Content-Type': 'application/json',
      'Content-Length': String(reqBody1.length),
    },
    body: reqBody1,
  })
  const reuploadReqJson = await reuploadReqRes.json()
  assert.equal(reuploadReqRes.status, 200, JSON.stringify(reuploadReqJson))
  assert.equal(reuploadReqJson.data.document.reviewStatus, 'REUPLOAD_REQUIRED')

  // Worker in ACTION_NEEDED can upload a replacement while preserving history
  workerState.applicationStatus = 'ACTION_NEEDED'
  const reuploadRes = await invokeApp({
    method: 'POST',
    url: '/api/workers/me/documents',
    headers: {
      Authorization: `Bearer ${workerToken()}`,
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
      'Content-Length': String(body.length),
    },
    body,
  })
  assert.equal(reuploadRes.status, 201)
  const doc2Id = (await reuploadRes.json()).data.document.id
  assert.equal(documentsStore.length, 2)
  assert.equal(documentsStore[0].reviewStatus, 'REUPLOAD_REQUIRED')

  // Admin approves replacement document
  const reqBody2 = Buffer.from(JSON.stringify({
    decision: 'APPROVED',
    reason: 'Document is clear, legible, and matches the application details.',
  }))
  const approveRes = await invokeApp({
    method: 'PATCH',
    url: `/api/admin/documents/${doc2Id}/review`,
    headers: {
      Authorization: `Bearer ${adminToken()}`,
      'Content-Type': 'application/json',
      'Content-Length': String(reqBody2.length),
    },
    body: reqBody2,
  })
  assert.equal(approveRes.status, 200)
  assert.equal((await approveRes.json()).data.document.reviewStatus, 'APPROVED')

  // Re-reviewing an already approved document is blocked (409)
  const reqBody3 = Buffer.from(JSON.stringify({
    decision: 'REJECTED',
    reason: 'Attempting to overwrite an already completed document review.',
  }))
  const duplicateReview = await invokeApp({
    method: 'PATCH',
    url: `/api/admin/documents/${doc2Id}/review`,
    headers: {
      Authorization: `Bearer ${adminToken()}`,
      'Content-Type': 'application/json',
      'Content-Length': String(reqBody3.length),
    },
    body: reqBody3,
  })
  assert.equal(duplicateReview.status, 409)

  // Also test REJECTED decision on a certificate
  const certBody = createMultipartBody({
    fileName: 'cert.png',
    mimeType: 'image/png',
    buffer: VALID_PNG_BUFFER,
    fields: { documentType: 'SKILL_CERTIFICATE' },
  })
  const certUpload = await invokeApp({
    method: 'POST',
    url: '/api/workers/me/documents',
    headers: {
      Authorization: `Bearer ${workerToken()}`,
      'Content-Type': `multipart/form-data; boundary=${certBody.boundary}`,
      'Content-Length': String(certBody.body.length),
    },
    body: certBody.body,
  })
  const certId = (await certUpload.json()).data.document.id
  const reqBody4 = Buffer.from(JSON.stringify({
    decision: 'REJECTED',
    reason: 'Certificate is unreadable and does not show issuing authority.',
  }))
  const rejectRes = await invokeApp({
    method: 'PATCH',
    url: `/api/admin/documents/${certId}/review`,
    headers: {
      Authorization: `Bearer ${adminToken()}`,
      'Content-Type': 'application/json',
      'Content-Length': String(reqBody4.length),
    },
    body: reqBody4,
  })
  assert.equal(rejectRes.status, 200)
  assert.equal((await rejectRes.json()).data.document.reviewStatus, 'REJECTED')
  assert.equal(auditLogsStore.filter((l) => l.action === 'DOCUMENT_REVIEWED').length, 3)
})
