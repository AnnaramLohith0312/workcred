import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { Writable } from 'node:stream'
import mongoose from 'mongoose'

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-agency-workspace-tests'
process.env.CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || 'test-cloud'
process.env.CLOUDINARY_API_KEY = process.env.CLOUDINARY_API_KEY || 'test-key'
process.env.CLOUDINARY_API_SECRET = process.env.CLOUDINARY_API_SECRET || 'test-secret'

const { default: app } = await import('../src/app.js')
const { default: Agency } = await import('../src/models/Agency.js')
const { default: AgencyUser } = await import('../src/models/AgencyUser.js')
const { default: AgencyWorkerLink } = await import('../src/models/AgencyWorkerLink.js')
const { default: Worker } = await import('../src/models/Worker.js')
const { default: WorkLog } = await import('../src/models/WorkLog.js')
const { default: Admin } = await import('../src/models/Admin.js')
const { default: AuditLog } = await import('../src/models/AuditLog.js')
const {
  generateWorkerAccessToken,
  generateAdminAccessToken,
  generateAgencyAccessToken,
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

const agencyAId = new mongoose.Types.ObjectId()
const agencyBId = new mongoose.Types.ObjectId()
const adminAId = new mongoose.Types.ObjectId()
const viewerAId = new mongoose.Types.ObjectId()
const userBId = new mongoose.Types.ObjectId()
const workerId = new mongoose.Types.ObjectId()
const complianceId = new mongoose.Types.ObjectId()

const workerRecord = {
  _id: workerId,
  mobileNumber: '+919876543244',
  applicationId: 'WC-2026-66001',
  fullName: 'Arjun Verma',
  primaryTrade: 'plumber',
  skills: ['Pipe fitting'],
  applicationStatus: 'APPROVED',
  verificationTier: 'TIER_1',
  passStatus: 'ACTIVE',
  workingLocation: { city: 'Bengaluru', state: 'Karnataka' },
}

const complianceAdmin = {
  _id: complianceId,
  name: 'Compliance Lead',
  email: 'lead@workcred.in',
  role: 'COMPLIANCE_LEAD',
  status: 'ACTIVE',
}

let agenciesStore = []
let usersStore = []
let linksStore = []
let workLogsStore = []
let auditEvents = []

const adminAToken = generateAgencyAccessToken({ _id: adminAId, agencyId: agencyAId })
const viewerAToken = generateAgencyAccessToken({ _id: viewerAId, agencyId: agencyAId })
const workerToken = generateWorkerAccessToken(workerRecord)
const complianceToken = generateAdminAccessToken(complianceAdmin)

test.before(() => {
  Admin.findById = (id) =>
    makeQuery(String(id) === String(complianceId) ? complianceAdmin : null)

  Worker.findById = (id) =>
    makeQuery(String(id) === String(workerId) ? workerRecord : null)

  Worker.find = () => makeQuery([workerRecord])

  Agency.findById = (id) =>
    makeQuery(agenciesStore.find((a) => String(a._id) === String(id)) || null)

  Agency.findOneAndUpdate = (filter, update) => {
    const idx = agenciesStore.findIndex((a) => String(a._id) === String(filter._id))
    if (idx === -1) return makeQuery(null)
    const next = { ...agenciesStore[idx], ...(update.$set || {}) }
    agenciesStore[idx] = next
    return makeQuery(next)
  }

  AgencyUser.findById = (id) =>
    makeQuery(usersStore.find((u) => String(u._id) === String(id)) || null)

  AgencyUser.find = (filter) =>
    makeQuery(usersStore.filter((u) => String(u.agencyId) === String(filter.agencyId)))

  AgencyUser.findOneAndUpdate = (filter, update) => {
    const idx = usersStore.findIndex(
      (u) => String(u._id) === String(filter._id) && String(u.agencyId) === String(filter.agencyId)
    )
    if (idx === -1) return makeQuery(null)
    const next = { ...usersStore[idx], ...(update.$set || {}) }
    usersStore[idx] = next
    return makeQuery(next)
  }

  AgencyWorkerLink.find = (filter) =>
    makeQuery(
      linksStore.filter((l) => {
        if (filter.agencyId && String(l.agencyId) !== String(filter.agencyId)) return false
        if (filter.status && l.status !== filter.status) return false
        return true
      })
    )

  AgencyWorkerLink.findOneAndUpdate = (filter, update) => {
    const idx = linksStore.findIndex(
      (l) =>
        String(l._id) === String(filter._id) &&
        String(l.agencyId) === String(filter.agencyId) &&
        (!filter.status?.$in || filter.status.$in.includes(l.status))
    )
    if (idx === -1) return makeQuery(null)
    const next = { ...linksStore[idx], ...(update.$set || {}) }
    linksStore[idx] = next
    return makeQuery(next)
  }

  WorkLog.find = (filter) => {
    const ids = (filter?.workerId?.$in || []).map(String)
    return makeQuery(workLogsStore.filter((w) => ids.includes(String(w.workerId))))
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
    const matched = auditEvents.filter((e) =>
      orClauses.some(
        (c) =>
          (c['metadata.agencyId'] && e.metadata?.agencyId === c['metadata.agencyId']) ||
          (c.targetReference && e.targetReference === c.targetReference)
      )
    )
    return makeQuery(matched)
  }

  AuditLog.countDocuments = async (filter) => {
    const orClauses = filter.$or || []
    return auditEvents.filter((e) =>
      orClauses.some(
        (c) =>
          (c['metadata.agencyId'] && e.metadata?.agencyId === c['metadata.agencyId']) ||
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
  agenciesStore = [
    {
      _id: agencyAId,
      agencyCode: 'AGY-2026-ALPHA1',
      legalName: 'Alpha Services Pvt Ltd',
      displayName: 'Alpha Services',
      registrationType: 'GSTIN',
      registrationNumber: '29ALPHA1234F1Z5',
      city: 'Bengaluru',
      state: 'Karnataka',
      contactEmail: 'ops@alpha.in',
      contactPhone: '+919876543210',
      verificationStatus: 'VERIFIED',
    },
    {
      _id: agencyBId,
      agencyCode: 'AGY-2026-BETA01',
      legalName: 'Beta Services Pvt Ltd',
      displayName: 'Beta Services',
      registrationType: 'GSTIN',
      registrationNumber: '29BETA1234F1Z5',
      city: 'Pune',
      state: 'Maharashtra',
      contactEmail: 'ops@beta.in',
      contactPhone: '+919876543219',
      verificationStatus: 'VERIFIED',
    },
  ]

  usersStore = [
    { _id: adminAId, agencyId: agencyAId, name: 'Alpha Admin', email: 'admin@alpha.in', role: 'AGENCY_ADMIN', status: 'ACTIVE' },
    { _id: viewerAId, agencyId: agencyAId, name: 'Alpha Viewer', email: 'viewer@alpha.in', role: 'AGENCY_VIEWER', status: 'ACTIVE' },
    { _id: userBId, agencyId: agencyBId, name: 'Beta User', email: 'user@beta.in', role: 'AGENCY_ATTESTOR', status: 'ACTIVE' },
  ]

  linksStore = [
    {
      _id: new mongoose.Types.ObjectId(),
      agencyId: agencyAId,
      workerId,
      applicationId: workerRecord.applicationId,
      relationshipType: 'CONTRACTED',
      status: 'ACTIVE',
      confirmedAt: new Date(),
      createdAt: new Date(),
    },
  ]

  workLogsStore = [
    {
      _id: new mongoose.Types.ObjectId(),
      workerId,
      applicationId: workerRecord.applicationId,
      workTitle: 'Bathroom Plumbing Overhaul',
      workDescription: 'Replaced concealed CPVC lines and pressure-tested joints',
      trade: 'plumber',
      skills: ['Pipe fitting'],
      completionDate: new Date('2026-10-12'),
      locality: 'Koramangala, Bengaluru',
      evidenceLevel: 'L1',
      attestationStatus: 'SELF_RECORDED',
    },
  ]

  auditEvents = [
    {
      _id: new mongoose.Types.ObjectId(),
      action: 'AGENCY_VERIFICATION_CHANGED',
      actor: { name: 'Compliance Lead', role: 'COMPLIANCE_LEAD' },
      targetReference: 'AGY-2026-BETA01',
      summary: 'Beta event that Alpha must never see',
      outcome: 'SUCCESS',
      metadata: { agencyId: agencyBId.toString() },
      createdAt: new Date(),
    },
  ]
})

test('associated worker directory exposes safe application status summary without private fields', async () => {
  const res = await invokeApp({
    method: 'GET',
    url: '/api/agency/workers',
    headers: { Authorization: `Bearer ${viewerAToken}` },
  })
  assert.equal(res.status, 200)
  const links = (await res.json()).data.links
  assert.equal(links.length, 1)
  assert.equal(links[0].applicationStatus, 'APPROVED')
  assert.equal(links[0].verificationTier, 'TIER_1')
  assert.equal(links[0].passStatus, 'ACTIVE')
  assert.equal('mobileNumber' in links[0], false)
})

test('agency profile update, user access revocation, association removal, and org-scoped audit history', async () => {
  // Viewer cannot update agency profile
  const viewerEdit = await invokeApp({
    method: 'PATCH',
    url: '/api/agency/profile',
    headers: {
      Authorization: `Bearer ${viewerAToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(JSON.stringify({ displayName: 'Viewer Hack' })),
  })
  assert.equal(viewerEdit.status, 403)

  // Admin updates agency profile
  const adminEdit = await invokeApp({
    method: 'PATCH',
    url: '/api/agency/profile',
    headers: {
      Authorization: `Bearer ${adminAToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(JSON.stringify({ displayName: 'Alpha TechOps' })),
  })
  assert.equal(adminEdit.status, 200)
  assert.equal((await adminEdit.json()).data.agency.displayName, 'Alpha TechOps')

  // Admin cannot revoke user belonging to another agency (404)
  const crossRevoke = await invokeApp({
    method: 'PATCH',
    url: `/api/agency/users/${userBId.toString()}/status`,
    headers: {
      Authorization: `Bearer ${adminAToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(JSON.stringify({ status: 'SUSPENDED', reason: 'Cross-org test' })),
  })
  assert.equal(crossRevoke.status, 404)

  // Admin revokes Alpha Viewer access -> Viewer's existing JWT is immediately blocked (403)
  const revokeUser = await invokeApp({
    method: 'PATCH',
    url: `/api/agency/users/${viewerAId.toString()}/status`,
    headers: {
      Authorization: `Bearer ${adminAToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(JSON.stringify({ status: 'SUSPENDED', reason: 'Left organisation' })),
  })
  assert.equal(revokeUser.status, 200)

  const blockedViewer = await invokeApp({
    method: 'GET',
    url: '/api/agency/workers',
    headers: { Authorization: `Bearer ${viewerAToken}` },
  })
  assert.equal(blockedViewer.status, 403)

  // Admin ends worker association -> worker logs disappear from agency work-logs
  const endLink = await invokeApp({
    method: 'PATCH',
    url: `/api/agency/workers/links/${linksStore[0]._id.toString()}/end`,
    headers: {
      Authorization: `Bearer ${adminAToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(JSON.stringify({ reason: 'Contract completed' })),
  })
  assert.equal(endLink.status, 200)

  const logsAfterEnd = await invokeApp({
    method: 'GET',
    url: '/api/agency/work-logs',
    headers: { Authorization: `Bearer ${adminAToken}` },
  })
  assert.equal(logsAfterEnd.status, 200)
  assert.equal((await logsAfterEnd.json()).data.workLogs.length, 0)

  // Audit history only shows Alpha's events, never Beta's
  const auditRes = await invokeApp({
    method: 'GET',
    url: '/api/agency/audit-logs',
    headers: { Authorization: `Bearer ${adminAToken}` },
  })
  assert.equal(auditRes.status, 200)
  const logs = (await auditRes.json()).data.auditLogs
  assert.ok(logs.length >= 3)
  assert.equal(logs.some((l) => l.targetReference === 'AGY-2026-BETA01'), false)
})

test('agency suspension blocks workspace access and security boundaries block tiers, passes, documents, and impersonation', async () => {
  // Agencies cannot change worker verification tiers, issue Passes, or access private documents
  const tierAttempt = await invokeApp({
    method: 'POST',
    url: `/api/admin/providers/${workerId.toString()}/verification/tier`,
    headers: {
      Authorization: `Bearer ${adminAToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(JSON.stringify({ targetTier: 'TIER_2', reason: 'Bypass' })),
  })
  assert.equal(tierAttempt.status, 401)

  const passAttempt = await invokeApp({
    method: 'POST',
    url: `/api/admin/providers/${workerId.toString()}/pass/issue`,
    headers: {
      Authorization: `Bearer ${adminAToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(JSON.stringify({ reason: 'Bypass' })),
  })
  assert.equal(passAttempt.status, 401)

  const docAttempt = await invokeApp({
    method: 'GET',
    url: `/api/admin/providers/${workerId.toString()}/documents`,
    headers: { Authorization: `Bearer ${adminAToken}` },
  })
  assert.equal(docAttempt.status, 401)

  // Workers cannot impersonate agencies
  const workerAttempt = await invokeApp({
    method: 'GET',
    url: '/api/agency/workers',
    headers: { Authorization: `Bearer ${workerToken}` },
  })
  assert.equal(workerAttempt.status, 401)

  // Compliance Lead suspends Agency Alpha -> Alpha Admin JWT immediately blocked (403)
  const suspendRes = await invokeApp({
    method: 'PATCH',
    url: `/api/admin/agencies/${agencyAId.toString()}/verify`,
    headers: {
      Authorization: `Bearer ${complianceToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(
      JSON.stringify({ verificationStatus: 'SUSPENDED', reason: 'Compliance investigation' })
    ),
  })
  assert.equal(suspendRes.status, 200)

  const blockedAdmin = await invokeApp({
    method: 'GET',
    url: '/api/agency/me',
    headers: { Authorization: `Bearer ${adminAToken}` },
  })
  assert.equal(blockedAdmin.status, 403)
})
