import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { Writable } from 'node:stream'
import mongoose from 'mongoose'

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-dashboard-tests'
process.env.CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || 'test-cloud'
process.env.CLOUDINARY_API_KEY = process.env.CLOUDINARY_API_KEY || 'test-key'
process.env.CLOUDINARY_API_SECRET = process.env.CLOUDINARY_API_SECRET || 'test-secret'

const { default: app } = await import('../src/app.js')
const { default: Worker } = await import('../src/models/Worker.js')
const { default: WorkerDocument } = await import('../src/models/WorkerDocument.js')
const { generateWorkerAccessToken } = await import('../src/services/token.service.js')

const invokeApp = ({ method = 'GET', url, headers = {} }) =>
  new Promise((resolve, reject) => {
    const req = new http.IncomingMessage(null)
    req.method = method
    req.url = url
    req.originalUrl = url
    req.headers = Object.fromEntries(
      Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])
    )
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

const workerId = new mongoose.Types.ObjectId()
const workerMobile = '+919876543211'
let currentWorker = null
let currentDocs = []

const makeQuery = (result) => ({
  select() { return this },
  sort() { return this },
  lean() { return Promise.resolve(result) },
  then(resolve, reject) {
    return Promise.resolve(result).then(resolve, reject)
  },
})

test.before(() => {
  Worker.findById = (id) => {
    const found = String(id) === String(workerId) ? currentWorker : null
    return makeQuery(found)
  }

  WorkerDocument.find = (filter) => {
    const docs = currentDocs
      .filter((d) => String(d.workerId) === String(filter.workerId))
      .slice()
      .sort((a, b) => b.uploadedAt - a.uploadedAt)
    return makeQuery(docs)
  }
})

const token = () =>
  generateWorkerAccessToken({ _id: workerId.toString(), mobileNumber: workerMobile })

test('1. Unauthenticated request is rejected (401)', async () => {
  const res = await invokeApp({ url: '/api/workers/me' })
  assert.equal(res.status, 401)
})

test('2. DRAFT application with no uploaded documents', async () => {
  currentWorker = {
    _id: workerId,
    applicationId: 'WC-2026-DRAFT01',
    fullName: 'Suresh Babu',
    yearOfBirth: 1990,
    mobileNumber: workerMobile,
    workAffiliation: 'INDEPENDENT',
    primaryTrade: 'plumber',
    skills: ['Pipe Fitting'],
    yearsOfExperience: 4,
    workingLocality: 'Kukatpally, Hyderabad',
    applicationStatus: 'DRAFT',
    applicationSubmittedAt: null,
    applicationStatusHistory: [
      {
        _id: new mongoose.Types.ObjectId(),
        previousStatus: null,
        newStatus: 'DRAFT',
        changedByType: 'SYSTEM',
        reason: 'Worker application created',
        changedAt: new Date('2026-12-01T10:00:00Z'),
      },
    ],
    verificationTier: 'TIER_0',
    passStatus: 'NOT_ISSUED',
    passId: null,
  }
  currentDocs = []

  const res = await invokeApp({
    url: '/api/workers/me',
    headers: { Authorization: `Bearer ${token()}` },
  })
  assert.equal(res.status, 200)
  const { data } = await res.json()
  assert.equal(data.applicationStatus, 'DRAFT')
  assert.equal(data.passStatus, 'NOT_ISSUED')
  assert.equal(data.documentSummary.total, 0)
  assert.equal(data.profileCompletion.completedSteps, 7)
  assert.equal(data.profileCompletion.totalSteps, 8)
  assert.deepEqual(data.profileCompletion.missingItems, ['Identity document upload'])
  assert.equal(data.permanentAddress, undefined)
})

test('3. SUBMITTED application with pending document review', async () => {
  currentWorker.applicationStatus = 'SUBMITTED'
  currentWorker.applicationSubmittedAt = new Date('2026-12-02T10:00:00Z')
  currentDocs = [
    {
      _id: new mongoose.Types.ObjectId(),
      workerId,
      documentType: 'IDENTITY_PROOF',
      originalFileName: 'aadhaar_front.pdf',
      mimeType: 'application/pdf',
      fileSize: 204800,
      reviewStatus: 'PENDING',
      reviewNote: null,
      reviewedAt: null,
      uploadedAt: new Date('2026-12-02T09:50:00Z'),
      cloudinaryPublicId: 'secret_should_not_appear',
    },
  ]

  const res = await invokeApp({
    url: '/api/workers/me',
    headers: { Authorization: `Bearer ${token()}` },
  })
  assert.equal(res.status, 200)
  const { data } = await res.json()
  assert.equal(data.applicationStatus, 'SUBMITTED')
  assert.equal(data.documentSummary.total, 1)
  assert.equal(data.documentSummary.pending, 1)
  assert.equal(data.documents[0].cloudinaryPublicId, undefined)
  assert.equal(data.profileCompletion.percentage, 100)
})

