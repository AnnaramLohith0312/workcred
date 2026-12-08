import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { Writable } from 'node:stream'
import { randomBytes } from 'node:crypto'
import mongoose from 'mongoose'

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-verifier-tests'
process.env.OTP_SECRET = process.env.OTP_SECRET || 'test-otp-secret-for-verifier-tests'
process.env.CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || 'test-cloud'
process.env.CLOUDINARY_API_KEY = process.env.CLOUDINARY_API_KEY || 'test-key'
process.env.CLOUDINARY_API_SECRET = process.env.CLOUDINARY_API_SECRET || 'test-secret'

const { default: app } = await import('../src/app.js')
const { default: VerifierOrg } = await import('../src/models/VerifierOrg.js')
const { default: VerifierUser } = await import('../src/models/VerifierUser.js')
const { default: Worker } = await import('../src/models/Worker.js')
const { default: Pass } = await import('../src/models/Pass.js')
const { default: WorkLog } = await import('../src/models/WorkLog.js')
const { default: OtpChallenge } = await import('../src/models/OtpChallenge.js')
const { default: Admin } = await import('../src/models/Admin.js')
const { default: AuditLog } = await import('../src/models/AuditLog.js')
const { hashOtp } = await import('../src/services/otp.service.js')
const {
  generateAdminAccessToken,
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

const makeQuery = (result) => ({
  select() { return this },
  sort() { return this },
  skip() { return this },
  limit() { return this },
  session() { return this },
  lean() { return Promise.resolve(result) },
  then(resolve, reject) {
    return Promise.resolve(result).then(resolve, reject)
  },
})

const workerId = new mongoose.Types.ObjectId()
const complianceId = new mongoose.Types.ObjectId()
const reviewerId = new mongoose.Types.ObjectId()
const activePassId = 'WCP-2026-AABBCCDDEEFF'
const suspendedPassId = 'WCP-2026-112233445566'

const complianceAdmin = {
  _id: complianceId,
  name: 'Compliance Lead',
  email: 'lead@workcred.in',
  role: 'COMPLIANCE_LEAD',
  status: 'ACTIVE',
}

const reviewerAdmin = {
  _id: reviewerId,
  name: 'Senior Reviewer',
  email: 'reviewer@workcred.in',
  role: 'SENIOR_REVIEWER',
  status: 'ACTIVE',
}

let orgsStore = []
let usersStore = []
let workersStore = []
let passesStore = []
let workLogsStore = []
let challengesStore = []
let auditEvents = []

const complianceToken = generateAdminAccessToken(complianceAdmin)
const reviewerToken = generateAdminAccessToken(reviewerAdmin)

test.before(() => {
  Admin.findById = (id) => {
    if (String(id) === String(complianceId)) return makeQuery(complianceAdmin)
    if (String(id) === String(reviewerId)) return makeQuery(reviewerAdmin)
    return makeQuery(null)
  }

  VerifierOrg.create = async (docs) => {
    const arr = Array.isArray(docs) ? docs : [docs]
    const created = arr.map((d) => ({
      _id: new mongoose.Types.ObjectId(),
      createdAt: new Date(),
      ...d,
    }))
    orgsStore.push(...created)
    return Array.isArray(docs) ? created : created[0]
  }

  VerifierOrg.findById = (id) =>
    makeQuery(orgsStore.find((o) => String(o._id) === String(id)) || null)

  VerifierOrg.findOneAndUpdate = (filter, update) => {
    const idx = orgsStore.findIndex((o) => String(o._id) === String(filter._id))
    if (idx === -1) return makeQuery(null)
    const next = { ...orgsStore[idx], ...(update.$set || {}) }
    orgsStore[idx] = next
    return makeQuery(next)
  }

  VerifierUser.findOne = (filter) =>
    makeQuery(usersStore.find((u) => u.email === filter.email) || null)

  VerifierUser.findById = (id) =>
    makeQuery(usersStore.find((u) => String(u._id) === String(id)) || null)

  VerifierUser.find = (filter) =>
    makeQuery(usersStore.filter((u) => String(u.verifierOrgId) === String(filter.verifierOrgId)))

  VerifierUser.create = async (docs) => {
    const arr = Array.isArray(docs) ? docs : [docs]
    const created = arr.map((d) => ({
      _id: new mongoose.Types.ObjectId(),
      status: 'ACTIVE',
      createdAt: new Date(),
      ...d,
      async save() {
        return this
      },
    }))
    usersStore.push(...created)
    return Array.isArray(docs) ? created : created[0]
  }

  Worker.findOne = (filter) =>
    makeQuery(workersStore.find((w) => w.passId === filter.passId) || null)

  Worker.findById = (id) =>
    makeQuery(workersStore.find((w) => String(w._id) === String(id)) || null)

  Pass.findOne = (filter) =>
    makeQuery(passesStore.find((p) => p.passId === filter.passId) || null)

  WorkLog.findById = (id) =>
    makeQuery(workLogsStore.find((w) => String(w._id) === String(id)) || null)

  WorkLog.findOneAndUpdate = (filter, update) => {
    const idx = workLogsStore.findIndex(
      (w) => String(w._id) === String(filter._id) && w.evidenceLevel === filter.evidenceLevel
    )
    if (idx === -1) return makeQuery(null)
    const next = { ...workLogsStore[idx], ...(update.$set || {}) }
    workLogsStore[idx] = next
    return makeQuery(next)
  }

  OtpChallenge.findOne = (filter) =>
    makeQuery(
      challengesStore.find(
        (c) => c.challengeToken === filter.challengeToken && c.purpose === filter.purpose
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

  AuditLog.create = async (docs) => {
    const arr = Array.isArray(docs) ? docs : [docs]
    const withDates = arr.map((d) => ({
      _id: new mongoose.Types.ObjectId(),
      createdAt: new Date(),
      ...d,
    }))
    auditEvents.push(...withDates)
    return withDates
  }

  AuditLog.find = (filter) => {
    const orClauses = filter.$or || []
    return makeQuery(
      auditEvents.filter((e) =>
        orClauses.some(
          (c) =>
            (c['metadata.verifierOrgId'] &&
              e.metadata?.verifierOrgId === c['metadata.verifierOrgId']) ||
            (c.targetReference && e.targetReference === c.targetReference)
        )
      )
    )
  }

  AuditLog.countDocuments = async (filter) => {
    const orClauses = filter.$or || []
    return auditEvents.filter((e) =>
      orClauses.some(
        (c) =>
          (c['metadata.verifierOrgId'] &&
            e.metadata?.verifierOrgId === c['metadata.verifierOrgId']) ||
          (c.targetReference && e.targetReference === c.targetReference)
      )
    ).length
  }

  mongoose.startSession = async () => ({
    async withTransaction(fn) {
      await fn()
    },
    async endSession() {},
  })
})

test.beforeEach(() => {
  orgsStore = []
  usersStore = []
  workersStore = [
    {
      _id: workerId,
      fullName: 'Suresh Menon',
      mobileNumber: '+919876543211',
      applicationId: 'WC-2026-55001',
      primaryTrade: 'electrician',
      skills: ['House wiring'],
      yearsOfExperience: 6,
      verificationTier: 'TIER_1',
      passId: activePassId,
      passStatus: 'ACTIVE',
      applicationStatus: 'APPROVED',
      consent: { selectiveDisclosurePass: true },
    },
    {
      _id: new mongoose.Types.ObjectId(),
      fullName: 'Blocked Worker',
      mobileNumber: '+919876543212',
      applicationId: 'WC-2026-55002',
      primaryTrade: 'plumber',
      verificationTier: 'TIER_1',
      passId: suspendedPassId,
      passStatus: 'SUSPENDED',
      applicationStatus: 'APPROVED',
      consent: { selectiveDisclosurePass: true },
    },
  ]
  passesStore = [
    {
      passId: activePassId,
      status: 'ACTIVE',
      issuedAt: new Date('2026-10-01'),
      expiresAt: new Date(Date.now() + 86400000 * 30),
      verificationTierAtIssuance: 'TIER_1',
    },
    {
      passId: suspendedPassId,
      status: 'SUSPENDED',
      issuedAt: new Date('2026-10-01'),
      expiresAt: new Date(Date.now() + 86400000 * 30),
      verificationTierAtIssuance: 'TIER_1',
    },
  ]
  workLogsStore = [
    {
      _id: new mongoose.Types.ObjectId(),
      workerId,
      applicationId: 'WC-2026-55001',
      workTitle: 'RWA Generator Switchgear Check',
      workDescription: 'Tested ATS panel and earthing continuity for Block B',
      trade: 'electrician',
      skills: ['Earthing'],
      completionDate: new Date('2026-10-18'),
      locality: 'HSR Layout, Bengaluru',
      evidenceLevel: 'L1',
      attestationStatus: 'PENDING_ATTESTATION',
      updateHistory: [],
    },
  ]
  challengesStore = []
  auditEvents = []
})

test('verifier registration, role permissions, QR Pass scan with access logs, L2 attestation, suspension, and security boundaries', async () => {
  // 1. Register RWA Verifier Organisation
  const regRes = await invokeApp({
    method: 'POST',
    url: '/api/verifier/register',
    headers: { 'Content-Type': 'application/json' },
    body: Buffer.from(
      JSON.stringify({
        orgName: 'Greenview Apartments RWA',
        orgType: 'RWA',
        city: 'Bengaluru',
        state: 'Karnataka',
        contactEmail: 'rwa@greenview.in',
        contactPhone: '+919876543290',
        adminName: 'RWA President',
        adminEmail: 'president@greenview.in',
        password: 'StrongPassword123',
      })
    ),
  })
  assert.equal(regRes.status, 201)
  const regData = (await regRes.json()).data
  const orgId = regData.org.id

  const loginRes = await invokeApp({
    method: 'POST',
    url: '/api/verifier/login',
    headers: { 'Content-Type': 'application/json' },
    body: Buffer.from(
      JSON.stringify({
        email: 'president@greenview.in',
        password: 'StrongPassword123',
      })
    ),
  })
  assert.equal(loginRes.status, 200)
  const adminToken = (await loginRes.json()).data.token

  // 2. Create GATE_GUARD and RWA_ATTESTOR accounts
  const guardRes = await invokeApp({
    method: 'POST',
    url: '/api/verifier/users',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(
      JSON.stringify({
        name: 'Main Gate Guard',
        email: 'guard@greenview.in',
        password: 'GuardPassword123',
        role: 'GATE_GUARD',
      })
    ),
  })
  assert.equal(guardRes.status, 201)
  const guardUser = (await guardRes.json()).data.user

  const attestorRes = await invokeApp({
    method: 'POST',
    url: '/api/verifier/users',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(
      JSON.stringify({
        name: 'RWA Secretary',
        email: 'secretary@greenview.in',
        password: 'SecretaryPassword123',
        role: 'RWA_ATTESTOR',
      })
    ),
  })
  assert.equal(attestorRes.status, 201)
  const attestorUser = (await attestorRes.json()).data.user

  const guardToken = generateVerifierAccessToken({
    id: guardUser.id,
    verifierOrgId: orgId,
  })
  const attestorToken = generateVerifierAccessToken({
    id: attestorUser.id,
    verifierOrgId: orgId,
  })

  // 3. GATE_GUARD scans QR URL -> returns permitted Pass details only + logs VERIFIER_PASS_SCANNED
  const scanRes = await invokeApp({
    method: 'POST',
    url: '/api/verifier/passes/scan',
    headers: {
      Authorization: `Bearer ${guardToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(
      JSON.stringify({ qrValue: `https://workcred.in/verify/${activePassId}` })
    ),
  })
  assert.equal(scanRes.status, 200)
  const scannedPass = (await scanRes.json()).data.pass
  assert.equal(scannedPass.status, 'ACTIVE')
  assert.equal(scannedPass.profile.fullName, 'Suresh Menon')
  assert.equal('mobileNumber' in scannedPass.profile, false)
  assert.equal('_id' in scannedPass, false)
  assert.equal(auditEvents.at(-1)?.action, 'VERIFIER_PASS_SCANNED')

  // Suspended Pass withholds profile details
  const susScanRes = await invokeApp({
    method: 'POST',
    url: '/api/verifier/passes/scan',
    headers: {
      Authorization: `Bearer ${guardToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(JSON.stringify({ qrValue: suspendedPassId })),
  })
  assert.equal(susScanRes.status, 200)
  const susPass = (await susScanRes.json()).data.pass
  assert.equal(susPass.status, 'SUSPENDED')
  assert.equal(susPass.profile, undefined)

  // 4. L2 OTP Work-Log Attestation: GATE_GUARD blocked (403), RWA_ATTESTOR succeeds (200)
  const challengeToken = randomBytes(24).toString('hex')
  const validOtp = '654321'
  challengesStore.push({
    _id: new mongoose.Types.ObjectId(),
    purpose: 'WORKLOG_L2_ATTESTATION',
    challengeToken,
    workLogId: workLogsStore[0]._id,
    workerId,
    attestorType: 'RWA',
    attestorName: 'RWA Secretary',
    attestorOrg: 'Greenview Apartments RWA',
    maskedMobileNumber: '+91******90',
    mobileHash: hashOtp('+919876543290'),
    otpHash: hashOtp(validOtp),
    expiresAt: new Date(Date.now() + 600000),
    attempts: 0,
    maxAttempts: 5,
    consumedAt: null,
  })

  const guardAttest = await invokeApp({
    method: 'POST',
    url: `/api/verifier/work-attestations/${challengeToken}/verify`,
    headers: {
      Authorization: `Bearer ${guardToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(JSON.stringify({ otp: validOtp, outcome: 'ATTESTED' })),
  })
  assert.equal(guardAttest.status, 403)

  const rwaAttest = await invokeApp({
    method: 'POST',
    url: `/api/verifier/work-attestations/${challengeToken}/verify`,
    headers: {
      Authorization: `Bearer ${attestorToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(JSON.stringify({ otp: validOtp, outcome: 'ATTESTED' })),
  })
  assert.equal(rwaAttest.status, 200)
  assert.equal((await rwaAttest.json()).data.attestation.evidenceLevel, 'L2')
  assert.equal(workLogsStore[0].evidenceLevel, 'L2')

  // 5. Security boundaries: Verifier cannot access admin endpoints, docs, tiers, or Passes
  const docsAttempt = await invokeApp({
    method: 'GET',
    url: `/api/admin/providers/${workerId.toString()}/documents`,
    headers: { Authorization: `Bearer ${adminToken}` },
  })
  assert.equal(docsAttempt.status, 401)

  const directoryAttempt = await invokeApp({
    method: 'GET',
    url: '/api/admin/providers',
    headers: { Authorization: `Bearer ${adminToken}` },
  })
  assert.equal(directoryAttempt.status, 401)

  // 6. VERIFIER_ADMIN sees access & attestation audit logs; GATE_GUARD cannot (403)
  const guardLogs = await invokeApp({
    method: 'GET',
    url: '/api/verifier/audit-logs',
    headers: { Authorization: `Bearer ${guardToken}` },
  })
  assert.equal(guardLogs.status, 403)

  const adminLogs = await invokeApp({
    method: 'GET',
    url: '/api/verifier/audit-logs',
    headers: { Authorization: `Bearer ${adminToken}` },
  })
  assert.equal(adminLogs.status, 200)
  assert.ok((await adminLogs.json()).data.auditLogs.length >= 4)

  // 7. Organisation suspension: SENIOR_REVIEWER blocked (403), COMPLIANCE_LEAD suspends -> immediately blocks verifier JWT (403)
  const revSus = await invokeApp({
    method: 'PATCH',
    url: `/api/admin/verifiers/${orgId}/status`,
    headers: {
      Authorization: `Bearer ${reviewerToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(JSON.stringify({ status: 'SUSPENDED', reason: 'Unauthorised role' })),
  })
  assert.equal(revSus.status, 403)

  const compSus = await invokeApp({
    method: 'PATCH',
    url: `/api/admin/verifiers/${orgId}/status`,
    headers: {
      Authorization: `Bearer ${complianceToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(
      JSON.stringify({ status: 'SUSPENDED', reason: 'Repeated misuse reported' })
    ),
  })
  assert.equal(compSus.status, 200)

  const blockedScan = await invokeApp({
    method: 'POST',
    url: '/api/verifier/passes/scan',
    headers: {
      Authorization: `Bearer ${guardToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(JSON.stringify({ qrValue: activePassId })),
  })
  assert.equal(blockedScan.status, 403)
})
