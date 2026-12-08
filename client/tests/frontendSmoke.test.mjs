import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const testsDir = dirname(fileURLToPath(import.meta.url))
const clientRoot = dirname(testsDir)
const srcDir = join(clientRoot, 'src')

const collectSourceFiles = (dir) => {
  const results = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) {
      results.push(...collectSourceFiles(full))
    } else if (!entry.includes('.backup') && /\.(js|jsx)$/.test(entry)) {
      results.push(full)
    }
  }
  return results
}

test('App.jsx mounts all core WORKCRED worker, public, agency, verifier, and admin routes', () => {
  const appSource = readFileSync(join(srcDir, 'App.jsx'), 'utf8')
  const requiredRoutes = [
    '/worker/auth',
    '/worker/dashboard',
    '/worker/account/profile',
    '/worker/action-needed',
    '/worker/pass',
    '/worker/portfolio',
    '/verify/:passId',
    '/attest-work/:challengeToken',
    '/agency/login',
    '/agency/portal',
    '/verifier/login',
    '/verifier/portal',
    '/admin/login',
    'bulk-onboarding',
  ]

  for (const route of requiredRoutes) {
    assert.ok(appSource.includes(route), `Missing route ${route} in App.jsx`)
  }
})

test('all frontend pages and shared components exist and contain no backend secrets or localStorage calls', () => {
  const expectedFiles = [
    'pages/worker/Dashboard.jsx',
    'pages/worker/ProfessionalProfile.jsx',
    'pages/worker/ActionNeeded.jsx',
    'pages/worker/WorkcredPass.jsx',
    'pages/worker/WorkPortfolio.jsx',
    'pages/public/PublicVerify.jsx',
    'pages/public/WorkAttestation.jsx',
    'pages/agency/AgencyLogin.jsx',
    'pages/agency/AgencyPortal.jsx',
    'pages/verifier/VerifierLogin.jsx',
    'pages/verifier/VerifierPortal.jsx',
    'pages/admin/AdminLogin.jsx',
    'pages/admin/AdminOverview.jsx',
    'pages/admin/ReviewQueue.jsx',
    'pages/admin/ProviderDirectory.jsx',
    'pages/admin/ProviderDetails.jsx',
    'pages/admin/AuditLogs.jsx',
    'pages/admin/AdminBulkOnboarding.jsx',
    'components/BulkOnboardingPanel.jsx',
  ]

  for (const rel of expectedFiles) {
    assert.ok(existsSync(join(srcDir, rel)), `Missing frontend file src/${rel}`)
  }

  const forbiddenPattern =
    /\b(JWT_SECRET|OTP_SECRET|CLOUDINARY_API_SECRET|TWILIO_AUTH_TOKEN)\b|localStorage\.setItem\s*\([^)]*(token|aadhaar|pan|document|password)/i
  for (const file of collectSourceFiles(srcDir)) {
    const content = readFileSync(file, 'utf8')
    assert.equal(
      forbiddenPattern.test(content),
      false,
      `Forbidden secret or localStorage reference found in ${file}`
    )
  }
})