test('4. ACTION_NEEDED application with REUPLOAD_REQUIRED document', async () => {
  currentWorker.applicationStatus = 'ACTION_NEEDED'
  currentWorker.applicationStatusHistory.push({
    _id: new mongoose.Types.ObjectId(),
    previousStatus: 'IN_REVIEW',
    newStatus: 'ACTION_NEEDED',
    changedByType: 'ADMIN',
    reason: 'Please upload a clearer photo of your identity document.',
    changedAt: new Date('2026-12-03T11:00:00Z'),
  })
  currentDocs[0].reviewStatus = 'REUPLOAD_REQUIRED'
  currentDocs[0].reviewNote = 'Image is cropped at the bottom edge.'
  currentDocs[0].reviewedAt = new Date('2026-12-03T10:55:00Z')

  const res = await invokeApp({
    url: '/api/workers/me',
    headers: { Authorization: `Bearer ${token()}` },
  })
  assert.equal(res.status, 200)
  const { data } = await res.json()
  assert.equal(data.correctionRequests.hasOutstanding, true)
  assert.equal(
    data.correctionRequests.applicationReason,
    'Please upload a clearer photo of your identity document.'
  )
  assert.equal(data.correctionRequests.documentCorrections.length, 1)
  assert.equal(
    data.correctionRequests.documentCorrections[0].reason,
    'Image is cropped at the bottom edge.'
  )
})

test('5. APPROVED application does not invent Pass or verification tier', async () => {
  currentWorker.applicationStatus = 'APPROVED'
  currentWorker.verificationTier = 'TIER_0'
  currentWorker.passStatus = 'NOT_ISSUED'
  currentDocs[0].reviewStatus = 'APPROVED'
  currentDocs[0].reviewNote = 'Verified clear identity proof.'

  const res = await invokeApp({
    url: '/api/workers/me',
    headers: { Authorization: `Bearer ${token()}` },
  })
  assert.equal(res.status, 200)
  const { data } = await res.json()
  assert.equal(data.applicationStatus, 'APPROVED')
  assert.equal(data.passStatus, 'NOT_ISSUED')
  assert.equal(data.verificationTier, 'TIER_0')
  assert.equal(data.correctionRequests.hasOutstanding, false)
})

test('6. Timeline pagination works for growing history', async () => {
  currentWorker.applicationStatusHistory = [1, 2, 3, 4, 5].map((n) => ({
    _id: new mongoose.Types.ObjectId(),
    previousStatus: null,
    newStatus: 'IN_REVIEW',
    changedByType: 'ADMIN',
    reason: `Event ${n}`,
    changedAt: new Date(`2026-12-0${n}T10:00:00Z`),
  }))

  const page1Res = await invokeApp({
    url: '/api/workers/me?historyPage=1&historyLimit=2',
    headers: { Authorization: `Bearer ${token()}` },
  })
  assert.equal(page1Res.status, 200)
  const page1 = (await page1Res.json()).data.timeline
  assert.equal(page1.items.length, 2)
  assert.equal(page1.items[0].eventType, 'REVIEW_STARTED')
  assert.equal(page1.pagination.totalRecords, 5)
  assert.equal(page1.pagination.totalPages, 3)
  assert.equal(page1.pagination.hasNextPage, true)

  const page3Res = await invokeApp({
    url: '/api/workers/me?historyPage=3&historyLimit=2',
    headers: { Authorization: `Bearer ${token()}` },
  })
  const page3 = (await page3Res.json()).data.timeline
  assert.equal(page3.items.length, 1)
  assert.equal(page3.items[0].eventType, 'REVIEW_STARTED')
  assert.equal(page3.pagination.hasNextPage, false)
  assert.equal(page3.pagination.hasPreviousPage, true)
})
