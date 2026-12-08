import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { Writable } from 'node:stream'
import mongoose from 'mongoose'

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-attestation-tests'
process.env.OTP_SECRET = process.env.OTP_SECRET || 'test-otp-secret-for-attestation-tests'
process.env.CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || 'test-cloud'
process.env.CLOUDINARY_API_KEY = process.env.CLOUDINARY_API_KEY || 'test-key'
process.env.CLOUDINARY_API_SECRET = process.env.CLOUDINARY_API_SECRET || 'test-secret'

const { default: app } = await import('../src/app.js')
const { default: Worker } = await import('../src/models/Worker.js')
const { default: WorkLog } = await import('../src/models/WorkLog.js')
const { default: OtpChallenge } = await import('../src/models/OtpChallenge.js')
const { default: AuditLog } = await import('../src/models/AuditLog.js')
const { generateWorkerAccessToken } = await import('../src/services/token.service.js')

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

const workerId = new mongoose.Types.ObjectId()
const workerMobile = '+919876543211'
const workerRecord = {
  _id: workerId,
  mobileNumber: workerMobile,
  applicationId: 'WC-2026-99001',
  fullName: 'Ramesh Kumar',
}
const workerToken = generateWorkerAccessToken(workerRecord)

let workLogsStore = []
let challengesStore = []
let auditEvents = []
let dispatchedOtps = []

const originalFetch = globalThis.fetch
const originalNodeEnv = process.env.NODE_ENV
const originalProvider = process.env.OTP_DELIVERY_PROVIDER
const originalWebhookUrl = process.env.OTP_WEBHOOK_URL

