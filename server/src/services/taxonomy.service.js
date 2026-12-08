import TradeTaxonomy from '../models/TradeTaxonomy.js'
import Worker from '../models/Worker.js'
import { DEFAULT_TRADE_TAXONOMY } from '../config/defaultTaxonomy.js'

const TAXONOMY_CACHE_TTL_MS = 60 * 1000
let taxonomySeeded = false
let activeTaxonomyCache = { data: null, expiresAt: 0 }

const invalidateTaxonomyCache = () => {
  taxonomySeeded = false
  activeTaxonomyCache = { data: null, expiresAt: 0 }
}

const createHttpError = (message, statusCode) => {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

const ensureDefaultTaxonomy = async () => {
  if (process.env.NODE_ENV !== 'test' && taxonomySeeded) {
    return
  }
  const count = await TradeTaxonomy.countDocuments()
  if (count === 0) {
    await TradeTaxonomy.insertMany(DEFAULT_TRADE_TAXONOMY, { ordered: false }).catch(() => {})
  }
  if (process.env.NODE_ENV !== 'test') {
    taxonomySeeded = true
  }
}

const getActiveTaxonomy = async () => {
  if (
    process.env.NODE_ENV !== 'test' &&
    activeTaxonomyCache.data &&
    Date.now() < activeTaxonomyCache.expiresAt
  ) {
    return activeTaxonomyCache.data
  }

  await ensureDefaultTaxonomy()
  const trades = await TradeTaxonomy.find({ isActive: true })
    .sort({ label: 1 })
    .lean()

  const source = trades.length > 0 ? trades : DEFAULT_TRADE_TAXONOMY

  const formatted = source.map((t) => ({
    id: t.tradeId,
    tradeId: t.tradeId,
    label: t.label,
    summary: t.summary || '',
    skills: (t.skills || [])
      .filter((s) => s.isActive !== false)
      .map((s) => ({
        skillId: s.skillId,
        name: s.name,
      })),
  }))

  if (process.env.NODE_ENV !== 'test') {
    activeTaxonomyCache = {
      data: formatted,
      expiresAt: Date.now() + TAXONOMY_CACHE_TTL_MS,
    }
  }

  return formatted
}

const validateWorkerTradeAndSkills = async ({ primaryTrade, skills }) => {
  if (!primaryTrade) {
    throw createHttpError('Primary trade is required', 400)
  }

  await ensureDefaultTaxonomy()
  let tradeDoc = await TradeTaxonomy.findOne({
    tradeId: String(primaryTrade).trim().toLowerCase(),
    isActive: true,
  }).lean()

  if (!tradeDoc) {
    // Fallback to default taxonomy if DB is empty/unseeded in isolated mode
    const fallback = DEFAULT_TRADE_TAXONOMY.find(
      (t) => t.tradeId === String(primaryTrade).trim().toLowerCase() && t.isActive
    )
    if (!fallback) {
      throw createHttpError('Selected primary trade is invalid or inactive', 400)
    }
    tradeDoc = fallback
  }

  if (!Array.isArray(skills) || skills.length === 0) {
    throw createHttpError('Please select at least one structured skill', 400)
  }

  const activeSkills = (tradeDoc.skills || []).filter((s) => s.isActive !== false)
  const byId = new Map(activeSkills.map((s) => [s.skillId.toUpperCase(), s]))
  const byName = new Map(activeSkills.map((s) => [s.name.trim().toLowerCase(), s]))

  const normalizedNames = []
  const normalizedIds = []
  const seen = new Set()

  for (const raw of skills) {
    const val = typeof raw === 'string' ? raw.trim() : ''
    if (!val) continue

    const matched = byId.get(val.toUpperCase()) || byName.get(val.toLowerCase())
    if (!matched) {
      throw createHttpError(
        `Skill "${val}" is not an active skill for ${tradeDoc.label}`,
        400
      )
    }

    if (!seen.has(matched.skillId)) {
      seen.add(matched.skillId)
      normalizedIds.push(matched.skillId)
      normalizedNames.push(matched.name)
    }
  }

  if (normalizedIds.length === 0) {
    throw createHttpError('Please select at least one valid skill', 400)
  }

  return {
    primaryTrade: tradeDoc.tradeId,
    skills: normalizedNames,
    skillIds: normalizedIds,
  }
}

// Safe non-destructive migration: maps existing Worker.skills strings
// to structured skillIds without removing or overwriting existing skills.
const migrateWorkerSkillRecords = async () => {
  const taxonomy = await getActiveTaxonomy()
  const tradeSkillMap = new Map()
  for (const t of taxonomy) {
    tradeSkillMap.set(
      t.tradeId,
      new Map(t.skills.map((s) => [s.name.trim().toLowerCase(), s.skillId]))
    )
  }

  const workers = await Worker.find({})
    .select('_id primaryTrade skills skillIds')
    .lean()

  let migratedCount = 0
  let unmappedSkillsCount = 0

  for (const w of workers) {
    const skillMap = tradeSkillMap.get(w.primaryTrade)
    if (!skillMap || !Array.isArray(w.skills)) continue

    const mappedIds = []
    for (const s of w.skills) {
      const id = skillMap.get(String(s).trim().toLowerCase())
      if (id) {
        if (!mappedIds.includes(id)) mappedIds.push(id)
      } else {
        unmappedSkillsCount += 1
      }
    }

    if (mappedIds.length > 0) {
      await Worker.updateOne(
        { _id: w._id },
        { $set: { skillIds: mappedIds } }
      )
      migratedCount += 1
    }
  }

  return {
    scanned: workers.length,
    migratedCount,
    unmappedSkillsCount,
  }
}

const upsertTradeTaxonomy = async ({ tradeId, label, summary, isActive = true, skills = [] }) => {
  const normalizedTradeId = String(tradeId).trim().toLowerCase()
  const existing = await TradeTaxonomy.findOne({ tradeId: normalizedTradeId })

  if (existing) {
    existing.label = label ?? existing.label
    if (summary !== undefined) existing.summary = summary
    if (typeof isActive === 'boolean') existing.isActive = isActive
    if (Array.isArray(skills) && skills.length > 0) {
      const existingById = new Map(existing.skills.map((s) => [s.skillId, s]))
      for (const s of skills) {
        const sid = String(s.skillId).trim().toUpperCase()
        if (existingById.has(sid)) {
          const target = existingById.get(sid)
          target.name = s.name ?? target.name
          if (typeof s.isActive === 'boolean') target.isActive = s.isActive
        } else {
          existing.skills.push({
            skillId: sid,
            name: s.name,
            isActive: s.isActive !== false,
          })
        }
      }
    }
    await existing.save()
    invalidateTaxonomyCache()
    return existing
  }

  const created = await TradeTaxonomy.create({
    tradeId: normalizedTradeId,
    label,
    summary: summary || '',
    isActive,
    skills: skills.map((s) => ({
      skillId: String(s.skillId).trim().toUpperCase(),
      name: s.name,
      isActive: s.isActive !== false,
    })),
  })
  invalidateTaxonomyCache()
  return created
}

export {
  getActiveTaxonomy,
  validateWorkerTradeAndSkills,
  migrateWorkerSkillRecords,
  upsertTradeTaxonomy,
}
