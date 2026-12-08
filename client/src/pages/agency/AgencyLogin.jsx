import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Building2, ShieldCheck } from 'lucide-react'
import api from '../../lib/api'

const AGENCY_TOKEN_KEY = 'workcred_agency_token'

function AgencyLogin() {
  const navigate = useNavigate()
  const [mode, setMode] = useState('login')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  const [loginForm, setLoginForm] = useState({ email: '', password: '' })
  const [regForm, setRegForm] = useState({
    legalName: '',
    displayName: '',
    registrationType: 'GSTIN',
    registrationNumber: '',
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
      const res = await api.post('/agency/login', loginForm)
      const token = res.data?.data?.token
      if (token) {
        sessionStorage.setItem(AGENCY_TOKEN_KEY, token)
        navigate('/agency/portal', { replace: true })
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to sign in to agency portal.')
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
      const res = await api.post('/agency/register', regForm)
      const code = res.data?.data?.agency?.agencyCode
      setSuccessMsg(
        `Agency registered (${code}) with status PENDING_VERIFICATION. Once verified by WORKCRED Compliance, you can link workers and attest L3 records.`
      )
      setMode('login')
      setLoginForm({ email: regForm.adminEmail, password: '' })
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to register agency.')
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
              <Building2 size={18} />
            </div>
            <div>
              <p className="text-sm font-bold">WORKCRED Agency Portal</p>
              <p className="text-xs text-[#687B77]">L3 Agency-Verified Work Records</p>
            </div>
          </div>
          <Link to="/" className="text-xs font-semibold text-[#176B63] hover:underline">
            Worker Home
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
              Agency Sign In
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
              Register Agency
            </button>
          </div>

          {successMsg && (
            <div className="mt-4 flex items-start gap-2 rounded-lg bg-green-50 p-3 text-xs text-green-800">
              <ShieldCheck size={16} className="mt-0.5 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {error && (
            <p className="mt-4 rounded-lg bg-red-50 p-3 text-xs text-red-700">{error}</p>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#425653]">
                  Agency User Email
                </label>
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
                {submitting ? 'Signing in...' : 'Sign In to Agency Portal'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="mt-5 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#425653]">Legal Name</label>
                  <input
                    type="text"
                    required
                    value={regForm.legalName}
                    onChange={(e) => setRegForm((p) => ({ ...p, legalName: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#425653]">Display Name</label>
                  <input
                    type="text"
                    required
                    value={regForm.displayName}
                    onChange={(e) => setRegForm((p) => ({ ...p, displayName: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#425653]">
                    Registration Type
                  </label>
                  <select
                    value={regForm.registrationType}
                    onChange={(e) =>
                      setRegForm((p) => ({ ...p, registrationType: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
                  >
                    <option value="GSTIN">GSTIN</option>
                    <option value="CIN">CIN</option>
                    <option value="MSME">MSME / Udyam</option>
                    <option value="SHOP_ACT">Shop & Establishment</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#425653]">
                    Registration Number
                  </label>
                  <input
                    type="text"
                    required
                    value={regForm.registrationNumber}
                    onChange={(e) =>
                      setRegForm((p) => ({ ...p, registrationNumber: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#425653]">City</label>
                  <input
                    type="text"
                    required
                    value={regForm.city}
                    onChange={(e) => setRegForm((p) => ({ ...p, city: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#425653]">State</label>
                  <input
                    type="text"
                    required
                    value={regForm.state}
                    onChange={(e) => setRegForm((p) => ({ ...p, state: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#425653]">
                    Contact Email
                  </label>
                  <input
                    type="email"
                    required
                    value={regForm.contactEmail}
                    onChange={(e) => setRegForm((p) => ({ ...p, contactEmail: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#425653]">
                    Contact Phone
                  </label>
                  <input
                    type="tel"
                    required
                    value={regForm.contactPhone}
                    onChange={(e) => setRegForm((p) => ({ ...p, contactPhone: e.target.value }))}
                    placeholder="+919876543210"
                    className="mt-1 w-full rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <hr className="border-[#E1E9E6]" />

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#425653]">
                    Admin Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={regForm.adminName}
                    onChange={(e) => setRegForm((p) => ({ ...p, adminName: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#425653]">
                    Admin Login Email
                  </label>
                  <input
                    type="email"
                    required
                    value={regForm.adminEmail}
                    onChange={(e) => setRegForm((p) => ({ ...p, adminEmail: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#425653]">
                  Admin Password (min 8 characters)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={regForm.password}
                  onChange={(e) => setRegForm((p) => ({ ...p, password: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-[#176B63] py-2.5 text-sm font-semibold text-white hover:bg-[#12554E] disabled:opacity-60"
              >
                {submitting ? 'Registering...' : 'Submit Agency Registration'}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  )
}

export default AgencyLogin
