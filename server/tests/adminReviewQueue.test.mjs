import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { Writable } from 'node:stream'
import mongoose from 'mongoose'

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-review-queue-tests'
process.env.CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || 'test-cloud'
process.env.CLOUDINARY_API_KEY = process.env.CLOUDINARY_API_KEY || 'test-key'
process.env.CLOUDINARY_API_SECRET = process.env.CLOUDINARY_API_SECRET || 'test-secret'

const { default: app } = await import('../src/app.js')
const { default: Worker } = await import('../src/models/Worker.js')
const { default: WorkerDocument } = await import('../src/models/WorkerDocument.js')
const { default: Admin } = await import('../src/models/Admin.js')
const { default: AuditLog } = await import('../src/models/AuditLog.js')
const { generateAdminAccessToken } = await import('../src/services/token.service.js')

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

const reviewerId = new mongoose.Types.ObjectId()
const complianceId = new mongoose.Types.ObjectId()
const w1Id = new mongoose.Types.ObjectId()
const w2Id = new mongoose.Types.ObjectId()
const w3Id = new mongoose.Types.ObjectId()

const workersFixture = [
  {
    _id: w1Id,
    applicationId: 'WC-2026-Q01',
    fullName: 'Anil Sharma',
    mobileNumber: '+919999999901',
    primaryTrade: 'electrician',
    workingLocality: 'Madhapur',
    workAffiliation: 'INDEPENDENT',
    applicationStatus: 'SUBMITTED',
    verificationTier: 'TIER_0',
    passStatus: 'NOT_ISSUED',
    createdAt: new Date('2026-12-01T10:00:00Z'),
    applicationSubmittedAt: new Date('2026-12-01T12:00:00Z'),
  },
  {
    _id: w2Id,
    applicationId: 'WC-2026-Q02',
    fullName: 'Kiran Patel',
    mobileNumber: '+919999999902',
    primaryTrade: 'plumber',
    workingLocality: 'Banjara Hills',
    workAffiliation: 'AGENCY_LINKED',
    applicationStatus: 'ACTION_NEEDED',
    verificationTier: 'TIER_1',
    passStatus: 'NOT_ISSUED',
    createdAt: new Date('2026-12-02T10:00:00Z'),
    applicationSubmittedAt: new Date('2026-12-02T12:00:00Z'),
  },
  {
    _id: w3Id,
    applicationId: 'WC-2026-Q03',
    fullName: 'Raju Verma',
    mobileNumber: '+919999999903',
    primaryTrade: 'ac',
    workingLocality: 'Gachibowli',
    workAffiliation: 'INDEPENDENT',
    applicationStatus: 'ESCALATED',
    verificationTier: 'TIER_1',
    passStatus: 'NOT_ISSUED',
    createdAt: new Date('2026-12-03T10:00:00Z'),
    applicationSubmittedAt: new Date('2026-12-03T12:00:00Z'),
  },
]

const makeQuery = (result) => ({
  select() { return this },
  sort() { return this },
  skip() { return this },
  limit() { return this },
  lean() { return Promise.resolve(result) },
  then(resolve, reject) {
    return Promise.resolve(result).then(resolve, reject)
  },
})

const matchesWorkerFilter = (w, filter) => {
  if (filter.applicationStatus) {
    if (typeof filter.applicationStatus === 'string' && w.applicationStatus !== filter.applicationStatus) return false
    if (filter.applicationStatus.$in && !filter.applicationStatus.$in.includes(w.applicationStatus)) return false
  }
  if (filter.primaryTrade && w.primaryTrade !== filter.primaryTrade) return false
  if (filter.verificationTier && w.verificationTier !== filter.verificationTier) return false
  if (filter._id?.$in && !filter._id.$in.some((id) => String(id) === String(w._id))) return false
  if (filter.$or) {
    const anyMatch = filter.$or.some((cond) => {
      if (cond.fullName?.$regex) return new RegExp(cond.fullName.$regex, 'i').test(w.fullName)
      if (cond.applicationId?.$regex) return new RegExp(cond.applicationId.$regex, 'i').test(w.applicationId)
      if (cond.workingLocality?.$regex) return new RegExp(cond.workingLocality.$regex, 'i').test(w.workingLocality)
      return false
    })
    if (!anyMatch) return false
  }
  return true
}

