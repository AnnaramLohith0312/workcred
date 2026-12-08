import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { Writable } from 'node:stream'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-auth-admin-regression'
process.env.OTP_SECRET = process.env.OTP_SECRET || 'test-otp-secret-for-auth-admin-regression'
process.env.CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || 'test-cloud'
process.env.CLOUDINARY_API_KEY = process.env.CLOUDINARY_API_KEY || 'test-key'
process.env.CLOUDINARY_API_SECRET = process.env.CLOUDINARY_API_SECRET || 'test-secret'

const { default: app } = await import('../src/app.js')
const { default: OtpChallenge } = await import('../src/models/OtpChallenge.js')
const { default: Worker } = await import('../src/models/Worker.js')
const { default: WorkerDocument } = await import('../src/models/WorkerDocument.js')
const { default: Admin } = await import('../src/models/Admin.js')
const { default: AuditLog } = await import('../src/models/AuditLog.js')
const { default: Notification } = await import('../src/models/Notification.js')
const { default: TradeTaxonomy } = await import('../src/models/TradeTaxonomy.js')
const { DEFAULT_TRADE_TAXONOMY } = await import('../src/config/defaultTaxonomy.js')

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

const makeQuery = (result) => ({
  select() { return this },
  sort() { return this },
  session() { return this },
  lean() { return Promise.resolve(result) },
  then(resolve, reject) {
    return Promise.resolve(result).then(resolve, reject)
  },
})

const workerMobile = '+919876543299'
const adminId = new mongoose.Types.ObjectId()
const adminPasswordHash = await bcrypt.hash('AdminPass#2026', 10)

let challengesStore = []
let workersStore = []
let docsStore = []
let auditEvents = []
let capturedOtps = []

const originalConsoleLog = console.log

