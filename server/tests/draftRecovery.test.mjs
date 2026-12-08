import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { Writable } from 'node:stream'
import mongoose from 'mongoose'

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-draft-recovery-tests'
process.env.CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || 'test-cloud'
process.env.CLOUDINARY_API_KEY = process.env.CLOUDINARY_API_KEY || 'test-key'
process.env.CLOUDINARY_API_SECRET = process.env.CLOUDINARY_API_SECRET || 'test-secret'

const { default: app } = await import('../src/app.js')
const { default: Worker } = await import('../src/models/Worker.js')
const { default: WorkerDocument } = await import('../src/models/WorkerDocument.js')
const {
  generateRegistrationToken,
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
const workerMobile = '+919876543255'
let workerState

const makeQuery = (result) => ({
  select() { return this },
  sort() { return this },
  lean() { return Promise.resolve(result) },
  then(resolve, reject) {
    return Promise.resolve(result).then(resolve, reject)
  },
})

test.before(() => {
  Worker.findOne = (filter) => {
    if (filter.mobileNumber === workerMobile && !filter._id) {
      return makeQuery({ _id: workerId })
    }
    return makeQuery(null)
  }

  Worker.findById = (id) =>
    makeQuery(String(id) === String(workerId) ? workerState : null)

  Worker.findOneAndUpdate = (filter, update) => {
    let ok = String(filter._id) === String(workerId)
    if (ok && filter.mobileNumber) ok = workerState.mobileNumber === filter.mobileNumber
    if (ok && filter.applicationStatus?.$in) {
      ok = filter.applicationStatus.$in.includes(workerState.applicationStatus)
    }
    if (!ok) return makeQuery(null)
    if (update.$set) Object.assign(workerState, update.$set)
    return makeQuery({ ...workerState })
  }

  WorkerDocument.find = () => makeQuery([])
})

test.beforeEach(() => {
  workerState = {
    _id: workerId,
    applicationId: 'WC-2026-REC01',
    fullName: 'Mahesh Reddy',
    yearOfBirth: 1989,
    mobileNumber: workerMobile,
    email: null,
    preferredLanguage: 'en',
    workAffiliation: 'INDEPENDENT',
    primaryTrade: 'carpenter',
    skills: ['Door Fitting'],
    yearsOfExperience: 7,
    workingLocality: 'Secunderabad',
    consent: {
      identityDocumentReview: true,
      selectiveDisclosurePass: true,
      statusAlerts: false,
      language: 'en',
      consentVersion: 'WORKCRED_CONSENT_V1',
      recordedAt: new Date('2026-12-01T09:00:00Z'),
    },
    applicationStatus: 'DRAFT',
    applicationStatusHistory: [],
    verificationTier: 'TIER_0',
    passStatus: 'NOT_ISSUED',
  }
})

const workerToken = () =>
  generateWorkerAccessToken({ _id: workerId.toString(), mobileNumber: workerMobile })

test('1. Duplicate registration for existing mobile number is rejected (409)', async () => {
  const regToken = generateRegistrationToken(workerMobile)
  const payload = Buffer.from(
    JSON.stringify({
      fullName: 'Mahesh Reddy',
      yearOfBirth: 1989,
      preferredLanguage: 'en',
      workAffiliation: 'INDEPENDENT',
      primaryTrade: 'carpenter',
      skills: ['Door Fitting'],
      yearsOfExperience: 7,
      workingLocality: 'Secunderabad',
      consent: {
        identityDocumentReview: true,
        selectiveDisclosurePass: true,
        statusAlerts: false,
        language: 'en',
      },
    })
  )

  const res = await invokeApp({
    method: 'POST',
    url: '/api/workers/register',
    headers: {
      Authorization: `Bearer ${regToken}`,
      'Content-Type': 'application/json',
      'Content-Length': String(payload.length),
    },
    body: payload,
  })
  assert.equal(res.status, 409)
})

test('2. Authenticated draft recovery returns existing applicationId and safe profile', async () => {
  const res = await invokeApp({
    url: '/api/workers/me',
    headers: { Authorization: `Bearer ${workerToken()}` },
  })
  assert.equal(res.status, 200)
  const { data } = await res.json()
  assert.equal(data.applicationId, 'WC-2026-REC01')
  assert.equal(data.applicationStatus, 'DRAFT')
  assert.equal(data.permanentAddress, undefined)
})

test('3. Permitted updates work for DRAFT and ACTION_NEEDED while preserving applicationId and consent', async () => {
  for (const status of ['DRAFT', 'ACTION_NEEDED']) {
    workerState.applicationStatus = status
    const body = Buffer.from(JSON.stringify({ workingLocality: `Updated ${status}` }))
    const res = await invokeApp({
      method: 'PATCH',
      url: '/api/workers/me',
      headers: {
        Authorization: `Bearer ${workerToken()}`,
        'Content-Type': 'application/json',
        'Content-Length': String(body.length),
      },
      body,
    })
    assert.equal(res.status, 200)
    const { data } = await res.json()
    assert.equal(data.applicationId, 'WC-2026-REC01')
    assert.equal(data.workingLocality, `Updated ${status}`)
    assert.equal(workerState.consent.consentVersion, 'WORKCRED_CONSENT_V1')
  }
})

test('4. Mass assignment / forbidden fields (verificationTier, passStatus, consent, applicationId) are rejected (400)', async () => {
  for (const field of [
    { verificationTier: 'TIER_3' },
    { passStatus: 'ACTIVE' },
    { applicationId: 'WC-HACK-01' },
    { consent: { identityDocumentReview: false } },
  ]) {
    const body = Buffer.from(JSON.stringify(field))
    const res = await invokeApp({
      method: 'PATCH',
      url: '/api/workers/me',
      headers: {
        Authorization: `Bearer ${workerToken()}`,
        'Content-Type': 'application/json',
        'Content-Length': String(body.length),
      },
      body,
    })
    assert.equal(res.status, 400)
  }
})

test('5. Worker edits to APPROVED, REJECTED, and SUBMITTED applications are blocked (409)', async () => {
  for (const status of ['APPROVED', 'REJECTED', 'SUBMITTED']) {
    workerState.applicationStatus = status
    const body = Buffer.from(JSON.stringify({ workingLocality: 'Should Fail' }))
    const res = await invokeApp({
      method: 'PATCH',
      url: '/api/workers/me',
      headers: {
        Authorization: `Bearer ${workerToken()}`,
        'Content-Type': 'application/json',
        'Content-Length': String(body.length),
      },
      body,
    })
    assert.equal(res.status, 409)
  }
})
