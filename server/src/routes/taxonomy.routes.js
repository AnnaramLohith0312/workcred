import express from 'express'
import { getActiveTaxonomy } from '../services/taxonomy.service.js'

const router = express.Router()

router.get('/', async (req, res, next) => {
  try {
    const trades = await getActiveTaxonomy()
    return res.status(200).json({
      success: true,
      message: 'Trade and skill taxonomy retrieved successfully',
      data: { trades },
    })
  } catch (error) {
    next(error)
  }
})

export default router
