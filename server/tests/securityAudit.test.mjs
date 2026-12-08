import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { Writable } from 'node:stream'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-security-audit'
process.env.CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || 'test-cloud'
process.env.CLOUDINARY_API_KEY = process.env.CLOUDINARY_API_KEY || 'test-key'
process.env.CLOUDINARY_API_SECRET = process.env.CLOUDINARY_API_SECRET || 'test-secret'

const { default: app } = await import('../src/app.js')
const { default: cloudinary } = await import('../src/config/cloudinary.js')
const { default: Worker } = await import('../src/models/Worker.js')
const { default: WorkerDocument } = await import('../src/models/WorkerDocument.js')
const { default: Admin } = await import('../src/models/Admin.js')
const { default: AuditLog } = await import('../src/models/AuditLog.js')
const { scanUploadedBuffer } = await import('../src/services/malwareScan.service.js')
const {
  generateWorkerAccessToken,
  generateAdminAccessToken,
  generateAgencyAccessToken,
  generateVerifierAccessToken,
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

const createMultipartBody = ({ fieldName = 'document', fileName, mimeType, buffer, fields = {} }) => {
  const boundary = '----WorkcredSecAuditBoundary'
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
      `--${boundary}\r\nContent-Disposition: form-data; name="${fieldName}"; filename="${fileName}"\r\nContent-Type: ${mimeType}\r\n\r\n`
    )
  )
  parts.push(buffer)
  parts.push(Buffer.from(`\r\n--${boundary}--\r\n`))
  return {
    contentType: `multipart/form-data; boundary=${boundary}`,
    body: Buffer.concat(parts),
  }
}

const makeQuery = (result) => ({
  select() { return this },
  sort() { return this },
  lean() { return Promise.resolve(result) },
  then(resolve, reject) {
    return Promise.resolve(result).then(resolve, reject)
  },
})

const workerId = new mongoose.Types.ObjectId()
const adminId = new mongoose.Types.ObjectId()
const docId = new mongoose.Types.ObjectId()

const workerRecord = {
  _id: workerId,
  mobileNumber: '+919876543280',
  applicationId: 'WC-2026-SEC01',
  applicationStatus: 'DRAFT',
}

const adminRecord = {
  _id: adminId,
  name: 'Security Reviewer',
  email: 'sec@workcred.in',
  role: 'COMPLIANCE_LEAD',
  status: 'ACTIVE',
}

let docsStore = []
let auditEvents = []
let cloudinaryUploadCalls = 0

const workerToken = generateWorkerAccessToken(workerRecord)
const adminToken = generateAdminAccessToken(adminRecord)
const agencyToken = generateAgencyAccessToken({
  _id: new mongoose.Types.ObjectId(),
  agencyId: new mongoose.Types.ObjectId(),
})
const verifierToken = generateVerifierAccessToken({
  _id: new mongoose.Types.ObjectId(),
  verifierOrgId: new mongoose.Types.ObjectId(),
})

test.before(() => {
  Worker.findById = (id) =>
    makeQuery(String(id) === String(workerId) ? workerRecord : null)

  Admin.findById = (id) =>
    makeQuery(String(id) === String(adminId) ? adminRecord : null)

  WorkerDocument.findOne = () => makeQuery(null)
  WorkerDocument.findById = (id) =>
    makeQuery(docsStore.find((d) => String(d._id) === String(id)) || null)
  WorkerDocument.create = async (doc) => {
    const created = { _id: docId, ...doc }
    docsStore.push(created)
    return created
  }

  AuditLog.create = async (docs) => {
    const arr = Array.isArray(docs) ? docs : [docs]
    auditEvents.push(...arr)
    return arr
  }

  cloudinary.uploader.upload_stream = (opts, cb) => {
    cloudinaryUploadCalls++
    return new Writable({
      write(chunk, enc, next) { next() },
      final(next) {
        cb(null, { public_id: opts.public_id, asset_id: 'asset_sec_1' })
        next()
      },
    })
  }
  cloudinary.utils.private_download_url = (publicId, ext, opts) =>
    `https://res.cloudinary.com/test/raw/authenticated/${publicId}.${ext}?exp=${opts.expires_at}`
})

test.beforeEach(() => {
  docsStore = []
  auditEvents = []
  cloudinaryUploadCalls = 0
  process.env.NODE_ENV = 'test'
  process.env.MALWARE_SCAN_PROVIDER = ''
})

