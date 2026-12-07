
import mongoose from 'mongoose'

const connectDB = async () => {
  try {
    const mongoURI = process.env.MONGODB_URI

    // Check whether the connection string exists.
    if (!mongoURI) {
      throw new Error(
        'MONGODB_URI is missing from the environment variables'
      )
    }

    // Establish connection with MongoDB Atlas.
    const connection = await mongoose.connect(mongoURI, {
      serverSelectionTimeoutMS: 10000,
    })

    console.log('-----------------------------------')
    console.log('WORKCRED DATABASE CONNECTED')
    console.log(`Host: ${connection.connection.host}`)
    console.log(`Database: ${connection.connection.name}`)
    console.log('-----------------------------------')

    return connection
  } catch (error) {
    console.error('MongoDB connection failed:', error.message)
    throw error
  }
}

export default connectDB
