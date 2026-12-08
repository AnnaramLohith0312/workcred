import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { Writable } from 'node:stream'
import mongoose from 'mongoose'

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-taxonomy-tests'
process.env.CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || 'test-cloud'
process.env.CLOUDINARY_API_KEY = process.env.CLOUDINARY_API_KEY || 'test-key'
process.env.CLOUDINARY_API_SECRET = process.env.CLOUDINARY_API_SECRET || 'test-secret'

const { default: app } = await import('../src/app.js')
const { default: TradeTaxonomy } = await import('../src/models/TradeTaxonomy.js')
const { default: Worker } = await import('../src/models/Worker.js')
const { default: Admin } = await import('../src/models/Admin.js')
const { DEFAULT_TRADE_TAXONOMY } = await import('../src/config/defaultTaxonomy.js')
const {
  validateWorkerTradeAndSkills,
  migrateWorkerSkillRecords,
} = await import('../src/services/taxonomy.service.js')
const { generateAdminAccessToken } = await import('../src/services/token.service.js')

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

let taxonomyStore = []
let workersStore = []
let updatedWorkers = []

const reviewerId = new mongoose.Types.ObjectId()
const complianceId = new mongoose.Types.ObjectId()

const makeQuery = (result) => ({
  select() { return this },
  sort() { return this },
  lean() { return Promise.resolve(result) },
  then(resolve, reject) {
    return Promise.resolve(result).then(resolve, reject)
  },
})

test.before(() => {
  TradeTaxonomy.countDocuments = async () => taxonomyStore.length
  TradeTaxonomy.insertMany = async (docs) => {
    taxonomyStore.push(...structuredClone(docs))
    return taxonomyStore
  }
  TradeTaxonomy.find = (filter) =>
    makeQuery(
      taxonomyStore.filter((t) =>
        filter.isActive === undefined ? true : t.isActive === filter.isActive
      )
    )
  TradeTaxonomy.findOne = (filter) =>
    makeQuery(
      taxonomyStore.find(
        (t) =>
          t.tradeId === filter.tradeId &&
          (filter.isActive === undefined || t.isActive === filter.isActive)
      ) || null
    )

  Worker.find = () => makeQuery(workersStore)
  Worker.updateOne = async (filter, update) => {
    updatedWorkers.push({ id: filter._id, $set: update.$set })
    const target = workersStore.find((w) => String(w._id) === String(filter._id))
    if (target && update.$set) Object.assign(target, update.$set)
    return { modifiedCount: 1 }
  }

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
})

test.beforeEach(() => {
  taxonomyStore = structuredClone(DEFAULT_TRADE_TAXONOMY)
  workersStore = [
    {
      _id: new mongoose.Types.ObjectId(),
      primaryTrade: 'electrician',
      skills: ['House wiring', 'Earthing', 'Legacy Custom Skill'],
      skillIds: [],
    },
  ]
  updatedWorkers = []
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

test('1. GET /api/taxonomy returns all 7 active trades with unique skillIds', async () => {
  const res = await invokeApp({ url: '/api/taxonomy' })
  assert.equal(res.status, 200)
  const { trades } = (await res.json()).data
  assert.equal(trades.length, 7)
  assert.ok(trades.every((t) => Array.isArray(t.skills) && t.skills.length > 0))
  assert.ok(trades[0].skills[0].skillId)
})

test('2. validateWorkerTradeAndSkills accepts skillIds or canonical names and rejects arbitrary free-text', async () => {
  const valid = await validateWorkerTradeAndSkills({
    primaryTrade: 'electrician',
    skills: ['ELEC_HOUSE_WIRING', 'Earthing'],
  })
  assert.deepEqual(valid.skillIds, ['ELEC_HOUSE_WIRING', 'ELEC_EARTHING'])
  assert.deepEqual(valid.skills, ['House wiring', 'Earthing'])

  await assert.rejects(
    () =>
      validateWorkerTradeAndSkills({
        primaryTrade: 'electrician',
        skills: ['Arbitrary Unlisted Skill'],
      }),
    (err) => err.statusCode === 400
  )

  // Inactive skill is rejected
  taxonomyStore[0].skills[0].isActive = false
  await assert.rejects(
    () =>
      validateWorkerTradeAndSkills({
        primaryTrade: 'electrician',
        skills: ['ELEC_HOUSE_WIRING'],
      }),
    (err) => err.statusCode === 400
  )
})

test('3. Safe skill migration maps known skills to skillIds without destroying existing Worker.skills', async () => {
  const summary = await migrateWorkerSkillRecords()
  assert.equal(summary.scanned, 1)
  assert.equal(summary.migratedCount, 1)
  assert.equal(summary.unmappedSkillsCount, 1)
  assert.deepEqual(workersStore[0].skillIds, ['ELEC_HOUSE_WIRING', 'ELEC_EARTHING'])
  assert.deepEqual(workersStore[0].skills, [
    'House wiring',
    'Earthing',
    'Legacy Custom Skill',
  ])
})

test('4. Migration endpoint requires COMPLIANCE_LEAD (403 for SENIOR_REVIEWER, 200 for COMPLIANCE_LEAD)', async () => {
  const rForbidden = await invokeApp({
    method: 'POST',
    url: '/api/admin/taxonomy/migrate-workers',
    headers: { Authorization: `Bearer ${reviewerToken()}` },
  })
  assert.equal(rForbidden.status, 403)

  const rOk = await invokeApp({
    method: 'POST',
    url: '/api/admin/taxonomy/migrate-workers',
    headers: { Authorization: `Bearer ${complianceToken()}` },
  })
  assert.equal(rOk.status, 200)
})