test('malware screening blocks EICAR and active-JS PDFs before Cloudinary upload and logs DOCUMENT_MALWARE_BLOCKED', async () => {
  const eicarPdf = Buffer.from(
    '%PDF-1.4\nX5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*\n%%EOF'
  )
  const { contentType, body } = createMultipartBody({
    fileName: 'eicar.pdf',
    mimeType: 'application/pdf',
    buffer: eicarPdf,
    fields: { documentType: 'IDENTITY_PROOF' },
  })

  const res1 = await invokeApp({
    method: 'POST',
    url: '/api/workers/me/documents',
    headers: {
      Authorization: `Bearer ${workerToken}`,
      'Content-Type': contentType,
      'Content-Length': String(body.length),
    },
    body,
  })
  assert.equal(res1.status, 422)
  assert.equal(cloudinaryUploadCalls, 0)
  assert.equal(auditEvents.at(-1)?.action, 'DOCUMENT_MALWARE_BLOCKED')

  // PDF with /JavaScript active content is also blocked
  const jsPdf = Buffer.from('%PDF-1.4\n1 0 obj << /S /JavaScript /JS (app.alert(1)) >> endobj\n%%EOF')
  const scanRes = await scanUploadedBuffer(jsPdf, 'application/pdf')
  assert.equal(scanRes.status, 'INFECTED')
})

test('pre-scan gating blocks document preview when malwareScanStatus is not CLEAN and allows CLEAN', async () => {
  const pendingDocId = new mongoose.Types.ObjectId()
  const cleanDocId = new mongoose.Types.ObjectId()

  docsStore.push(
    {
      _id: pendingDocId,
      workerId,
      documentType: 'IDENTITY_PROOF',
      originalFileName: 'id.pdf',
      storageProvider: 'CLOUDINARY',
      resourceType: 'raw',
      deliveryType: 'authenticated',
      cloudinaryPublicId: 'worker_pending_1',
      malwareScanStatus: 'PENDING_SCAN',
    },
    {
      _id: cleanDocId,
      workerId,
      documentType: 'IDENTITY_PROOF',
      originalFileName: 'id-clean.pdf',
      storageProvider: 'CLOUDINARY',
      resourceType: 'raw',
      deliveryType: 'authenticated',
      cloudinaryPublicId: 'worker_clean_1',
      malwareScanStatus: 'CLEAN',
    }
  )

  const resBlocked = await invokeApp({
    method: 'GET',
    url: `/api/admin/documents/${pendingDocId.toString()}/preview`,
    headers: { Authorization: `Bearer ${adminToken}` },
  })
  assert.equal(resBlocked.status, 403)

  const resAllowed = await invokeApp({
    method: 'GET',
    url: `/api/admin/documents/${cleanDocId.toString()}/preview`,
    headers: { Authorization: `Bearer ${adminToken}` },
  })
  assert.equal(resAllowed.status, 200)
})

test('production mode without external AV scanner quarantines upload as PENDING_SCAN', async () => {
  process.env.NODE_ENV = 'production'
  process.env.MALWARE_SCAN_PROVIDER = ''
  const cleanPdf = Buffer.from('%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\n%%EOF')
  const scanRes = await scanUploadedBuffer(cleanPdf, 'application/pdf')
  assert.equal(scanRes.status, 'PENDING_SCAN')
  process.env.NODE_ENV = 'test'
})

test('worker JWT with invalid ObjectId is rejected (401) and cross-role tokens are isolated', async () => {
  const malformedWorkerJwt = jwt.sign(
    {
      workerId: 'not-a-valid-object-id',
      mobileNumber: '+919876543280',
      purpose: 'WORKER_ACCESS',
    },
    process.env.JWT_SECRET,
    {
      algorithm: 'HS256',
      expiresIn: '10m',
      issuer: 'workcred-api',
      audience: 'workcred-worker-access',
    }
  )

  const resMalformed = await invokeApp({
    method: 'GET',
    url: '/api/workers/me',
    headers: { Authorization: `Bearer ${malformedWorkerJwt}` },
  })
  assert.equal(resMalformed.status, 401)

  // Cross-role isolation checks
  const checks = [
    { url: '/api/admin/overview', token: workerToken },
    { url: '/api/agency/me', token: workerToken },
    { url: '/api/verifier/me', token: workerToken },
    { url: '/api/admin/overview', token: agencyToken },
    { url: '/api/workers/me', token: agencyToken },
    { url: '/api/verifier/me', token: agencyToken },
    { url: '/api/admin/overview', token: verifierToken },
    { url: '/api/agency/me', token: verifierToken },
    { url: '/api/workers/me', token: verifierToken },
  ]

  for (const c of checks) {
    const r = await invokeApp({
      method: 'GET',
      url: c.url,
      headers: { Authorization: `Bearer ${c.token}` },
    })
    assert.equal(r.status, 401, `Expected 401 for ${c.url}`)
  }
})
