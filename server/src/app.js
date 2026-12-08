
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'

import workerRoutes from './routes/worker.routes.js'
import authRoutes from './routes/auth.routes.js'
import publicPassRoutes from './routes/publicPass.routes.js'
import adminRoutes from './routes/admin.routes.js'

import errorMiddleware from './middleware/error.middleware.js'

const app = express()

// Security headers
app.use(helmet())

// Frontend communication
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true,
}))

// Request parsing
app.use(express.json({ limit: '1mb' }))
app.use(cookieParser())

// Health check
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'WORKCRED API is running',
  })
})

// Authentication routes
app.use('/api/auth', authRoutes)

// Worker routes
app.use('/api/workers', workerRoutes)
// Public WORKCRED Pass verification routes
app.use('/api/public/passes', publicPassRoutes)

// Admin authentication and protected routes
app.use('/api/admin', adminRoutes)

// Centralized error handling
app.use(errorMiddleware)

export default app
