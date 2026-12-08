import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { Writable } from 'node:stream'
import mongoose from 'mongoose'

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-bulk-onboarding-tests'
process.env.CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || 'test-cloud'
process.env.CLOUDINARY_API_KEY = process.env.CLOUDINARY_API_KEY || 'test-key'
process.env.CLOUDINARY_API_SECRET = process.env.CLOUDINARY_API_SECRET || 'test-secret'

const { default: app } = await import('../src/app.js')
const { default: Agency } = await import('../src/models/Agency.js')
const { default: AgencyUser } = await import('../src/models/AgencyUser.js')
const { default: Worker } = await import('../src/models/Worker.js')
const { default: TradeTaxonomy } = await import('../src/models/TradeTaxonomy.js')
const { default: BulkImportBatch } = await import('../src/models/BulkImportBatch.js')
const { default: BulkOnboardingInvite } = await import('../src/models/BulkOnboardingInvite.js')
const { default: AuditLog } = await import('../src/models/AuditLog.js')
const { DEFAULT_TRADE_TAXONOMY } = await import('../src/config/defaultTaxonomy.js')
const {
  generateAgencyAccessToken,
  generateWorkerAccessToken,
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
        text: bodyStr,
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
  limit() { return this },
  session() { return this },
  lean() { return Promise.resolve(result) },
  then(resolve, reject) {
    return Promise.resolve(result).then(resolve, reject)
  },
})

const verifiedAgencyId = new mongoose.Types.ObjectId()
const unverifiedAgencyId = new mongoose.Types.ObjectId()
const otherAgencyId = new mongoose.Types.ObjectId()

const agencyAdminId = new mongoose.Types.ObjectId()
const agencyViewerId = new mongoose.Types.ObjectId()
const unverifiedAdminId = new mongoose.Types.ObjectId()
const otherAdminId = new mongoose.Types.ObjectId()

const existingWorkerMobile = '+919876543210'

const agencyAdminToken = generateAgencyAccessToken({
  _id: agencyAdminId,
  agencyId: verifiedAgencyId,
})
const agencyViewerToken = generateAgencyAccessToken({
  _id: agencyViewerId,
  agencyId: verifiedAgencyId,
})
const unverifiedToken = generateAgencyAccessToken({
  _id: unverifiedAdminId,
  agencyId: unverifiedAgencyId,
})
const otherAgencyToken = generateAgencyAccessToken({
  _id: otherAdminId,
  agencyId: otherAgencyId,
})
const workerToken = generateWorkerAccessToken({
  _id: new mongoose.Types.ObjectId(),
  mobileNumber: existingWorkerMobile,
})

let batchesStore = []
let invitesStore = []
let auditEvents = []

