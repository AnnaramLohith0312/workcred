import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { Writable } from 'node:stream'
import mongoose from 'mongoose'

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-notif-tests'
process.env.CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || 'test-cloud'
process.env.CLOUDINARY_API_KEY = process.env.CLOUDINARY_API_KEY || 'test-key'
process.env.CLOUDINARY_API_SECRET = process.env.CLOUDINARY_API_SECRET || 'test-secret'

const { default: app } = await import('../src/app.js')
const { default: Worker } = await import('../src/models/Worker.js')
const { default: WorkerDocument } = await import('../src/models/WorkerDocument.js')
const { default: Notification } = await import('../src/models/Notification.js')
const { createWorkerNotification } = await import('../src/services/notification.service.js')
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
const otherWorkerId = new mongoose.Types.ObjectId()
const workerMobile = '+919876543288'
const otherMobile = '+919876543277'

let workerState
let notifStore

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

test.before(() => {
  Worker.findById = (id) => {
    if (String(id) === String(workerId)) return makeQuery(workerState)
    if (String(id) === String(otherWorkerId)) {
      return makeQuery({
        _id: otherWorkerId,
        mobileNumber: otherMobile,
        consent: { statusAlerts: true },
      })
    }
    return makeQuery(null)
  }

  WorkerDocument.find = () => makeQuery([])

  Notification.findOneAndUpdate = (filter, update) => {
    if (filter.workerId && filter.eventKey) {
      let existing = notifStore.find(
        (n) => String(n.workerId) === String(filter.workerId) && n.eventKey === filter.eventKey
      )
      if (!existing && update.$setOnInsert) {
        existing = {
          _id: new mongoose.Types.ObjectId(),
          ...update.$setOnInsert,
          createdAt: new Date(),
        }
        notifStore.push(existing)
      }
      return makeQuery(existing || null)
    }

    if (filter._id && filter.workerId) {
      const target = notifStore.find(
        (n) => String(n._id) === String(filter._id) && String(n.workerId) === String(filter.workerId)
      )
      if (!target) return makeQuery(null)
      Object.assign(target, update.$set)
      return makeQuery(target)
    }

    return makeQuery(null)
  }

  Notification.find = (filter) => {
    const matched = notifStore
      .filter((n) => {
        if (filter.workerId && String(n.workerId) !== String(filter.workerId)) return false
        if (typeof filter.isRead === 'boolean' && n.isRead !== filter.isRead) return false
        return true
      })
      .slice()
      .sort((a, b) => b.createdAt - a.createdAt)
    return makeQuery(matched)
  }

  Notification.countDocuments = async (filter) =>
    notifStore.filter((n) => {
      if (filter.workerId && String(n.workerId) !== String(filter.workerId)) return false
      if (typeof filter.isRead === 'boolean' && n.isRead !== filter.isRead) return false
      return true
    }).length

  Notification.updateMany = async (filter, update) => {
    for (const n of notifStore) {
      if (filter.workerId && String(n.workerId) !== String(filter.workerId)) continue
      if (typeof filter.isRead === 'boolean' && n.isRead !== filter.isRead) continue
      Object.assign(n, update.$set)
    }
    return { modifiedCount: 1 }
  }
})

test.beforeEach(() => {
  workerState = {
    _id: workerId,
    applicationId: 'WC-2026-NOTIF01',
    fullName: 'Deepak Nair',
    yearOfBirth: 1993,
    mobileNumber: workerMobile,
    workAffiliation: 'INDEPENDENT',
    primaryTrade: 'electrician',
    skills: ['Wiring'],
    yearsOfExperience: 5,
    workingLocality: 'Madhapur',
    consent: { identityDocumentReview: true, statusAlerts: true },
    applicationStatus: 'APPROVED',
    applicationStatusHistory: [
      {
        _id: new mongoose.Types.ObjectId(),
        previousStatus: 'IN_REVIEW',
        newStatus: 'APPROVED',
        changedByType: 'ADMIN',
        adminName: 'Secret Admin Name',
        reason: 'Approved',
        changedAt: new Date('2026-12-05T10:00:00Z'),
      },
      {
        _id: new mongoose.Types.ObjectId(),
        previousStatus: 'ACTION_NEEDED',
        newStatus: 'SUBMITTED',
        changedByType: 'WORKER',
        changedAt: new Date('2026-12-04T10:00:00Z'),
      },
    ],
    verificationTier: 'TIER_1',
    passStatus: 'ACTIVE',
    passId: 'WCP-2026-001',
    updatedAt: new Date('2026-12-06T10:00:00Z'),
  }
  notifStore = []
})

const workerToken = () =>
  generateWorkerAccessToken({ _id: workerId.toString(), mobileNumber: workerMobile })

