import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { Writable } from 'node:stream'
import mongoose from 'mongoose'

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-worklog-tests'
process.env.CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || 'test-cloud'
process.env.CLOUDINARY_API_KEY = process.env.CLOUDINARY_API_KEY || 'test-key'
process.env.CLOUDINARY_API_SECRET = process.env.CLOUDINARY_API_SECRET || 'test-secret'

const { default: app } = await import('../src/app.js')
const { default: Worker } = await import('../src/models/Worker.js')
const { default: WorkerDocument } = await import('../src/models/WorkerDocument.js')
const { default: TradeTaxonomy } = await import('../src/models/TradeTaxonomy.js')
const { default: WorkLog } = await import('../src/models/WorkLog.js')
const { default: Admin } = await import('../src/models/Admin.js')
const { default: AuditLog } = await import('../src/models/AuditLog.js')
const { DEFAULT_TRADE_TAXONOMY } = await import('../src/config/defaultTaxonomy.js')
const {
  generateWorkerAccessToken,
  generateAdminAccessToken,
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

    req._read = () => {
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
const otherWorkerId = new mongoose.Types.ObjectId()
const adminId = new mongoose.Types.ObjectId()
const ownedDocId = new mongoose.Types.ObjectId()
const otherDocId = new mongoose.Types.ObjectId()

const workerRecord = {
  _id: workerId,
  mobileNumber: '+919876543266',
  applicationId: 'WC-2026-88001',
}

const otherWorkerRecord = {
  _id: otherWorkerId,
  mobileNumber: '+919876543277',
  applicationId: 'WC-2026-88002',
}

const adminRecord = {
  _id: adminId,
  name: 'Senior Reviewer',
  email: 'reviewer@workcred.in',
  role: 'SENIOR_REVIEWER',
  status: 'ACTIVE',
}

let workLogsStore = []
let auditEvents = []

const workerToken = generateWorkerAccessToken(workerRecord)
const otherWorkerToken = generateWorkerAccessToken(otherWorkerRecord)
const adminToken = generateAdminAccessToken(adminRecord)

test.before(() => {
  Worker.findById = (id) => {
    if (String(id) === String(workerId)) return makeQuery(workerRecord)
    if (String(id) === String(otherWorkerId)) return makeQuery(otherWorkerRecord)
    return makeQuery(null)
  }

  Admin.findById = (id) =>
    makeQuery(String(id) === String(adminId) ? adminRecord : null)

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

  WorkerDocument.find = (filter) => {
    const ids = (filter?._id?.$in || []).map(String)
    const owner = String(filter?.workerId || '')
    const docs = []
    if (owner === String(workerId) && ids.includes(String(ownedDocId))) {
      docs.push({
        _id: ownedDocId,
        workerId,
        documentType: 'TRADE_CERTIFICATE',
        originalFileName: 'wiring-cert.pdf',
      })
    }
    return makeQuery(docs)
  }

  WorkLog.create = async (doc) => {
    const created = {
      _id: new mongoose.Types.ObjectId(),
      adminReviewStatus: 'PENDING_REVIEW',
      adminReviewNote: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      ...doc,
    }
    workLogsStore.push(created)
    return {
      ...created,
      toObject: () => ({ ...created }),
    }
  }

  WorkLog.findOne = (filter) => {
    const match = workLogsStore.find((item) => {
      if (filter._id && String(item._id) !== String(filter._id)) return false
      if (filter.workerId && String(item.workerId) !== String(filter.workerId)) return false
      return true
    })
    return makeQuery(match || null)
  }

  WorkLog.findById = (id) => {
    const match = workLogsStore.find((item) => String(item._id) === String(id))
    return makeQuery(match || null)
  }

  WorkLog.findOneAndUpdate = (filter, update) => {
    const idx = workLogsStore.findIndex((item) => {
      if (filter._id && String(item._id) !== String(filter._id)) return false
      if (filter.workerId && String(item.workerId) !== String(filter.workerId)) return false
      if (filter.evidenceLevel && item.evidenceLevel !== filter.evidenceLevel) return false
      return true
    })
    if (idx === -1) return makeQuery(null)

    const current = { ...workLogsStore[idx] }
    if (update.$set) {
      Object.assign(current, update.$set)
    }
    if (update.$push?.updateHistory) {
      current.updateHistory = [...(current.updateHistory || []), update.$push.updateHistory]
    }
    current.updatedAt = new Date()
    workLogsStore[idx] = current
    return makeQuery(current)
  }

  WorkLog.find = (filter) => {
    const matches = workLogsStore.filter((item) =>
      filter?.workerId ? String(item.workerId) === String(filter.workerId) : true
    )
    return makeQuery(matches)
  }

  WorkLog.countDocuments = async (filter) =>
    workLogsStore.filter((item) =>
      filter?.workerId ? String(item.workerId) === String(filter.workerId) : true
    ).length

  WorkLog.aggregate = async (pipeline) => {
    const matchStage = pipeline.find((s) => s.$match)?.$match || {}
    const filtered = workLogsStore.filter((item) =>
      matchStage.workerId ? String(item.workerId) === String(matchStage.workerId) : true
    )
    const grouped = {}
    for (const item of filtered) {
      grouped[item.evidenceLevel] = (grouped[item.evidenceLevel] || 0) + 1
    }
    return Object.entries(grouped).map(([_id, count]) => ({ _id, count }))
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
  workLogsStore = []
  auditEvents = []
})

test('unauthenticated requests to worker work-logs and admin review return 401', async () => {
  const res1 = await invokeApp({ method: 'GET', url: '/api/workers/me/work-logs' })
  assert.equal(res1.status, 401)

  const fakeId = new mongoose.Types.ObjectId().toString()
  const res2 = await invokeApp({
    method: 'PATCH',
    url: `/api/admin/work-logs/${fakeId}/review`,
    headers: { 'Content-Type': 'application/json' },
    body: Buffer.from(JSON.stringify({ reviewStatus: 'REVIEWED', note: 'Checked' })),
  })
  assert.equal(res2.status, 401)
})

test('creating work log enforces L1 SELF_RECORDED, validates taxonomy, and blocks L2/L3 self-assignment and unowned docs', async () => {
  // Reject worker attempting to self-assign evidenceLevel L2
  const resSelfAssign = await invokeApp({
    method: 'POST',
    url: '/api/workers/me/work-logs',
    headers: {
      Authorization: `Bearer ${workerToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(
      JSON.stringify({
        workTitle: 'Panel installation',
        workDescription: 'Installed 3-phase MCB panel',
        trade: 'Electrician',
        skills: ['House wiring'],
        completionDate: '2026-10-01',
        locality: 'Indiranagar, Bengaluru',
        evidenceLevel: 'L2',
      })
    ),
  })
  assert.equal(resSelfAssign.status, 400)

  // Reject arbitrary free-text skill not in TradeTaxonomy
  const resBadSkill = await invokeApp({
    method: 'POST',
    url: '/api/workers/me/work-logs',
    headers: {
      Authorization: `Bearer ${workerToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(
      JSON.stringify({
        workTitle: 'Panel installation',
        workDescription: 'Installed 3-phase MCB panel',
        trade: 'Electrician',
        skills: ['Unregistered Magic Skill'],
        completionDate: '2026-10-01',
        locality: 'Indiranagar, Bengaluru',
      })
    ),
  })
  assert.equal(resBadSkill.status, 400)

  // Reject unowned evidenceDocumentIds
  const resUnownedDoc = await invokeApp({
    method: 'POST',
    url: '/api/workers/me/work-logs',
    headers: {
      Authorization: `Bearer ${workerToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(
      JSON.stringify({
        workTitle: 'Panel installation',
        workDescription: 'Installed 3-phase MCB panel',
        trade: 'Electrician',
        skills: ['House wiring'],
        completionDate: '2026-10-01',
        locality: 'Indiranagar, Bengaluru',
        evidenceDocumentIds: [otherDocId.toString()],
      })
    ),
  })
  assert.equal(resUnownedDoc.status, 403)

  // Valid creation with owned evidence document
  const resCreate = await invokeApp({
    method: 'POST',
    url: '/api/workers/me/work-logs',
    headers: {
      Authorization: `Bearer ${workerToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(
      JSON.stringify({
        workTitle: 'Main DB rewiring',
        workDescription: 'Replaced main distribution board and tested earthing',
        trade: 'Electrician',
        skills: ['House wiring', 'Earthing'],
        completionDate: '2026-10-15',
        locality: 'Koramangala, Bengaluru',
        evidenceDocumentIds: [ownedDocId.toString()],
      })
    ),
  })
  assert.equal(resCreate.status, 201)
  const payload = await resCreate.json()
  assert.equal(payload.data.workLog.evidenceLevel, 'L1')
  assert.equal(payload.data.workLog.attestationStatus, 'SELF_RECORDED')
  assert.deepEqual(payload.data.workLog.skillIds, ['ELEC_HOUSE_WIRING', 'ELEC_EARTHING'])
  assert.equal(payload.data.workLog.evidenceAttachments.length, 1)
  assert.equal(payload.data.workLog.updateHistory.length, 1)
  assert.equal(payload.data.workLog.updateHistory[0].action, 'CREATED')
})

test('editing L1 work log appends updateHistory, blocks L2/L3 edits (409), and isolates cross-worker edits (404)', async () => {
  const l1Id = new mongoose.Types.ObjectId()
  const l2Id = new mongoose.Types.ObjectId()
  workLogsStore.push(
    {
      _id: l1Id,
      workerId,
      applicationId: workerRecord.applicationId,
      workTitle: 'Initial wiring',
      workDescription: 'Basic wiring',
      trade: 'Electrician',
      skills: ['House wiring'],
      skillIds: ['ELEC_HOUSE_WIRING'],
      completionDate: new Date('2026-09-10'),
      locality: 'HSR Layout, Bengaluru',
      evidenceAttachments: [],
      evidenceLevel: 'L1',
      attestationStatus: 'SELF_RECORDED',
      adminReviewStatus: 'PENDING_REVIEW',
      updateHistory: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      _id: l2Id,
      workerId,
      applicationId: workerRecord.applicationId,
      workTitle: 'RWA attested work',
      workDescription: 'Community hall panel upgrade',
      trade: 'Electrician',
      skills: ['House wiring'],
      skillIds: ['ELEC_HOUSE_WIRING'],
      completionDate: new Date('2026-09-12'),
      locality: 'HSR Layout, Bengaluru',
      evidenceAttachments: [],
      evidenceLevel: 'L2',
      attestationStatus: 'RWA_OTP_ATTESTED',
      adminReviewStatus: 'PENDING_REVIEW',
      updateHistory: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    }
  )

  // Worker edits L1 work log
  const resEditL1 = await invokeApp({
    method: 'PATCH',
    url: `/api/workers/me/work-logs/${l1Id.toString()}`,
    headers: {
      Authorization: `Bearer ${workerToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(JSON.stringify({ workTitle: 'Updated wiring job' })),
  })
  assert.equal(resEditL1.status, 200)
  const edited = await resEditL1.json()
  assert.equal(edited.data.workLog.workTitle, 'Updated wiring job')
  assert.equal(edited.data.workLog.updateHistory.length, 1)
  assert.equal(edited.data.workLog.updateHistory[0].action, 'UPDATED')

  // Worker cannot edit L2 attested work log
  const resEditL2 = await invokeApp({
    method: 'PATCH',
    url: `/api/workers/me/work-logs/${l2Id.toString()}`,
    headers: {
      Authorization: `Bearer ${workerToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(JSON.stringify({ workTitle: 'Tamper attested job' })),
  })
  assert.equal(resEditL2.status, 409)

  // Another worker cannot edit workerId's work log
  const resCrossWorker = await invokeApp({
    method: 'PATCH',
    url: `/api/workers/me/work-logs/${l1Id.toString()}`,
    headers: {
      Authorization: `Bearer ${otherWorkerToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(JSON.stringify({ workTitle: 'Cross worker edit' })),
  })
  assert.equal(resCrossWorker.status, 404)
})

test('admin review records WORKLOG_REVIEWED audit log while worker endpoint never exposes adminReviewNote', async () => {
  const logId = new mongoose.Types.ObjectId()
  workLogsStore.push({
    _id: logId,
    workerId,
    applicationId: workerRecord.applicationId,
    workTitle: 'Earthing pit installation',
    workDescription: 'Chemical earthing installed and tested',
    trade: 'Electrician',
    skills: ['Earthing'],
    skillIds: ['ELEC_EARTHING'],
    completionDate: new Date('2026-09-20'),
    locality: 'Whitefield, Bengaluru',
    evidenceAttachments: [],
    evidenceLevel: 'L1',
    attestationStatus: 'SELF_RECORDED',
    adminReviewStatus: 'PENDING_REVIEW',
    adminReviewNote: null,
    updateHistory: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  })

  // Worker cannot call admin review endpoint
  const resWorkerReview = await invokeApp({
    method: 'PATCH',
    url: `/api/admin/work-logs/${logId.toString()}/review`,
    headers: {
      Authorization: `Bearer ${workerToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(JSON.stringify({ reviewStatus: 'REVIEWED', note: 'Self-approve' })),
  })
  assert.equal(resWorkerReview.status, 401)

  // Admin reviews work log
  const resAdminReview = await invokeApp({
    method: 'PATCH',
    url: `/api/admin/work-logs/${logId.toString()}/review`,
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(
      JSON.stringify({
        reviewStatus: 'REVIEWED',
        note: 'Internal reviewer check passed',
      })
    ),
  })
  assert.equal(resAdminReview.status, 200)
  const reviewed = await resAdminReview.json()
  assert.equal(reviewed.data.workLog.adminReviewStatus, 'REVIEWED')
  assert.equal(auditEvents.length, 1)
  assert.equal(auditEvents[0].action, 'WORKLOG_REVIEWED')

  // Worker fetches work logs: summary counts accurate, internal adminReviewNote never exposed
  const resWorkerList = await invokeApp({
    method: 'GET',
    url: '/api/workers/me/work-logs',
    headers: { Authorization: `Bearer ${workerToken}` },
  })
  assert.equal(resWorkerList.status, 200)
  const listData = await resWorkerList.json()
  assert.equal(listData.data.summary.total, 1)
  assert.equal(listData.data.summary.l1Count, 1)
  assert.equal(listData.data.workLogs[0].adminReviewStatus, 'REVIEWED')
  assert.equal('adminReviewNote' in listData.data.workLogs[0], false)
})