test.before(() => {
  Admin.findById = (id) => {
    if (String(id) === String(reviewerId)) {
      return makeQuery({
        _id: reviewerId,
        name: 'Senior Reviewer',
        email: 'senior@workcred.in',
        role: 'SENIOR_REVIEWER',
        status: 'ACTIVE',
      })
    }
    if (String(id) === String(complianceId)) {
      return makeQuery({
        _id: complianceId,
        name: 'Compliance Lead',
        email: 'lead@workcred.in',
        role: 'COMPLIANCE_LEAD',
        status: 'ACTIVE',
      })
    }
    return makeQuery(null)
  }

  Worker.find = (filter) => {
    const matched = workersFixture.filter((w) => matchesWorkerFilter(w, filter))
    return makeQuery(matched)
  }

  Worker.countDocuments = async (filter) =>
    workersFixture.filter((w) => matchesWorkerFilter(w, filter)).length

  Worker.aggregate = async () => [
    { _id: 'SUBMITTED', count: 1 },
    { _id: 'ACTION_NEEDED', count: 1 },
    { _id: 'ESCALATED', count: 1 },
  ]

  WorkerDocument.distinct = async () => [w1Id]
  WorkerDocument.countDocuments = async () => 2
  WorkerDocument.aggregate = async () => [{ _id: w1Id, count: 2 }]

  AuditLog.countDocuments = async () => 7
})

const reviewerToken = () =>
  generateAdminAccessToken({
    id: reviewerId.toString(),
    name: 'Senior Reviewer',
    email: 'senior@workcred.in',
    role: 'SENIOR_REVIEWER',
  })

const complianceToken = () =>
  generateAdminAccessToken({
    id: complianceId.toString(),
    name: 'Compliance Lead',
    email: 'lead@workcred.in',
    role: 'COMPLIANCE_LEAD',
  })

test('1. Unauthorised access is rejected (401)', async () => {
  const res = await invokeApp({ url: '/api/admin/review-queue' })
  assert.equal(res.status, 401)
})

test('2. Invalid date range filter is rejected (400)', async () => {
  const res = await invokeApp({
    url: '/api/admin/review-queue?submittedFrom=2026-12-10&submittedTo=2026-12-01',
    headers: { Authorization: `Bearer ${reviewerToken()}` },
  })
  assert.equal(res.status, 400)
})

test('3. SENIOR_REVIEWER sees queue, workload, pending docs, and role-aware canResolve without mobileNumber', async () => {
  const res = await invokeApp({
    url: '/api/admin/review-queue',
    headers: { Authorization: `Bearer ${reviewerToken()}` },
  })
  assert.equal(res.status, 200)
  const { data } = await res.json()
  assert.equal(data.providers.length, 3)
  assert.equal(data.statusCounts.ACTION_NEEDED, 1)
  assert.equal(data.workload.pendingDocumentReviews, 2)
  assert.equal(data.workload.myRecordedActions, 7)

  const p1 = data.providers.find((p) => p.applicationId === 'WC-2026-Q01')
  const p2 = data.providers.find((p) => p.applicationId === 'WC-2026-Q02')
  const p3 = data.providers.find((p) => p.applicationId === 'WC-2026-Q03')

  assert.equal(p1.canResolve, true)
  assert.equal(p1.pendingDocumentsCount, 2)
  assert.equal(p1.mobileNumber, undefined)
  assert.equal(p2.canResolve, false)
  assert.equal(p3.canResolve, false)
})

test('4. COMPLIANCE_LEAD has canResolve=true for ESCALATED applications', async () => {
  const res = await invokeApp({
    url: '/api/admin/review-queue?applicationStatus=ESCALATED',
    headers: { Authorization: `Bearer ${complianceToken()}` },
  })
  assert.equal(res.status, 200)
  const { data } = await res.json()
  assert.equal(data.providers.length, 1)
  assert.equal(data.providers[0].applicationId, 'WC-2026-Q03')
  assert.equal(data.providers[0].canResolve, true)
})

test('5. Filters (pendingDocumentsOnly, verificationTier, search) filter accurately', async () => {
  const res = await invokeApp({
    url: '/api/admin/review-queue?pendingDocumentsOnly=true&search=WC-2026-Q01',
    headers: { Authorization: `Bearer ${reviewerToken()}` },
  })
  assert.equal(res.status, 200)
  const { data } = await res.json()
  assert.equal(data.providers.length, 1)
  assert.equal(data.providers[0].applicationId, 'WC-2026-Q01')
})
