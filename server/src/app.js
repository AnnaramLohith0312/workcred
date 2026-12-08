
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import mongoose from 'mongoose'

import workerRoutes from './routes/worker.routes.js'
import authRoutes from './routes/auth.routes.js'
import publicPassRoutes from './routes/publicPass.routes.js'
import publicWorkAttestationRoutes from './routes/publicWorkAttestation.routes.js'
import adminRoutes from './routes/admin.routes.js'
import taxonomyRoutes from './routes/taxonomy.routes.js'
import agencyRoutes from './routes/agency.routes.js'
import verifierRoutes from './routes/verifier.routes.js'

import errorMiddleware from './middleware/error.middleware.js'

const app = express()

// Trust first reverse-proxy hop in production (Render, Railway, Cloud Run, Nginx).
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1)
}

// Security headers
app.use(helmet())

// Strict CORS allowlist
const allowedOrigins = (
  process.env.CORS_ALLOWED_ORIGINS ||
  process.env.CLIENT_URL ||
  'http://localhost:5173'
)
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow non-browser / same-origin health checks without an Origin header.
      if (!origin) return callback(null, true)
      if (allowedOrigins.includes(origin)) {
        return callback(null, true)
      }
      const err = new Error('Origin not allowed by CORS policy')
      err.statusCode = 403
      return callback(err)
    },
    credentials: true,
  })
)

// Request parsing
app.use(express.json({ limit: '1mb' }))
app.use(cookieParser())

// Health check
app.get('/api/health', (req, res) => {
  const dbConnected = mongoose.connection.readyState === 1
  res.status(200).json({
    success: true,
    message: 'WORKCRED API is running',
    uptimeSeconds: Math.floor(process.uptime()),
    database: dbConnected ? 'connected' : 'disconnected',
  })
})

// Authentication routes
app.use('/api/auth', authRoutes)

// Worker routes
app.use('/api/workers', workerRoutes)
// Public WORKCRED Pass verification routes
app.use('/api/public/passes', publicPassRoutes)

// Public L2 Work-Log Attestation routes
app.use('/api/public/work-attestations', publicWorkAttestationRoutes)

// Structured trade & skill taxonomy
app.use('/api/taxonomy', taxonomyRoutes)

// Agency registration, roster, and L3 attestation routes
app.use('/api/agency', agencyRoutes)

// RWA / Gate Verifier Workspace routes
app.use('/api/verifier', verifierRoutes)

// Admin authentication and protected routes
app.use('/api/admin', adminRoutes)

// Centralized error handling
app.use(errorMiddleware)

export default app
