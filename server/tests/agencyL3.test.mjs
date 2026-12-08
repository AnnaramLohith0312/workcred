import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { Writable } from 'node:stream'
import mongoose from 'mongoose'

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-agency-l3-tests'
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
  session() { return this },
  lean() { return Promise.resolve(result) },
  then(resolve, reject) {
    return Promise.resolve(result).then(resolve, reject)
  },
})

const workerId = new mongoose.Types.ObjectId()
const reviewerId = new mongoose.Types.ObjectId()
const complianceId = new mongoose.Types.ObjectId()
const otherAgencyId = new mongoose.Types.ObjectId()
const otherAgencyUserId = new mongoose.Types.ObjectId()

const workerRecord = {
  _id: workerId,
  mobileNumber: '+919876543233',
  applicationId: 'WC-2026-77001',
  fullName: 'Vikram Patel',
  primaryTrade: 'electrician',
}

const reviewerAdmin = {
  _id: reviewerId,
  name: 'Senior Reviewer',
  email: 'reviewer@workcred.in',
  role: 'SENIOR_REVIEWER',
  status: 'ACTIVE',
}

const complianceAdmin = {
  _id: complianceId,
  name: 'Compliance Lead',
  email: 'lead@workcred.in',
  role: 'COMPLIANCE_LEAD',
  status: 'ACTIVE',
}

let agenciesStore = []
let agencyUsersStore = []
let linksStore = []
let workLogsStore = []
let auditEvents = []

const workerToken = generateWorkerAccessToken(workerRecord)
const reviewerToken = generateAdminAccessToken(reviewerAdmin)
const complianceToken = generateAdminAccessToken(complianceAdmin)

