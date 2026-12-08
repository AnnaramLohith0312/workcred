
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ShieldCheck,
  Eye,
  EyeOff,
  LoaderCircle,
  ArrowRight,
  LockKeyhole,
} from 'lucide-react'
import api from '../../lib/api'

function AdminLogin() {
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')

    if (!email.trim() || !password) {
      setError('Please enter your email address and password.')
      return
    }

    try {
      setLoading(true)

      const response = await api.post('/admin/login', {
        email: email.trim().toLowerCase(),
        password,
      })

      const { token, admin } = response.data?.data || {}

      if (!token || !admin) {
        throw new Error('The server returned an incomplete login response.')
      }

      sessionStorage.setItem('workcred_admin_access_token', token)
      sessionStorage.setItem(
        'workcred_admin_profile',
        JSON.stringify(admin),
      )

      navigate('/admin/overview', { replace: true })
    } catch (requestError) {
      const message =
        requestError.response?.data?.message ||
        requestError.message ||
        'Unable to sign in. Please try again.'

      setError(message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-[#F4F7F6] px-5 py-10">
      <section className="w-full max-w-[448px] rounded-2xl border border-[#E1E9E6] bg-white p-7 shadow-[0_12px_40px_rgba(18,59,58,0.06)] sm:p-9">

        {/* Brand */}
        <div className="mb-9 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#123B3A] text-white">
            <ShieldCheck size={27} strokeWidth={1.8} />
          </div>

          <h1 className="text-xl font-bold tracking-tight text-[#123B3A]">
            WORKCRED
          </h1>

          <p className="mt-1 text-xs font-medium tracking-wide text-[#687B77]">
            OPERATIONS CONSOLE
          </p>
        </div>

        {/* Heading */}
        <div className="mb-7">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#E1E9E6] bg-[#F4F7F6] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#425653]">
            <LockKeyhole size={13} />
            Restricted Access
          </div>

          <h2 className="text-2xl font-semibold tracking-tight text-[#172B2A]">
            Reviewer Sign In
          </h2>

          <p className="mt-2 text-sm leading-6 text-[#687B77]">
            Authorised operations staff only. All verification decisions
            are recorded in the audit log.
          </p>
        </div>

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="admin-email"
              className="mb-2 block text-sm font-semibold text-[#425653]"
            >
              Work email address
            </label>

            <input
              id="admin-email"
              type="email"
              autoComplete="username"
              placeholder="name@company.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              disabled={loading}
              className="h-12 w-full rounded-lg border border-[#C9D6D2] bg-white px-4 text-sm text-[#172B2A] outline-none transition placeholder:text-[#9AA9A5] focus:border-[#21877B] focus:ring-4 focus:ring-[#21877B]/10 disabled:opacity-60"
            />
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label
                htmlFor="admin-password"
                className="text-sm font-semibold text-[#425653]"
              >
                Password
              </label>
            </div>

            <div className="relative">
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                disabled={loading}
                className="h-12 w-full rounded-lg border border-[#C9D6D2] bg-white px-4 pr-12 text-sm text-[#172B2A] outline-none transition placeholder:text-[#9AA9A5] focus:border-[#21877B] focus:ring-4 focus:ring-[#21877B]/10 disabled:opacity-60"
              />

              <button
                type="button"
                onClick={() => setShowPassword((current) => !current)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-[#687B77] transition hover:bg-[#F4F7F6] hover:text-[#123B3A]"
              >
                {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm leading-5 text-[#B42318]"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#176B63] px-5 text-sm font-semibold text-white transition hover:bg-[#123B3A] disabled:cursor-not-allowed disabled:opacity-70"
          >
            {loading ? (
              <>
                <LoaderCircle size={18} className="animate-spin" />
                Signing in...
              </>
            ) : (
              <>
                Sign In to Console
                <ArrowRight size={17} />
              </>
            )}
          </button>
        </form>

        {/* Worker Portal Link */}
        <div className="mt-8 border-t border-[#E1E9E6] pt-6 text-center">
          <p className="text-sm text-[#687B77]">
            Looking for worker onboarding?
          </p>

          <Link
            to="/"
            className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-[#176B63] transition hover:text-[#123B3A] hover:underline"
          >
            Open Worker Portal
            <ArrowRight size={14} />
          </Link>
        </div>

        <p className="mt-7 text-center text-[11px] text-[#9AA9A5]">
          WORKCRED Operations · Secure Administrative Access
        </p>
      </section>
    </main>
  )
}

export default AdminLogin
