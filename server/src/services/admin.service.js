import bcrypt from 'bcryptjs'
import Admin from '../models/Admin.js'

// ============================================
// ADMIN AUTHENTICATION SERVICE
// ============================================

const authenticateAdmin = async (email, password) => {

  // Find Admin and explicitly retrieve password hash.
  const admin = await Admin.findOne({
    email: email.toLowerCase().trim(),
  }).select('+passwordHash')

  // Generic error prevents revealing whether an email exists.
  if (!admin) {
    const error = new Error('Invalid email or password')
    error.statusCode = 401
    throw error
  }

  // Verify submitted password against bcrypt hash.
  const passwordMatches = await bcrypt.compare(
    password,
    admin.passwordHash
  )

  if (!passwordMatches) {
    const error = new Error('Invalid email or password')
    error.statusCode = 401
    throw error
  }

  // Prevent suspended accounts from logging in.
  if (admin.status !== 'ACTIVE') {
    const error = new Error('Admin account is unavailable')
    error.statusCode = 403
    throw error
  }

  // Update successful login timestamp.
  admin.lastLoginAt = new Date()
  await admin.save()

  // Return only safe Admin information.
  return {
    id: admin._id.toString(),
    name: admin.name,
    email: admin.email,
    role: admin.role,
    status: admin.status,
    lastLoginAt: admin.lastLoginAt,
  }
}

export {
  authenticateAdmin,
}