const otherToken = () =>
  generateWorkerAccessToken({ _id: otherWorkerId.toString(), mobileNumber: otherMobile })

test('1. Unauthorised notification access is rejected (401)', async () => {
  const r1 = await invokeApp({ url: '/api/workers/me/notifications' })
  assert.equal(r1.status, 401)
  const r2 = await invokeApp({
    method: 'PATCH',
    url: `/api/workers/me/notifications/${new mongoose.Types.ObjectId()}/read`,
  })
  assert.equal(r2.status, 401)
})

test('2. Notification creation respects statusAlerts consent and prevents duplicates', async () => {
  workerState.consent.statusAlerts = false
  const skipped = await createWorkerNotification({
    workerId,
    applicationId: 'WC-2026-NOTIF01',
    eventKey: 'SUBMITTED:1',
    category: 'APPLICATION_STATUS',
    title: 'Submitted',
    message: 'Received',
  })
  assert.equal(skipped, null)
  assert.equal(notifStore.length, 0)

  workerState.consent.statusAlerts = true
  const created1 = await createWorkerNotification({
    workerId,
    applicationId: 'WC-2026-NOTIF01',
    eventKey: 'SUBMITTED:1',
    category: 'APPLICATION_STATUS',
    title: 'Application Submitted',
    message: 'Your application was received.',
  })
  assert.ok(created1)
  assert.equal(created1.channel, 'IN_APP')

  // Duplicate eventKey must not create a second notification
  await createWorkerNotification({
    workerId,
    applicationId: 'WC-2026-NOTIF01',
    eventKey: 'SUBMITTED:1',
    category: 'APPLICATION_STATUS',
    title: 'Application Submitted',
    message: 'Your application was received.',
  })
  assert.equal(notifStore.length, 1)
})

test('3. Notification retrieval, read/unread state, and cross-worker isolation', async () => {
  await createWorkerNotification({
    workerId,
    applicationId: 'WC-2026-NOTIF01',
    eventKey: 'EVT:1',
    category: 'APPLICATION_STATUS',
    title: 'Alert 1',
    message: 'Message 1',
  })
  await createWorkerNotification({
    workerId,
    applicationId: 'WC-2026-NOTIF01',
    eventKey: 'EVT:2',
    category: 'CORRECTION_REQUEST',
    title: 'Alert 2',
    message: 'Message 2',
  })

  const listRes = await invokeApp({
    url: '/api/workers/me/notifications',
    headers: { Authorization: `Bearer ${workerToken()}` },
  })
  assert.equal(listRes.status, 200)
  const listData = (await listRes.json()).data
  assert.equal(listData.notifications.length, 2)
  assert.equal(listData.unreadCount, 2)

  const targetId = listData.notifications[0].id

  // Other worker cannot mark this worker's notification as read (404)
  const crossWorkerRes = await invokeApp({
    method: 'PATCH',
    url: `/api/workers/me/notifications/${targetId}/read`,
    headers: { Authorization: `Bearer ${otherToken()}` },
  })
  assert.equal(crossWorkerRes.status, 404)

  // Owner marks single notification as read
  const readOneRes = await invokeApp({
    method: 'PATCH',
    url: `/api/workers/me/notifications/${targetId}/read`,
    headers: { Authorization: `Bearer ${workerToken()}` },
  })
  assert.equal(readOneRes.status, 200)
  assert.equal((await readOneRes.json()).data.notification.isRead, true)

  // Owner marks all remaining as read
  const readAllRes = await invokeApp({
    method: 'PATCH',
    url: '/api/workers/me/notifications/read-all',
    headers: { Authorization: `Bearer ${workerToken()}` },
  })
  assert.equal(readAllRes.status, 200)

  const afterRes = await invokeApp({
    url: '/api/workers/me/notifications',
    headers: { Authorization: `Bearer ${workerToken()}` },
  })
  assert.equal((await afterRes.json()).data.unreadCount, 0)
})

test('4. Worker-facing timeline includes Pass & Verification events and hides admin identity', async () => {
  const res = await invokeApp({
    url: '/api/workers/me?historyPage=1&historyLimit=10',
    headers: { Authorization: `Bearer ${workerToken()}` },
  })
  assert.equal(res.status, 200)
  const { timeline } = (await res.json()).data
  const eventTypes = timeline.items.map((i) => i.eventType)
  assert.ok(eventTypes.includes('PASS_ISSUED'))
  assert.ok(eventTypes.includes('APPLICATION_DECISION'))
  assert.ok(eventTypes.includes('CORRECTION_SUBMITTED'))
  assert.ok(eventTypes.includes('VERIFICATION_PROGRESS'))
  assert.equal(JSON.stringify(timeline).includes('Secret Admin Name'), false)
})