test.before(() => {
  process.env.NODE_ENV = 'test'
  process.env.OTP_DELIVERY_PROVIDER = 'WEBHOOK'
  process.env.OTP_WEBHOOK_URL = 'https://otp.example.test/reg'

  // Capture registration OTPs printed by sendOtp in otp.service.js
  console.log = (...args) => {
    const line = args.join(' ')
    const m = line.match(/^OTP:\s*(\d{6})$/)
    if (m) capturedOtps.push(m[1])
  }

  OtpChallenge.deleteMany = async () => {
    challengesStore = []
    return { deletedCount: 1 }
  }

  OtpChallenge.create = async (doc) => {
    const created = { _id: new mongoose.Types.ObjectId(), consumedAt: null, ...doc }
    challengesStore.push(created)
    return created
  }

  OtpChallenge.findOne = (filter) =>
    makeQuery(
      challengesStore.find(
        (c) =>
          c.mobileNumber === filter.mobileNumber &&
          c.purpose === filter.purpose &&
          c.consumedAt === null
      ) || null
    )

  OtpChallenge.findOneAndUpdate = (filter, update) => {
    const idx = challengesStore.findIndex(
      (c) => String(c._id) === String(filter._id) && c.consumedAt === null
    )
    if (idx === -1) return makeQuery(null)
    const next = { ...challengesStore[idx] }
    if (update.$inc?.attempts) next.attempts += update.$inc.attempts
    challengesStore[idx] = next
    return makeQuery(next)
  }

  OtpChallenge.updateOne = async (filter, update) => {
    const idx = challengesStore.findIndex(
      (c) => String(c._id) === String(filter._id) && c.consumedAt === null
    )
    if (idx === -1) return { modifiedCount: 0 }
    if (update.$set) Object.assign(challengesStore[idx], update.$set)
    return { modifiedCount: 1 }
  }

  Worker.findOne = (filter) =>
    makeQuery(
      workersStore.find((w) => {
        if (filter._id && String(w._id) !== String(filter._id)) return false
        if (filter.mobileNumber && w.mobileNumber !== filter.mobileNumber) return false
        if (filter.applicationId && w.applicationId !== filter.applicationId) return false
        return true
      }) || null
    )

  Worker.findById = (id) =>
    makeQuery(workersStore.find((w) => String(w._id) === String(id)) || null)

  Worker.exists = async (filter) => {
    const match = workersStore.find((w) =>
      filter.mobileNumber ? w.mobileNumber === filter.mobileNumber : false
    )
    return match ? { _id: match._id } : null
  }

  TradeTaxonomy.countDocuments = async () => DEFAULT_TRADE_TAXONOMY.length
  TradeTaxonomy.findOne = (filter) => {
    const match = DEFAULT_TRADE_TAXONOMY.find(
      (t) =>
        (!filter.tradeName || t.tradeName === filter.tradeName) &&
        (!filter.tradeId || t.tradeId === filter.tradeId) &&
        (!filter.isActive || t.isActive === true)
    )
    return makeQuery(match || null)
  }

  Worker.create = async (doc) => {
    const created = {
      _id: new mongoose.Types.ObjectId(),
      applicationStatus: 'DRAFT',
      verificationTier: 'TIER_0',
      passStatus: 'NOT_ISSUED',
      applicationStatusHistory: [],
      createdAt: new Date(),
      updatedAt: new Date(),
      ...doc,
    }
    workersStore.push(created)
    return created
  }

  Worker.findOneAndUpdate = (filter, update) => {
    const idx = workersStore.findIndex((w) => {
      if (filter._id && String(w._id) !== String(filter._id)) return false
      if (filter.mobileNumber && w.mobileNumber !== filter.mobileNumber) return false
      if (filter.applicationStatus && w.applicationStatus !== filter.applicationStatus) return false
      return true
    })
    if (idx === -1) return makeQuery(null)
    const next = { ...workersStore[idx], ...(update.$set || {}) }
    if (update.$push?.applicationStatusHistory) {
      next.applicationStatusHistory = [
        ...(next.applicationStatusHistory || []),
        update.$push.applicationStatusHistory,
      ]
    }
    workersStore[idx] = next
    return makeQuery(next)
  }

  WorkerDocument.exists = async (filter) => {
    const match = docsStore.find(
      (d) =>
        String(d.workerId) === String(filter.workerId) &&
        d.documentType === filter.documentType
    )
    return match ? { _id: match._id } : null
  }

  WorkerDocument.find = (filter) =>
    makeQuery(docsStore.filter((d) => String(d.workerId) === String(filter.workerId)))

  Admin.findOne = (filter) => {
    if (filter.email === 'admin@workcred.in') {
      return makeQuery({
        _id: adminId,
        name: 'Compliance Lead',
        email: 'admin@workcred.in',
        role: 'COMPLIANCE_LEAD',
        status: 'ACTIVE',
        passwordHash: adminPasswordHash,
        async save() {
          return this
        },
      })
    }
    return makeQuery(null)
  }

  Admin.findById = (id) => {
    if (String(id) === String(adminId)) {
      return makeQuery({
        _id: adminId,
        name: 'Compliance Lead',
        email: 'admin@workcred.in',
        role: 'COMPLIANCE_LEAD',
        status: 'ACTIVE',
      })
    }
    return makeQuery(null)
  }

  Notification.create = async () => ({})
  Notification.findOne = () => makeQuery(null)
  Notification.findOneAndUpdate = () => makeQuery({})
  Notification.updateOne = async () => ({ acknowledged: true })
  Worker.updateOne = async () => ({ modifiedCount: 1 })

  AuditLog.create = async (docs) => {
    const arr = Array.isArray(docs) ? docs : [docs]
    auditEvents.push(...arr)
    return arr
  }

  mongoose.startSession = async () => ({
    async withTransaction(fn) {
      await fn()
    },
    async endSession() {},
  })
})

test.after(() => {
  console.log = originalConsoleLog
})

test.beforeEach(() => {
  challengesStore = []
  workersStore = []
  docsStore = []
  auditEvents = []
  capturedOtps = []
})

