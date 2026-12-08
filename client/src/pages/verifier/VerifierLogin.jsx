import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import api from '../../lib/api'

const VERIFIER_TOKEN_KEY = 'workcred_verifier_token'

function VerifierLogin() {
  const navigate = useNavigate()
  const [mode, setMode] = useState('login')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  const [loginForm, setLoginForm] = useState({ email: '', password: '' })
  const [regForm, setRegForm] = useState({
    orgName: '',
    orgType: 'RWA',
    city: '',
    state: '',
    contactEmail: '',
    contactPhone: '',
    adminName: '',
    adminEmail: '',
    password: '',
  })

  async function handleLogin(e) {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const res = await api.post('/verifier/login', loginForm)
      const token = res.data?.data?.token
      if (token) {
        sessionStorage.setItem(VERIFIER_TOKEN_KEY, token)
        navigate('/verifier/portal', { replace: true })
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to sign in to verifier workspace.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleRegister(e) {
    e.preventDefault()
    setError('')
    setSuccessMsg('')
    setSubmitting(true)
    try {
      const res = await api.post('/verifier/register', regForm)
      const code = res.data?.data?.org?.orgCode
      setSuccessMsg(
        `Verifier organisation registered (${code}). You can now sign in with your administrator credentials.`
      )
      setMode('login')
      setLoginForm({ email: regForm.adminEmail, password: '' })
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to register verifier organisation.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F7FAF9] text-[#172B2A]">
      <header className="border-b border-[#E1E9E6] bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#176B63] text-white">
              <ShieldCheck size={18} />
            </div>
            <div>
              <p className="text-sm font-bold">WORKCRED RWA & Gate Verifier</p>
              <p className="text-xs text-[#687B77]">
                Pass QR Verification & L2 Community Attestation
              </p>
            </div>
          </div>
          <Link to="/" className="text-xs font-semibold text-[#176B63] hover:underline">
            Home
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-lg px-4 py-10">
        <div className="rounded-2xl border border-[#E1E9E6] bg-white p-6 shadow-sm">
          <div className="flex gap-2 rounded-lg bg-[#F2F6F5] p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login')
                setError('')
              }}
              className={`flex-1 rounded-md py-2 text-xs font-semibold ${
                mode === 'login' ? 'bg-white text-[#172B2A] shadow-xs' : 'text-[#687B77]'
              }`}
            >
              Verifier Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register')
                setError('')
              }}
              className={`flex-1 rounded-md py-2 text-xs font-semibold ${
                mode === 'register' ? 'bg-white text-[#172B2A] shadow-xs' : 'text-[#687B77]'
              }`}
            >
              Register RWA / Gate
            </button>
          </div>

          {successMsg && (
            <p className="mt-4 rounded-lg bg-green-50 p-3 text-xs text-green-800">
              {successMsg}
            </p>
          )}
          {error && (
            <p className="mt-4 rounded-lg bg-red-50 p-3 text-xs text-red-700">{error}</p>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#425653]">Email</label>
                <input
                  type="email"
                  required
                  value={loginForm.email}
                  onChange={(e) => setLoginForm((p) => ({ ...p, email: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#425653]">Password</label>
                <input
                  type="password"
                  required
                  value={loginForm.password}
                  onChange={(e) => setLoginForm((p) => ({ ...p, password: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-[#176B63] py-2.5 text-sm font-semibold text-white hover:bg-[#12554E] disabled:opacity-60"
              >
                {submitting ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="mt-5 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#425653]">
                  Community / Gate Name
                </label>
                <input
                  type="text"
                  required
                  value={regForm.orgName}
                  onChange={(e) => setRegForm((p) => ({ ...p, orgName: e.target.value }))}
                  placeholder="e.g. Greenview Apartments RWA"
                  className="mt-1 w-full rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#425653]">
                  Organisation Type
                </label>
                <select
                  value={regForm.orgType}
                  onChange={(e) => setRegForm((p) => ({ ...p, orgType: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
                >
                  <option value="RWA">Resident Welfare Association (RWA)</option>
                  <option value="GATED_COMMUNITY">Gated Community</option>
                  <option value="SECURITY_GATE">Security Gate Desk</option>
                  <option value="COMMERCIAL_FACILITY">Commercial Facility</option>
                </select>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  placeholder="City"
                  value={regForm.city}
                  onChange={(e) => setRegForm((p) => ({ ...p, city: e.target.value }))}
                  className="rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="State"
                  value={regForm.state}
                  onChange={(e) => setRegForm((p) => ({ ...p, state: e.target.value }))}
                  className="rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="email"
                  required
                  placeholder="Contact Email"
                  value={regForm.contactEmail}
                  onChange={(e) => setRegForm((p) => ({ ...p, contactEmail: e.target.value }))}
                  className="rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
                />
                <input
                  type="tel"
                  required
                  placeholder="Contact Phone (+91...)"
                  value={regForm.contactPhone}
                  onChange={(e) => setRegForm((p) => ({ ...p, contactPhone: e.target.value }))}
                  className="rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
                />
              </div>
              <hr className="border-[#E1E9E6]" />
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  placeholder="Admin Name"
                  value={regForm.adminName}
                  onChange={(e) => setRegForm((p) => ({ ...p, adminName: e.target.value }))}
                  className="rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
                />
                <input
                  type="email"
                  required
                  placeholder="Admin Login Email"
                  value={regForm.adminEmail}
                  onChange={(e) => setRegForm((p) => ({ ...p, adminEmail: e.target.value }))}
                  className="rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
                />
              </div>
              <input
                type="password"
                required
                minLength={8}
                placeholder="Admin Password (min 8 characters)"
                value={regForm.password}
                onChange={(e) => setRegForm((p) => ({ ...p, password: e.target.value }))}
                className="w-full rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-[#176B63] py-2.5 text-sm font-semibold text-white hover:bg-[#12554E] disabled:opacity-60"
              >
                {submitting ? 'Registering...' : 'Register Verifier Organisation'}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  )
}

export default VerifierLogin
