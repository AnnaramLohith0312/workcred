import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { Writable } from 'node:stream'

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-public-pass-tests'
process.env.CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || 'test-cloud'
process.env.CLOUDINARY_API_KEY = process.env.CLOUDINARY_API_KEY || 'test-key'
process.env.CLOUDINARY_API_SECRET = process.env.CLOUDINARY_API_SECRET || 'test-secret'

const { default: app } = await import('../src/app.js')
const { default: Worker } = await import('../src/models/Worker.js')
const { default: Pass } = await import('../src/models/Pass.js')

const invokeApp = ({ method = 'GET', url }) =>
  new Promise((resolve, reject) => {
    const req = new http.IncomingMessage(null)
    req.method = method
    req.url = url
    req.originalUrl = url
    req.headers = {}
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

    req._read = () => {
      req.complete = true
      req.push(null)
    }

    app.handle(req, res, (err) => {
      if (err) reject(err)
      else res.status(404).json({ success: false, message: 'Not found' })
    })
  })

let mockWorker = null
let mockPass = null

const makeQuery = (result) => ({
  select() { return this },
  lean() { return Promise.resolve(result) },
  then(resolve, reject) {
    return Promise.resolve(result).then(resolve, reject)
  },
})

test.before(() => {
  Worker.findOne = (filter) =>
    makeQuery(mockWorker && mockWorker.passId === filter.passId ? mockWorker : null)

  Pass.findOne = (filter) =>
    makeQuery(mockPass && mockPass.passId === filter.passId ? mockPass : null)
})

test.beforeEach(() => {
  mockWorker = {
    fullName: 'Karthik Rao',
    primaryTrade: 'electrician',
    skills: ['Wiring', 'Panel Maintenance'],
    yearsOfExperience: 6,
    verificationTier: 'TIER_2',
    passStatus: 'ACTIVE',
    passId: 'WCP-2026-112233445566',
    applicationStatus: 'APPROVED',
    consent: { selectiveDisclosurePass: true },
  }
  mockPass = {
    passId: 'WCP-2026-112233445566',
    status: 'ACTIVE',
    issuedAt: new Date('2026-12-01T00:00:00Z'),
    expiresAt: new Date(Date.now() + 86400000 * 100),
    verificationTierAtIssuance: 'TIER_2',
  }
})

test('1. ACTIVE Pass returns permitted profile and no database IDs or private info', async () => {
  const res = await invokeApp({ url: '/api/public/passes/WCP-2026-112233445566' })
  assert.equal(res.status, 200)
  const { data } = await res.json()
  assert.equal(data.status, 'ACTIVE')
  assert.equal(data.profile.fullName, 'Karthik Rao')
  assert.equal(data.profile.verificationTier, 'TIER_2')
  assert.equal(data._id, undefined)
  assert.equal(data.profile._id, undefined)
  assert.ok(data.issuedAt)
  assert.ok(data.expiresAt)
})

test('2. Expired Pass (by timestamp or status) returns EXPIRED', async () => {
  mockPass.expiresAt = new Date(Date.now() - 86400000)
  const r1 = await invokeApp({ url: '/api/public/passes/WCP-2026-112233445566' })
  assert.equal(r1.status, 200)
  assert.equal((await r1.json()).data.status, 'EXPIRED')

  mockPass.status = 'EXPIRED'
  const r2 = await invokeApp({ url: '/api/public/passes/WCP-2026-112233445566' })
  assert.equal((await r2.json()).data.status, 'EXPIRED')
})

test('3. SUSPENDED and REVOKED Passes withhold profile details', async () => {
  for (const st of ['SUSPENDED', 'REVOKED']) {
    mockPass.status = st
    mockWorker.passStatus = st
    const res = await invokeApp({ url: '/api/public/passes/WCP-2026-112233445566' })
    assert.equal(res.status, 200)
    const { data } = await res.json()
    assert.equal(data.status, st)
    assert.equal(data.profile, undefined)
  }
})

test('4. Nonexistent Pass and selectiveDisclosurePass=false return identical 404 (no enumeration)', async () => {
  const rUnknown = await invokeApp({ url: '/api/public/passes/WCP-2026-DOESNOTEXIST' })
  assert.equal(rUnknown.status, 404)
  const msgUnknown = (await rUnknown.json()).message

  mockWorker.consent.selectiveDisclosurePass = false
  const rNoConsent = await invokeApp({ url: '/api/public/passes/WCP-2026-112233445566' })
  assert.equal(rNoConsent.status, 404)
  assert.equal((await rNoConsent.json()).message, msgUnknown)
})

test('5. Invalid Pass ID format returns 400', async () => {
  const res = await invokeApp({ url: '/api/public/passes/123' })
  assert.equal(res.status, 400)
})