test.before(() => {
  Worker.findById = (id) =>
    makeQuery(String(id) === String(workerId) ? workerRecord : null)

  WorkLog.findOne = (filter) => {
    const match = workLogsStore.find((w) => {
      if (filter._id && String(w._id) !== String(filter._id)) return false
      if (filter.workerId && String(w.workerId) !== String(filter.workerId)) return false
      return true
    })
    return makeQuery(match || null)
  }

  WorkLog.findById = (id) =>
    makeQuery(workLogsStore.find((w) => String(w._id) === String(id)) || null)

  WorkLog.findOneAndUpdate = (filter, update) => {
    const idx = workLogsStore.findIndex((w) => {
      if (filter._id && String(w._id) !== String(filter._id)) return false
      if (filter.workerId && String(w.workerId) !== String(filter.workerId)) return false
      if (filter.evidenceLevel && w.evidenceLevel !== filter.evidenceLevel) return false
      return true
    })
    if (idx === -1) return makeQuery(null)
    const next = { ...workLogsStore[idx] }
    if (update.$set) {
      for (const [k, v] of Object.entries(update.$set)) {
        if (k.startsWith('attestation.')) {
          const subKey = k.slice('attestation.'.length)
          next.attestation = { ...(next.attestation || {}), [subKey]: v }
        } else {
          next[k] = v
        }
      }
    }
    if (update.$push?.updateHistory) {
      next.updateHistory = [...(next.updateHistory || []), update.$push.updateHistory]
    }
    workLogsStore[idx] = next
    return makeQuery(next)
  }

  OtpChallenge.deleteMany = async (filter) => {
    challengesStore = challengesStore.filter((c) => {
      if (filter.workLogId && String(c.workLogId) !== String(filter.workLogId)) return true
      if (filter.purpose && c.purpose !== filter.purpose) return true
      if (filter.consumedAt === null && c.consumedAt !== null) return true
      return false
    })
    return { deletedCount: 1 }
  }

  OtpChallenge.create = async (doc) => {
    const created = { _id: new mongoose.Types.ObjectId(), consumedAt: null, ...doc }
    challengesStore.push(created)
    return created
  }

  OtpChallenge.findOne = (filter) => {
    const match = challengesStore.find((c) => {
      if (filter.challengeToken && c.challengeToken !== filter.challengeToken) return false
      if (filter.purpose && c.purpose !== filter.purpose) return false
      return true
    })
    return makeQuery(match || null)
  }

  OtpChallenge.findOneAndUpdate = (filter, update) => {
    const idx = challengesStore.findIndex((c) => {
      if (filter._id && String(c._id) !== String(filter._id)) return false
      if (filter.consumedAt === null && c.consumedAt !== null) return false
      if (filter.expiresAt?.$gt && new Date(c.expiresAt) <= filter.expiresAt.$gt) return false
      if (filter.$expr && c.attempts >= c.maxAttempts) return false
      return true
    })
    if (idx === -1) return makeQuery(null)
    const next = { ...challengesStore[idx] }
    if (update.$inc?.attempts) next.attempts += update.$inc.attempts
    challengesStore[idx] = next
    return makeQuery(next)
  }

  OtpChallenge.updateOne = async (filter, update) => {
    const idx = challengesStore.findIndex((c) => {
      if (filter._id && String(c._id) !== String(filter._id)) return false
      if (filter.consumedAt === null && c.consumedAt !== null) return false
      if (filter.expiresAt?.$gt && new Date(c.expiresAt) <= filter.expiresAt.$gt) return false
      return true
    })
    if (idx === -1) return { modifiedCount: 0 }
    if (update.$set) Object.assign(challengesStore[idx], update.$set)
    return { modifiedCount: 1 }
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

  globalThis.fetch = async (url, init) => {
    if (String(url) === 'https://otp-provider.example.test/send') {
      const payload = JSON.parse(init.body)
      dispatchedOtps.push(payload)
      return { ok: true, status: 200 }
    }
    throw new Error(`Unexpected fetch URL in test: ${url}`)
  }
})

test.after(() => {
  globalThis.fetch = originalFetch
  process.env.NODE_ENV = originalNodeEnv
  process.env.OTP_DELIVERY_PROVIDER = originalProvider
  process.env.OTP_WEBHOOK_URL = originalWebhookUrl
})

test.beforeEach(() => {
  workLogsStore = [
    {
      _id: new mongoose.Types.ObjectId(),
      workerId,
      applicationId: workerRecord.applicationId,
      workTitle: 'Apartment DB Rewiring',
      workDescription: 'Replaced main distribution board and tested earthing',
      trade: 'electrician',
      skills: ['House wiring'],
      skillIds: ['ELEC_HOUSE_WIRING'],
      completionDate: new Date('2026-10-10'),
      locality: 'Indiranagar, Bengaluru',
      evidenceLevel: 'L1',
      attestationStatus: 'SELF_RECORDED',
      updateHistory: [],
    },
  ]
  challengesStore = []
  auditEvents = []
  dispatchedOtps = []
  process.env.NODE_ENV = 'test'
  process.env.OTP_DELIVERY_PROVIDER = 'WEBHOOK'
  process.env.OTP_WEBHOOK_URL = 'https://otp-provider.example.test/send'
})

test('unconfigured OTP provider in production fails closed with 503', async () => {
  process.env.NODE_ENV = 'production'
  process.env.OTP_DELIVERY_PROVIDER = ''

  const logId = workLogsStore[0]._id.toString()
  const res = await invokeApp({
    method: 'POST',
    url: `/api/workers/me/work-logs/${logId}/attestation/request`,
    headers: {
      Authorization: `Bearer ${workerToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(
      JSON.stringify({
        attestorType: 'CLIENT',
        attestorName: 'Suresh Nair',
        attestorMobile: '+919876543299',
      })
    ),
  })
  assert.equal(res.status, 503)
  assert.equal(challengesStore.length, 0)
  assert.equal(workLogsStore[0].evidenceLevel, 'L1')
})

test('prevents worker self-attestation (403) and records audit failure', async () => {
  const logId = workLogsStore[0]._id.toString()
  // Even without +91 prefix, normalization catches worker's own mobile
  const res = await invokeApp({
    method: 'POST',
    url: `/api/workers/me/work-logs/${logId}/attestation/request`,
    headers: {
      Authorization: `Bearer ${workerToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(
      JSON.stringify({
        attestorType: 'CLIENT',
        attestorName: 'Self Attempt',
        attestorMobile: '9876543211',
      })
    ),
  })
  assert.equal(res.status, 403)
  assert.equal(challengesStore.length, 0)
  assert.equal(auditEvents.at(-1)?.action, 'WORKLOG_ATTESTATION_FAILED')
})

test('incorrect OTP enforces attempt limit, expired OTP is rejected, and valid OTP upgrades to L2 with replay blocked', async () => {
  const logId = workLogsStore[0]._id.toString()

  // 1. Request attestation OTP via configured WEBHOOK provider
  const reqRes = await invokeApp({
    method: 'POST',
    url: `/api/workers/me/work-logs/${logId}/attestation/request`,
    headers: {
      Authorization: `Bearer ${workerToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(
      JSON.stringify({
        attestorType: 'RWA',
        attestorName: 'Anita Sharma',
        attestorOrg: 'Greenview RWA',
        attestorMobile: '+919876543288',
      })
    ),
  })
  assert.equal(reqRes.status, 201)
  const reqPayload = await reqRes.json()
  const { challengeToken, maskedAttestorMobile } = reqPayload.data.attestationRequest
  assert.equal(maskedAttestorMobile, '+91******88')
  assert.equal(dispatchedOtps.length, 1)
  assert.equal(dispatchedOtps[0].purpose, 'WORKLOG_L2_ATTESTATION')
  assert.equal(workLogsStore[0].evidenceLevel, 'L1')
  assert.equal(workLogsStore[0].attestationStatus, 'PENDING_ATTESTATION')

  const actualOtp = dispatchedOtps[0].otp
  const wrongOtp = actualOtp === '000000' ? '111111' : '000000'

  // 2. Public lookup exposes safe metadata only
  const getRes = await invokeApp({
    method: 'GET',
    url: `/api/public/work-attestations/${challengeToken}`,
  })
  assert.equal(getRes.status, 200)
  const getPayload = await getRes.json()
  assert.equal(getPayload.data.challenge.challengeState, 'ACTIVE')
  assert.equal(getPayload.data.challenge.maskedAttestorMobile, '+91******88')

  // 3. Submit incorrect OTP 5 times -> 400 x 4, then 429 on 5th
  for (let i = 1; i <= 5; i++) {
    const badRes = await invokeApp({
      method: 'POST',
      url: `/api/public/work-attestations/${challengeToken}/verify`,
      headers: { 'Content-Type': 'application/json' },
      body: Buffer.from(JSON.stringify({ otp: wrongOtp, outcome: 'ATTESTED' })),
    })
    assert.equal(badRes.status, i < 5 ? 400 : 429)
  }
  assert.equal(workLogsStore[0].evidenceLevel, 'L1')

  // 4. Test expired OTP
  const reqRes2 = await invokeApp({
    method: 'POST',
    url: `/api/workers/me/work-logs/${logId}/attestation/request`,
    headers: {
      Authorization: `Bearer ${workerToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(
      JSON.stringify({
        attestorType: 'RWA',
        attestorName: 'Anita Sharma',
        attestorOrg: 'Greenview RWA',
        attestorMobile: '+919876543288',
      })
    ),
  })
  assert.equal(reqRes2.status, 201)
  const token2 = (await reqRes2.json()).data.attestationRequest.challengeToken
  const otp2 = dispatchedOtps[1].otp
  challengesStore[0].expiresAt = new Date(Date.now() - 1000)

  const expRes = await invokeApp({
    method: 'POST',
    url: `/api/public/work-attestations/${token2}/verify`,
    headers: { 'Content-Type': 'application/json' },
    body: Buffer.from(JSON.stringify({ otp: otp2, outcome: 'ATTESTED' })),
  })
  assert.equal(expRes.status, 400)
  assert.equal(workLogsStore[0].evidenceLevel, 'L1')

  // 5. Issue fresh challenge and verify successfully -> upgrades to L2
  const reqRes3 = await invokeApp({
    method: 'POST',
    url: `/api/workers/me/work-logs/${logId}/attestation/request`,
    headers: {
      Authorization: `Bearer ${workerToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(
      JSON.stringify({
        attestorType: 'RWA',
        attestorName: 'Anita Sharma',
        attestorOrg: 'Greenview RWA',
        attestorMobile: '+919876543288',
      })
    ),
  })
  assert.equal(reqRes3.status, 201)
  const token3 = (await reqRes3.json()).data.attestationRequest.challengeToken
  const otp3 = dispatchedOtps[2].otp

  const okRes = await invokeApp({
    method: 'POST',
    url: `/api/public/work-attestations/${token3}/verify`,
    headers: { 'Content-Type': 'application/json' },
    body: Buffer.from(
      JSON.stringify({
        otp: otp3,
        outcome: 'ATTESTED',
        remarks: 'Verified on site',
      })
    ),
  })
  assert.equal(okRes.status, 200)
  const okPayload = await okRes.json()
  assert.equal(okPayload.data.attestation.evidenceLevel, 'L2')
  assert.equal(okPayload.data.attestation.attestationStatus, 'ATTESTED')
  assert.equal(workLogsStore[0].evidenceLevel, 'L2')
  assert.equal(workLogsStore[0].provenance.sourceType, 'CLIENT_RWA_OTP')
  assert.ok(workLogsStore[0].attestation.attestedAt)
  assert.equal(auditEvents.at(-1)?.action, 'WORKLOG_ATTESTATION_VERIFIED')

  // 6. Replay attempt with same token/OTP is blocked (409)
  const replayRes = await invokeApp({
    method: 'POST',
    url: `/api/public/work-attestations/${token3}/verify`,
    headers: { 'Content-Type': 'application/json' },
    body: Buffer.from(JSON.stringify({ otp: otp3, outcome: 'ATTESTED' })),
  })
  assert.equal(replayRes.status, 409)
})

test('rate limiting blocks excessive attestation OTP requests with 429', async () => {
  const logId = workLogsStore[0]._id.toString()
  let got429 = false
  for (let i = 0; i < 12; i++) {
    const res = await invokeApp({
      method: 'POST',
      url: `/api/workers/me/work-logs/${logId}/attestation/request`,
      headers: {
        Authorization: `Bearer ${workerToken}`,
        'Content-Type': 'application/json',
      },
      body: Buffer.from(
        JSON.stringify({
          attestorType: 'CLIENT',
          attestorName: 'Rate Limit Check',
          attestorMobile: '+919876543288',
        })
      ),
    })
    if (res.status === 429) {
      got429 = true
      break
    }
  }
  assert.equal(got429, true)
})