test('end-to-end worker OTP -> registration -> profile retrieval -> submission -> admin login -> application decision', async () => {
  // 1. Request OTP
  const sendRes = await invokeApp({
    method: 'POST',
    url: '/api/auth/send-otp',
    headers: { 'Content-Type': 'application/json' },
    body: Buffer.from(JSON.stringify({ mobileNumber: workerMobile })),
  })
  assert.equal(sendRes.status, 200)
  assert.equal(capturedOtps.length, 1)

  // 2. Verify OTP -> issues WORKER_REGISTRATION token
  const verifyRes = await invokeApp({
    method: 'POST',
    url: '/api/auth/verify-otp',
    headers: { 'Content-Type': 'application/json' },
    body: Buffer.from(
      JSON.stringify({ mobileNumber: workerMobile, otp: capturedOtps[0] })
    ),
  })
  assert.equal(verifyRes.status, 200)
  const verifyData = (await verifyRes.json()).data
  assert.equal(verifyData.tokenType, 'REGISTRATION')
  assert.equal(verifyData.accountExists, false)
  const regToken = verifyData.token

  // 3. Register worker
  const regRes = await invokeApp({
    method: 'POST',
    url: '/api/workers/register',
    headers: {
      Authorization: `Bearer ${regToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(
      JSON.stringify({
        fullName: 'Deepak Verma',
        yearOfBirth: 1995,
        preferredLanguage: 'en',
        workAffiliation: 'INDEPENDENT',
        primaryTrade: 'electrician',
        skills: ['House wiring'],
        yearsOfExperience: 4,
        workingLocality: 'Bengaluru, Karnataka',
        consent: {
          identityDocumentReview: true,
          selectiveDisclosurePass: true,
          statusAlerts: true,
          language: 'en',
          consentVersion: 'v1.0',
        },
      })
    ),
  })
  assert.equal(regRes.status, 201)
  const regPayload = (await regRes.json()).data
  const workerToken = regPayload.accessToken
  const workerId = regPayload.id
  assert.equal(regPayload.applicationStatus, 'DRAFT')

  // 4. Retrieve profile
  const meRes = await invokeApp({
    method: 'GET',
    url: '/api/workers/me',
    headers: { Authorization: `Bearer ${workerToken}` },
  })
  assert.equal(meRes.status, 200)
  const meData = (await meRes.json()).data
  assert.equal((meData.worker || meData).fullName, 'Deepak Verma')

  // 5. Attach identity doc stub and submit application
  docsStore.push({
    _id: new mongoose.Types.ObjectId(),
    workerId: new mongoose.Types.ObjectId(workerId),
    documentType: 'IDENTITY_PROOF',
    reviewStatus: 'PENDING',
  })

  const subRes = await invokeApp({
    method: 'POST',
    url: '/api/workers/me/submit',
    headers: { Authorization: `Bearer ${workerToken}` },
  })
  assert.equal(subRes.status, 200)
  const subData = (await subRes.json()).data
  assert.equal((subData.worker || subData).applicationStatus, 'SUBMITTED')

  // 6. Admin login
  const adminLoginRes = await invokeApp({
    method: 'POST',
    url: '/api/admin/login',
    headers: { 'Content-Type': 'application/json' },
    body: Buffer.from(
      JSON.stringify({ email: 'admin@workcred.in', password: 'AdminPass#2026' })
    ),
  })
  assert.equal(adminLoginRes.status, 200)
  const adminLoginData = (await adminLoginRes.json()).data
  const adminToken = adminLoginData.accessToken || adminLoginData.token

  // 7. Admin approves application (tier remains TIER_0, Pass remains NOT_ISSUED)
  const decisionRes = await invokeApp({
    method: 'POST',
    url: `/api/admin/providers/${workerId}/decision`,
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(
      JSON.stringify({
        decision: 'APPROVE',
        reason: 'Application details verified against submitted profile',
      })
    ),
  })
  assert.equal(decisionRes.status, 200)
  const decidedData = (await decisionRes.json()).data
  assert.equal(decidedData.newStatus || decidedData.applicationStatus, 'APPROVED')
  assert.equal(workersStore[0].applicationStatus, 'APPROVED')
  assert.equal(workersStore[0].verificationTier, 'TIER_0')
  assert.equal(workersStore[0].passStatus, 'NOT_ISSUED')
})

test('expired JWT tokens are rejected with 401 across worker and admin endpoints', async () => {
  const expiredWorkerToken = jwt.sign(
    {
      workerId: new mongoose.Types.ObjectId().toString(),
      mobileNumber: workerMobile,
      purpose: 'WORKER_ACCESS',
    },
    process.env.JWT_SECRET,
    {
      algorithm: 'HS256',
      expiresIn: '-10s',
      issuer: 'workcred-api',
      audience: 'workcred-worker-access',
    }
  )

  const expiredAdminToken = jwt.sign(
    {
      adminId: adminId.toString(),
      purpose: 'ADMIN_ACCESS',
    },
    process.env.JWT_SECRET,
    {
      algorithm: 'HS256',
      expiresIn: '-10s',
      issuer: 'workcred-api',
      audience: 'workcred-admin-access',
    }
  )

  const resWorker = await invokeApp({
    method: 'GET',
    url: '/api/workers/me',
    headers: { Authorization: `Bearer ${expiredWorkerToken}` },
  })
  assert.equal(resWorker.status, 401)

  const resAdmin = await invokeApp({
    method: 'GET',
    url: '/api/admin/overview',
    headers: { Authorization: `Bearer ${expiredAdminToken}` },
  })
  assert.equal(resAdmin.status, 401)
})
