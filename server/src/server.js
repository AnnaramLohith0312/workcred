import 'dotenv/config'
import mongoose from 'mongoose'
import app from './app.js'
import connectDB from './config/db.js'

const PORT = process.env.PORT || 5000

const validateRequiredProductionEnv = () => {
  if (process.env.NODE_ENV !== 'production') return

  const requiredVars = [
    'MONGODB_URI',
    'JWT_SECRET',
    'OTP_SECRET',
    'CLOUDINARY_CLOUD_NAME',
    'CLOUDINARY_API_KEY',
    'CLOUDINARY_API_SECRET',
  ]

  const missing = requiredVars.filter((name) => !process.env[name])
  if (missing.length > 0) {
    throw new Error(
      `Missing required production environment variables: ${missing.join(', ')}`
    )
  }

  if (!process.env.CLIENT_URL && !process.env.CORS_ALLOWED_ORIGINS) {
    throw new Error(
      'Production CORS allowlist (CLIENT_URL or CORS_ALLOWED_ORIGINS) must be configured'
    )
  }
}

let server = null
let shuttingDown = false

const gracefulShutdown = async (signal) => {
  if (shuttingDown) return
  shuttingDown = true
  console.log(`Received ${signal}. Starting graceful shutdown...`)

  try {
    if (server) {
      await new Promise((resolve) => server.close(resolve))
    }
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close()
    }
    console.log('WORKCRED server and database connections closed cleanly.')
    process.exit(0)
  } catch (error) {
    console.error('Error during graceful shutdown:', error.message)
    process.exit(1)
  }
}

const startServer = async () => {
  try {
    validateRequiredProductionEnv()

    // Connect to MongoDB before accepting API requests.
    await connectDB()

    // Start Express only after successful database connection.
    server = app.listen(PORT, () => {
      console.log(`WORKCRED API running on port ${PORT}`)
    })

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'))
    process.on('SIGINT', () => gracefulShutdown('SIGINT'))
  } catch (error) {
    console.error('WORKCRED server startup failed:', error.message)
    process.exit(1)
  }
}

startServer()
