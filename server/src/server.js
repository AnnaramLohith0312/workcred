
import 'dotenv/config'
import app from './app.js'
import connectDB from './config/db.js'

const PORT = process.env.PORT || 5000

const startServer = async () => {
  try {
    // Connect to MongoDB before accepting API requests.
    await connectDB()

    // Start Express only after successful database connection.
    app.listen(PORT, () => {
      console.log(`WORKCRED API running at http://localhost:${PORT}`)
    })
  } catch (error) {
    console.error('WORKCRED server startup failed:', error.message)
    process.exit(1)
  }
}

startServer()