test.before(() => {
  Worker.findById = (id) =>
    makeQuery(String(id) === String(workerId) ? workerRecord : null)

  Worker.findOne = (filter) =>
    makeQuery(filter.applicationId === workerRecord.applicationId ? workerRecord : null)

  Worker.find = () => makeQuery([workerRecord])

  Admin.findById = (id) => {
    if (String(id) === String(reviewerId)) return makeQuery(reviewerAdmin)
    if (String(id) === String(complianceId)) return makeQuery(complianceAdmin)
    return makeQuery(null)
  }

  Agency.findOne = (filter) => {
    const match = agenciesStore.find((a) => {
      if (filter.registrationNumber && a.registrationNumber !== filter.registrationNumber) return false
      if (filter.registrationType && a.registrationType !== filter.registrationType) return false
      return true
    })
    return makeQuery(match || null)
  }

  Agency.findById = (id) =>
    makeQuery(agenciesStore.find((a) => String(a._id) === String(id)) || null)

  Agency.find = (filter) =>
    makeQuery(
      agenciesStore.filter((a) =>
        filter?.verificationStatus ? a.verificationStatus === filter.verificationStatus : true
      )
    )

  Agency.create = async (docs) => {
    const arr = Array.isArray(docs) ? docs : [docs]
    const created = arr.map((d) => ({
      _id: new mongoose.Types.ObjectId(),
      verificationStatus: 'PENDING_VERIFICATION',
      createdAt: new Date(),
      ...d,
    }))
    agenciesStore.push(...created)
    return Array.isArray(docs) ? created : created[0]
  }

  Agency.findOneAndUpdate = (filter, update) => {
    const idx = agenciesStore.findIndex((a) => String(a._id) === String(filter._id))
    if (idx === -1) return makeQuery(null)
    const next = { ...agenciesStore[idx], ...(update.$set || {}) }
    agenciesStore[idx] = next
    return makeQuery(next)
  }

  AgencyUser.findOne = (filter) =>
    makeQuery(agencyUsersStore.find((u) => u.email === filter.email) || null)

  AgencyUser.findById = (id) =>
    makeQuery(agencyUsersStore.find((u) => String(u._id) === String(id)) || null)

  AgencyUser.create = async (docs) => {
    const arr = Array.isArray(docs) ? docs : [docs]
    const created = arr.map((d) => ({
      _id: new mongoose.Types.ObjectId(),
      status: 'ACTIVE',
      ...d,
      async save() {
        return this
      },
    }))
    agencyUsersStore.push(...created)
    return Array.isArray(docs) ? created : created[0]
  }

  AgencyWorkerLink.findOne = (filter) => {
    const match = linksStore.find((l) => {
      if (filter._id && String(l._id) !== String(filter._id)) return false
      if (filter.agencyId && String(l.agencyId) !== String(filter.agencyId)) return false
      if (filter.workerId && String(l.workerId) !== String(filter.workerId)) return false
      if (filter.status?.$in && !filter.status.$in.includes(l.status)) return false
      if (typeof filter.status === 'string' && l.status !== filter.status) return false
      return true
    })
    return makeQuery(match || null)
  }

  AgencyWorkerLink.find = (filter) =>
    makeQuery(
      linksStore.filter((l) => {
        if (filter.agencyId && String(l.agencyId) !== String(filter.agencyId)) return false
        if (filter.workerId && String(l.workerId) !== String(filter.workerId)) return false
        if (filter.status && l.status !== filter.status) return false
        return true
      })
    )

  AgencyWorkerLink.create = async (doc) => {
    const created = {
      _id: new mongoose.Types.ObjectId(),
      createdAt: new Date(),
      ...doc,
    }
    linksStore.push(created)
    return created
  }

  AgencyWorkerLink.findOneAndUpdate = (filter, update) => {
    const idx = linksStore.findIndex((l) => {
      if (filter._id && String(l._id) !== String(filter._id)) return false
      if (filter.workerId && String(l.workerId) !== String(filter.workerId)) return false
      if (filter.agencyId && String(l.agencyId) !== String(filter.agencyId)) return false
      if (typeof filter.status === 'string' && l.status !== filter.status) return false
      return true
    })
    if (idx === -1) return makeQuery(null)
    const next = { ...linksStore[idx], ...(update.$set || {}) }
    linksStore[idx] = next
    return makeQuery(next)
  }

  WorkLog.findById = (id) =>
    makeQuery(workLogsStore.find((w) => String(w._id) === String(id)) || null)

  WorkLog.find = (filter) => {
    const ids = (filter?.workerId?.$in || []).map(String)
    return makeQuery(
      workLogsStore.filter((w) => (ids.length ? ids.includes(String(w.workerId)) : true))
    )
  }

  WorkLog.findOneAndUpdate = (filter, update) => {
    const idx = workLogsStore.findIndex((w) => {
      if (filter._id && String(w._id) !== String(filter._id)) return false
      if (filter.evidenceLevel?.$in && !filter.evidenceLevel.$in.includes(w.evidenceLevel)) return false
      if (typeof filter.evidenceLevel === 'string' && w.evidenceLevel !== filter.evidenceLevel) return false
      return true
    })
    if (idx === -1) return makeQuery(null)
    const next = {
      ...workLogsStore[idx],
      agencyAttestation: workLogsStore[idx].agencyAttestation
        ? {
            ...workLogsStore[idx].agencyAttestation,
            history: [...(workLogsStore[idx].agencyAttestation.history || [])],
          }
        : undefined,
    }
    if (update.$set) {
      for (const [k, v] of Object.entries(update.$set)) {
        if (k.startsWith('agencyAttestation.')) {
          const sub = k.slice('agencyAttestation.'.length)
          next.agencyAttestation = { ...(next.agencyAttestation || {}), [sub]: v }
        } else {
          next[k] = v
        }
      }
    }
    if (update.$push) {
      if (update.$push['agencyAttestation.history']) {
        next.agencyAttestation = next.agencyAttestation || {}
        next.agencyAttestation.history = [
          ...(next.agencyAttestation.history || []),
          update.$push['agencyAttestation.history'],
        ]
      }
      if (update.$push.updateHistory) {
        next.updateHistory = [...(next.updateHistory || []), update.$push.updateHistory]
      }
    }
    workLogsStore[idx] = next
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
  agenciesStore = [
    {
      _id: otherAgencyId,
      agencyCode: 'AGY-2026-OTHER1',
      legalName: 'Other Services Pvt Ltd',
      displayName: 'Other Services',
      registrationType: 'GSTIN',
      registrationNumber: '29OTHER1234F1Z5',
      city: 'Pune',
      state: 'Maharashtra',
      contactEmail: 'ops@other.in',
      contactPhone: '+919876543200',
      verificationStatus: 'VERIFIED',
    },
  ]
  agencyUsersStore = [
    {
      _id: otherAgencyUserId,
      agencyId: otherAgencyId,
      name: 'Other Admin',
      email: 'admin@other.in',
      role: 'AGENCY_ADMIN',
      status: 'ACTIVE',
    },
  ]
  linksStore = []
  workLogsStore = [
    {
      _id: new mongoose.Types.ObjectId(),
      workerId,
      applicationId: workerRecord.applicationId,
      workTitle: 'Commercial HT Panel Maintenance',
      workDescription: 'Preventive maintenance and load balancing on 3-phase panel',
      trade: 'electrician',
      skills: ['House wiring'],
      completionDate: new Date('2026-10-20'),
      locality: 'Whitefield, Bengaluru',
      evidenceLevel: 'L1',
      attestationStatus: 'SELF_RECORDED',
      updateHistory: [],
    },
  ]
  auditEvents = []
})

test('agency registration starts PENDING_VERIFICATION, blocks unverified actions, and requires COMPLIANCE_LEAD to verify', async () => {
  const regRes = await invokeApp({
    method: 'POST',
    url: '/api/agency/register',
    headers: { 'Content-Type': 'application/json' },
    body: Buffer.from(
      JSON.stringify({
        legalName: 'Apex Facility Services Pvt Ltd',
        displayName: 'Apex Facility Services',
        registrationType: 'GSTIN',
        registrationNumber: '29ABCDE1234F1Z5',
        city: 'Bengaluru',
        state: 'Karnataka',
        contactEmail: 'contact@apexfacility.in',
        contactPhone: '+919876543210',
        adminName: 'Meera Nair',
        adminEmail: 'meera@apexfacility.in',
        password: 'StrongPassword123',
      })
    ),
  })
  assert.equal(regRes.status, 201)
  const regData = (await regRes.json()).data
  assert.equal(regData.agency.verificationStatus, 'PENDING_VERIFICATION')
  assert.equal(auditEvents.at(-1)?.action, 'AGENCY_REGISTERED')

  const loginRes = await invokeApp({
    method: 'POST',
    url: '/api/agency/login',
    headers: { 'Content-Type': 'application/json' },
    body: Buffer.from(
      JSON.stringify({
        email: 'meera@apexfacility.in',
        password: 'StrongPassword123',
      })
    ),
  })
  assert.equal(loginRes.status, 200)
  const agencyToken = (await loginRes.json()).data.token

  // Unverified agency cannot link workers or attest L3
  const unverifiedLinkRes = await invokeApp({
    method: 'POST',
    url: '/api/agency/workers/link',
    headers: {
      Authorization: `Bearer ${agencyToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(JSON.stringify({ applicationId: workerRecord.applicationId })),
  })
  assert.equal(unverifiedLinkRes.status, 403)

  // SENIOR_REVIEWER cannot verify agency (403)
  const revVerifyRes = await invokeApp({
    method: 'PATCH',
    url: `/api/admin/agencies/${regData.agency.id}/verify`,
    headers: {
      Authorization: `Bearer ${reviewerToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(
      JSON.stringify({ verificationStatus: 'VERIFIED', reason: 'GSTIN checked' })
    ),
  })
  assert.equal(revVerifyRes.status, 403)

  // COMPLIANCE_LEAD verifies agency
  const compVerifyRes = await invokeApp({
    method: 'PATCH',
    url: `/api/admin/agencies/${regData.agency.id}/verify`,
    headers: {
      Authorization: `Bearer ${complianceToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(
      JSON.stringify({ verificationStatus: 'VERIFIED', reason: 'GSTIN and MCA verified' })
    ),
  })
  assert.equal(compVerifyRes.status, 200)
  assert.equal((await compVerifyRes.json()).data.agency.verificationStatus, 'VERIFIED')
  assert.equal(auditEvents.at(-1)?.action, 'AGENCY_VERIFICATION_CHANGED')
})

test('organisation roles, agency-worker confirmation, L3 attestation, correction, revocation, and unauthorised isolation', async () => {
  const agencyId = new mongoose.Types.ObjectId()
  const adminUserId = new mongoose.Types.ObjectId()
  const attestorUserId = new mongoose.Types.ObjectId()
  const viewerUserId = new mongoose.Types.ObjectId()

  agenciesStore.push({
    _id: agencyId,
    agencyCode: 'AGY-2026-VER001',
    legalName: 'Verified TechOps Pvt Ltd',
    displayName: 'Verified TechOps',
    registrationType: 'GSTIN',
    registrationNumber: '29TECHOPS1234F1Z5',
    city: 'Bengaluru',
    state: 'Karnataka',
    contactEmail: 'ops@techops.in',
    contactPhone: '+919876543220',
    verificationStatus: 'VERIFIED',
  })

  agencyUsersStore.push(
    { _id: adminUserId, agencyId, name: 'TechOps Admin', email: 'admin@techops.in', role: 'AGENCY_ADMIN', status: 'ACTIVE' },
    { _id: attestorUserId, agencyId, name: 'TechOps Supervisor', email: 'sup@techops.in', role: 'AGENCY_ATTESTOR', status: 'ACTIVE' },
    { _id: viewerUserId, agencyId, name: 'TechOps Viewer', email: 'view@techops.in', role: 'AGENCY_VIEWER', status: 'ACTIVE' }
  )

  const adminToken = generateAgencyAccessToken({ _id: adminUserId, agencyId })
  const attestorToken = generateAgencyAccessToken({ _id: attestorUserId, agencyId })
  const viewerToken = generateAgencyAccessToken({ _id: viewerUserId, agencyId })
  const otherAgencyToken = generateAgencyAccessToken({ _id: otherAgencyUserId, agencyId: otherAgencyId })

  const logId = workLogsStore[0]._id.toString()

  // 1. Worker cannot impersonate an agency to call L3 endpoints
  const workerImpersonate = await invokeApp({
    method: 'POST',
    url: `/api/agency/work-logs/${logId}/attest`,
    headers: {
      Authorization: `Bearer ${workerToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(JSON.stringify({ evidenceReference: 'FAKE-WO-1' })),
  })
  assert.equal(workerImpersonate.status, 401)

  // 2. Attestor cannot attest before worker link is ACTIVE
  const preLinkAttest = await invokeApp({
    method: 'POST',
    url: `/api/agency/work-logs/${logId}/attest`,
    headers: {
      Authorization: `Bearer ${attestorToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(JSON.stringify({ evidenceReference: 'WO-2026-100' })),
  })
  assert.equal(preLinkAttest.status, 403)

  // 3. AGENCY_ADMIN links worker -> PENDING_WORKER_CONFIRMATION, then worker confirms -> ACTIVE
  const linkRes = await invokeApp({
    method: 'POST',
    url: '/api/agency/workers/link',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(
      JSON.stringify({
        applicationId: workerRecord.applicationId,
        relationshipType: 'EMPLOYED',
      })
    ),
  })
  assert.equal(linkRes.status, 201)
  const linkId = (await linkRes.json()).data.link.id

  const confirmRes = await invokeApp({
    method: 'POST',
    url: `/api/workers/me/agency-links/${linkId}/respond`,
    headers: {
      Authorization: `Bearer ${workerToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(JSON.stringify({ decision: 'ACCEPT' })),
  })
  assert.equal(confirmRes.status, 200)
  assert.equal((await confirmRes.json()).data.link.status, 'ACTIVE')

  // 4. AGENCY_VIEWER can view work logs (200) but cannot attest (403)
  const viewerList = await invokeApp({
    method: 'GET',
    url: '/api/agency/work-logs',
    headers: { Authorization: `Bearer ${viewerToken}` },
  })
  assert.equal(viewerList.status, 200)
  assert.equal((await viewerList.json()).data.workLogs.length, 1)

  const viewerAttest = await invokeApp({
    method: 'POST',
    url: `/api/agency/work-logs/${logId}/attest`,
    headers: {
      Authorization: `Bearer ${viewerToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(JSON.stringify({ evidenceReference: 'WO-2026-100' })),
  })
  assert.equal(viewerAttest.status, 403)

  // 5. Unlinked other agency cannot attest
  const otherAttest = await invokeApp({
    method: 'POST',
    url: `/api/agency/work-logs/${logId}/attest`,
    headers: {
      Authorization: `Bearer ${otherAgencyToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(JSON.stringify({ evidenceReference: 'OTHER-WO-1' })),
  })
  assert.equal(otherAttest.status, 403)

  // 6. AGENCY_ATTESTOR attests work log to L3
  const attestRes = await invokeApp({
    method: 'POST',
    url: `/api/agency/work-logs/${logId}/attest`,
    headers: {
      Authorization: `Bearer ${attestorToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(
      JSON.stringify({
        evidenceReference: 'WO-2026-8841',
        remarks: 'Site supervisor sign-off completed',
      })
    ),
  })
  assert.equal(attestRes.status, 200)
  const attestedLog = (await attestRes.json()).data.workLog
  assert.equal(attestedLog.evidenceLevel, 'L3')
  assert.equal(attestedLog.agencyAttestation.agencyCode, 'AGY-2026-VER001')
  assert.equal(attestedLog.agencyAttestation.signedByName, 'TechOps Supervisor')
  assert.equal(attestedLog.agencyAttestation.evidenceReference, 'WO-2026-8841')
  assert.equal(attestedLog.agencyAttestation.history.length, 1)
  assert.equal(auditEvents.at(-1)?.action, 'WORKLOG_L3_ATTESTED')

  // 7. AGENCY_ATTESTOR corrects L3 record with reason, but cannot revoke (403)
  const correctRes = await invokeApp({
    method: 'PATCH',
    url: `/api/agency/work-logs/${logId}/correct`,
    headers: {
      Authorization: `Bearer ${attestorToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(
      JSON.stringify({
        evidenceReference: 'WO-2026-8841-REV2',
        reason: 'Updated work order reference number',
      })
    ),
  })
  assert.equal(correctRes.status, 200)
  assert.equal((await correctRes.json()).data.workLog.agencyAttestation.history.length, 2)
  assert.equal(auditEvents.at(-1)?.action, 'WORKLOG_L3_CORRECTED')

  const attestorRevoke = await invokeApp({
    method: 'POST',
    url: `/api/agency/work-logs/${logId}/revoke`,
    headers: {
      Authorization: `Bearer ${attestorToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(JSON.stringify({ reason: 'Testing role restriction' })),
  })
  assert.equal(attestorRevoke.status, 403)

  // 8. AGENCY_ADMIN revokes L3 -> reverts to L1, preserves history, logs WORKLOG_L3_REVOKED
  const revokeRes = await invokeApp({
    method: 'POST',
    url: `/api/agency/work-logs/${logId}/revoke`,
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json',
    },
    body: Buffer.from(JSON.stringify({ reason: 'Work order cancelled after audit' })),
  })
  assert.equal(revokeRes.status, 200)
  const revokedLog = (await revokeRes.json()).data.workLog
  assert.equal(revokedLog.evidenceLevel, 'L1')
  assert.equal(revokedLog.agencyAttestation.outcome, 'REVOKED')
  assert.equal(revokedLog.agencyAttestation.history.length, 3)
  assert.equal(auditEvents.at(-1)?.action, 'WORKLOG_L3_REVOKED')
})
