import 'dotenv/config'

import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import { createInterface } from 'node:readline/promises'
import { emitKeypressEvents } from 'node:readline'
import { stdin, stdout } from 'node:process'

import connectDB from '../src/config/db.js'
import Admin from '../src/models/Admin.js'

// ============================================
// HIDDEN PASSWORD INPUT
// ============================================

const askHidden = (label) => {
  if (!stdin.isTTY || typeof stdin.setRawMode !== 'function') {
    return Promise.reject(
      new Error('Run this script directly in an interactive terminal.')
    )
  }

  emitKeypressEvents(stdin)
  stdout.write(label)
  stdin.setRawMode(true)
  stdin.resume()

  return new Promise((resolve, reject) => {
    let value = ''

    const cleanup = () => {
      stdin.off('keypress', onKeypress)
      stdin.setRawMode(false)
      stdout.write('\n')
    }

    const onKeypress = (character, key) => {
      if (key?.ctrl && key.name === 'c') {
        cleanup()
        reject(new Error('Operation cancelled.'))
        return
      }

      if (key?.name === 'return' || key?.name === 'enter') {
        cleanup()
        resolve(value)
        return
      }

      if (key?.name === 'backspace') {
        if (value.length > 0) {
          value = value.slice(0, -1)
          stdout.write('\b \b')
        }
        return
      }

      if (
        character &&
        !key?.ctrl &&
        !key?.meta &&
        character.length === 1
      ) {
        value += character
        stdout.write('*')
      }
    }

    stdin.on('keypress', onKeypress)
  })
}

// ============================================
// CREATE ADMIN ACCOUNT
// ============================================

const createAdminAccount = async () => {
  const rl = createInterface({
    input: stdin,
    output: stdout,
  })

  try {
    console.log('\n====================================')
    console.log('WORKCRED - ADMIN ACCOUNT SETUP')
    console.log('====================================\n')

    const name = (await rl.question('Admin name: ')).trim()
    const email = (await rl.question('Admin email: '))
      .trim()
      .toLowerCase()

    console.log('\nAvailable Admin roles:')
    console.log('1. SENIOR_REVIEWER')
    console.log('2. COMPLIANCE_LEAD')

    const roleChoice = (await rl.question('Select role (1 or 2): ')).trim()

    const roles = {
      '1': 'SENIOR_REVIEWER',
      '2': 'COMPLIANCE_LEAD',
    }

    const role = roles[roleChoice]

    if (name.length < 2 || name.length > 100) {
      throw new Error('Admin name must contain 2 to 100 characters.')
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('Please enter a valid email address.')
    }

    if (!role) {
      throw new Error('Invalid role selection.')
    }

    rl.close()

    const password = await askHidden('Admin password (minimum 12 characters): ')
    const confirmPassword = await askHidden('Confirm password: ')

    if (password.length < 12 || password.length > 128) {
      throw new Error('Password must contain 12 to 128 characters.')
    }

    if (password !== confirmPassword) {
      throw new Error('Passwords do not match.')
    }

    console.log('\nConnecting to WORKCRED database...')

    await connectDB()

    const existingAdmin = await Admin.findOne({ email })

    if (existingAdmin) {
      throw new Error('An Admin account with this email already exists.')
    }

    const passwordHash = await bcrypt.hash(password, 12)

    const admin = await Admin.create({
      name,
      email,
      passwordHash,
      role,
      status: 'ACTIVE',
    })

    console.log('\n====================================')
    console.log('ADMIN ACCOUNT CREATED SUCCESSFULLY')
    console.log('====================================')
    console.log(`Name: ${admin.name}`)
    console.log(`Email: ${admin.email}`)
    console.log(`Role: ${admin.role}`)
    console.log(`Status: ${admin.status}`)
    console.log('Password: [NOT DISPLAYED]')
    console.log('====================================\n')
  } finally {
    rl.close()

    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect()
    }
  }
}

createAdminAccount().catch((error) => {
  console.error('\nAdmin setup failed:', error.message)
  process.exitCode = 1
})