test.before(() => {
  Agency.findById = (id) => {
    if (String(id) === String(verifiedAgencyId)) {
      return makeQuery({
        _id: verifiedAgencyId,
        agencyCode: 'AGY-2026-VER1',
        legalName: 'Verified Agency Pvt Ltd',
        displayName: 'Verified Agency',
        verificationStatus: 'VERIFIED',
      })
    }
    if (String(id) === String(unverifiedAgencyId)) {
      return makeQuery({
        _id: unverifiedAgencyId,
        agencyCode: 'AGY-2026-PEND1',
        legalName: 'Pending Agency Pvt Ltd',
        displayName: 'Pending Agency',
        verificationStatus: 'PENDING_VERIFICATION',
      })
    }
    if (String(id) === String(otherAgencyId)) {
      return makeQuery({
        _id: otherAgencyId,
        agencyCode: 'AGY-2026-OTH1',
        legalName: 'Other Agency Pvt Ltd',
        displayName: 'Other Agency',
        verificationStatus: 'VERIFIED',
      })
    }
    return makeQuery(null)
  }

  AgencyUser.findById = (id) => {
    if (String(id) === String(agencyAdminId)) {
      return makeQuery({
        _id: agencyAdminId,
        agencyId: verifiedAgencyId,
        name: 'Agency Admin',
        email: 'admin@verified.in',
        role: 'AGENCY_ADMIN',
        status: 'ACTIVE',
      })
    }
    if (String(id) === String(agencyViewerId)) {
      return makeQuery({
        _id: agencyViewerId,
        agencyId: verifiedAgencyId,
        name: 'Agency Viewer',
        email: 'viewer@verified.in',
        role: 'AGENCY_VIEWER',
        status: 'ACTIVE',
      })
    }
    if (String(id) === String(unverifiedAdminId)) {
      return makeQuery({
        _id: unverifiedAdminId,
        agencyId: unverifiedAgencyId,
        name: 'Pending Admin',
        email: 'admin@pending.in',
        role: 'AGENCY_ADMIN',
        status: 'ACTIVE',
      })
    }
    if (String(id) === String(otherAdminId)) {
      return makeQuery({
        _id: otherAdminId,
        agencyId: otherAgencyId,
        name: 'Other Admin',
        email: 'admin@other.in',
        role: 'AGENCY_ADMIN',
        status: 'ACTIVE',
      })
    }
    return makeQuery(null)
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

  Worker.find = (filter) => {
    const mobiles = filter?.mobileNumber?.$in || []
    return makeQuery(
      mobiles.includes(existingWorkerMobile)
        ? [{ mobileNumber: existingWorkerMobile }]
        : []
    )
  }

  BulkOnboardingInvite.find = (filter) => {
    const mobiles = filter?.mobileNumber?.$in || []
    return makeQuery(
      invitesStore.filter(
        (i) => mobiles.includes(i.mobileNumber) && i.status === filter.status
      )
    )
  }

  BulkOnboardingInvite.insertMany = async (docs) => {
    const created = docs.map((d) => ({ _id: new mongoose.Types.ObjectId(), ...d }))
    invitesStore.push(...created)
    return created
  }

  BulkImportBatch.create = async (doc) => {
    const created = {
      _id: new mongoose.Types.ObjectId(),
      createdAt: new Date(),
      ...doc,
    }
    batchesStore.push(created)
    return created
  }

  BulkImportBatch.findOne = (filter) => {
    const match = batchesStore.find((b) => {
      if (filter.batchId && b.batchId !== filter.batchId) return false
      if (filter.sourceType && b.sourceType !== filter.sourceType) return false
      if (filter.agencyId && String(b.agencyId) !== String(filter.agencyId)) return false
      return true
    })
    return makeQuery(match || null)
  }

  BulkImportBatch.find = (filter) =>
    makeQuery(
      batchesStore.filter((b) => {
        if (filter.sourceType && b.sourceType !== filter.sourceType) return false
        if (filter.agencyId && String(b.agencyId) !== String(filter.agencyId)) return false
        return true
      })
    )

  BulkImportBatch.findOneAndUpdate = (filter, update) => {
    const idx = batchesStore.findIndex(
      (b) => String(b._id) === String(filter._id) && b.status === filter.status
    )
    if (idx === -1) return makeQuery(null)
    const next = { ...batchesStore[idx], ...(update.$set || {}) }
    batchesStore[idx] = next
    return makeQuery(next)
  }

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

test.beforeEach(() => {
  batchesStore = []
  invitesStore = []
  auditEvents = []
})

test('template download, authorisation guards, and batch size limit (>100 rows)', async () => {
  const tplRes = await invokeApp({
    method: 'GET',
    url: '/api/agency/bulk-onboarding/template',
    headers: { Authorization: `Bearer ${agencyAdminToken}` },
  })
  assert.equal(tplRes.status, 200)
  assert.ok(tplRes.text.includes('fullName,mobileNumber,primaryTrade'))

  // Worker cannot call agency bulk import (401)
  const workerAttempt = await invokeApp({
    method: 'POST',
    url: '/api/agency/bulk-onboarding/preview',
    headers: {
      Authorization: `Bearer ${workerToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(JSON.stringify({ csvContent: 'fullName,mobileNumber\nA,B' })),
  })
  assert.equal(workerAttempt.status, 401)

  // Unverified agency blocked (403)
  const unverifiedAttempt = await invokeApp({
    method: 'POST',
    url: '/api/agency/bulk-onboarding/preview',
    headers: {
      Authorization: `Bearer ${unverifiedToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(JSON.stringify({ csvContent: tplRes.text })),
  })
  assert.equal(unverifiedAttempt.status, 403)

  // AGENCY_VIEWER cannot preview/import (403)
  const viewerAttempt = await invokeApp({
    method: 'POST',
    url: '/api/agency/bulk-onboarding/preview',
    headers: {
      Authorization: `Bearer ${agencyViewerToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(JSON.stringify({ csvContent: tplRes.text })),
  })
  assert.equal(viewerAttempt.status, 403)

  // Batch size > 100 rows rejected (400)
  const header = 'fullName,mobileNumber,primaryTrade,skills,yearsOfExperience,city,state,preferredLanguage'
  const lines = [header]
  for (let i = 0; i < 101; i++) {
    lines.push(`Worker ${i},+91987654${String(1000 + i)},electrician,House wiring,2,Bengaluru,Karnataka,en`)
  }
  const tooBigRes = await invokeApp({
    method: 'POST',
    url: '/api/agency/bulk-onboarding/preview',
    headers: {
      Authorization: `Bearer ${agencyAdminToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(JSON.stringify({ csvContent: lines.join('\n') })),
  })
  assert.equal(tooBigRes.status, 400)
})

test('preview detects accepted, rejected, intra-CSV duplicate, and existing worker rows; explicit confirmation stages invites without bypassing OTP or consent', async () => {
  const csv = [
    'fullName,mobileNumber,primaryTrade,skills,yearsOfExperience,city,state,preferredLanguage',
    // Row 2: Valid new worker
    'Kiran Rao,+919876543250,electrician,House wiring|Earthing,4,Bengaluru,Karnataka,en',
    // Row 3: Duplicate mobile in same CSV
    'Kiran Duplicate,+919876543250,electrician,House wiring,4,Bengaluru,Karnataka,en',
    // Row 4: Existing worker in DB
    `Existing Worker,${existingWorkerMobile},electrician,House wiring,5,Bengaluru,Karnataka,en`,
    // Row 5: Invalid skill & invalid mobile -> REJECTED
    'Bad Row,12345,electrician,InvalidSkillXYZ,2,Bengaluru,Karnataka,en',
    // Row 6: Formula injection -> REJECTED
    '=CMD(),+919876543251,electrician,House wiring,2,Bengaluru,Karnataka,en',
  ].join('\n')

  const previewRes = await invokeApp({
    method: 'POST',
    url: '/api/agency/bulk-onboarding/preview',
    headers: {
      Authorization: `Bearer ${agencyAdminToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(JSON.stringify({ fileName: 'team.csv', csvContent: csv })),
  })
  assert.equal(previewRes.status, 200)
  const previewBatch = (await previewRes.json()).data.batch
  assert.equal(previewBatch.status, 'PREVIEWED')
  assert.equal(previewBatch.totalRows, 5)
  assert.equal(previewBatch.acceptedCount, 1)
  assert.equal(previewBatch.duplicateCount, 1)
  assert.equal(previewBatch.existingWorkerCount, 1)
  assert.equal(previewBatch.rejectedCount, 2)
  assert.equal(invitesStore.length, 0) // Preview must not commit invites!
  assert.equal(auditEvents.at(-1)?.action, 'BULK_ONBOARDING_PREVIEWED')

  // Confirmation without explicit confirm: true fails (400)
  const unconfirmedRes = await invokeApp({
    method: 'POST',
    url: `/api/agency/bulk-onboarding/${previewBatch.batchId}/confirm`,
    headers: {
      Authorization: `Bearer ${agencyAdminToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(JSON.stringify({ confirm: false })),
  })
  assert.equal(unconfirmedRes.status, 400)

  // Another agency cannot confirm this batch (404)
  const crossAgencyConfirm = await invokeApp({
    method: 'POST',
    url: `/api/agency/bulk-onboarding/${previewBatch.batchId}/confirm`,
    headers: {
      Authorization: `Bearer ${otherAgencyToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(JSON.stringify({ confirm: true })),
  })
  assert.equal(crossAgencyConfirm.status, 404)

  // Explicit confirmation creates staged invite requiring OTP + Consent
  const confirmRes = await invokeApp({
    method: 'POST',
    url: `/api/agency/bulk-onboarding/${previewBatch.batchId}/confirm`,
    headers: {
      Authorization: `Bearer ${agencyAdminToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(JSON.stringify({ confirm: true })),
  })
  assert.equal(confirmRes.status, 200)
  const confirmed = (await confirmRes.json()).data.batch
  assert.equal(confirmed.status, 'CONFIRMED')
  assert.equal(invitesStore.length, 1)
  assert.equal(invitesStore[0].status, 'INVITED_PENDING_OTP_AND_CONSENT')
  assert.equal(invitesStore[0].requiresOtpVerification, true)
  assert.equal(invitesStore[0].requiresExplicitConsent, true)
  assert.equal(auditEvents.at(-1)?.action, 'BULK_ONBOARDING_CONFIRMED')

  // Replay confirmation is blocked (409)
  const replayConfirm = await invokeApp({
    method: 'POST',
    url: `/api/agency/bulk-onboarding/${previewBatch.batchId}/confirm`,
    headers: {
      Authorization: `Bearer ${agencyAdminToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(JSON.stringify({ confirm: true })),
  })
  assert.equal(replayConfirm.status, 409)
})
