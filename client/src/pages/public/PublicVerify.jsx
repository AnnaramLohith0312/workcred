import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  BadgeCheck,
  CalendarDays,
  Clock3,
  Search,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import api from '../../lib/api'

const TIER_LABELS = {
  TIER_0: 'Tier 0 — Registered Profile',
  TIER_1: 'Tier 1 — ID & Document Verified',
  TIER_2: 'Tier 2 — Verified Pro',
  TIER_3: 'Tier 3 — High-Trust',
}

function formatDate(value) {
  if (!value) return 'Not available'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Not available'
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function PublicVerify() {
  const { passId: routePassId } = useParams()
  const navigate = useNavigate()

  const [lookupId, setLookupId] = useState(routePassId || '')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(Boolean(routePassId))
  const [error, setError] = useState('')

  const verifyPass = useCallback(async (idToVerify) => {
    const cleanId = String(idToVerify || '').trim()
    if (!cleanId) {
      setResult(null)
      setError('')
      return
    }

    try {
      setLoading(true)
      setError('')
      const response = await api.get(`/public/passes/${encodeURIComponent(cleanId)}`)
      setResult(response.data?.data || null)
    } catch (err) {
      setResult(null)
      setError(
        err.response?.data?.message ||
          'No publicly verifiable WORKCRED Pass was found for this ID.'
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (routePassId) {
      setLookupId(routePassId)
      verifyPass(routePassId)
    } else {
      setResult(null)
      setError('')
      setLoading(false)
    }
  }, [routePassId, verifyPass])

  const handleSubmit = (e) => {
    e.preventDefault()
    const clean = lookupId.trim()
    if (!clean) return
    navigate(`/verify/${encodeURIComponent(clean)}`)
  }

  const status = result?.status

  return (
    <div className="min-h-screen bg-[#F4F7F6] text-[#172B2A]">
      <header className="border-b border-[#E1E9E6] bg-white px-5 py-4">
        <div className="mx-auto flex max-w-3xl items-center justify-between">
          <Link to="/" className="flex items-center gap-2 text-base font-bold text-[#123B3A]">
            <ShieldCheck size={22} className="text-[#176B63]" />
            WORKCRED Verify
          </Link>

          <span className="rounded-full bg-[#E5F3F0] px-3 py-1 text-xs font-semibold text-[#176B63]">
            Public Credential Check
          </span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-5 py-8">
        <section className="rounded-xl border border-[#E1E9E6] bg-white p-6">
          <h1 className="text-xl font-bold text-[#123B3A]">
            Verify a WORKCRED Pass
          </h1>
          <p className="mt-1 text-sm text-[#425653]">
            Enter a WORKCRED Pass ID (e.g. WCP-2026-...) or scan a worker&apos;s QR code to check current verification status.
          </p>

          <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3 sm:flex-row">
            <label htmlFor="pass-id-input" className="sr-only">
              WORKCRED Pass ID
            </label>
            <div className="relative flex-1">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#687B77]"
              />
              <input
                id="pass-id-input"
                type="text"
                value={lookupId}
                onChange={(e) => setLookupId(e.target.value)}
                placeholder="Enter Pass ID (e.g. WCP-2026-AABBCCDDEEFF)"
                className="min-h-11 w-full rounded-lg border border-[#C9D6D2] pl-9 pr-3 text-sm outline-none focus:border-[#176B63]"
              />
            </div>

            <button
              type="submit"
              disabled={!lookupId.trim() || loading}
              className="min-h-11 rounded-lg bg-[#176B63] px-5 text-sm font-semibold text-white hover:bg-[#123B3A] disabled:opacity-50"
            >
              {loading ? 'Verifying…' : 'Verify Pass'}
            </button>
          </form>
        </section>

        {loading && (
          <section className="rounded-xl border border-[#E1E9E6] bg-white p-8 text-center">
            <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-[#D5E6E1] border-t-[#176B63]" />
            <p className="mt-3 text-sm text-[#425653]">
              Checking WORKCRED Pass registry…
            </p>
          </section>
        )}

        {!loading && error && (
          <section
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-6"
          >
            <div className="flex items-start gap-3">
              <ShieldAlert size={22} className="mt-0.5 shrink-0 text-red-600" />
              <div>
                <h2 className="text-base font-bold text-red-900">
                  Pass Not Found or Unavailable
                </h2>
                <p className="mt-1 text-sm text-red-800">{error}</p>
              </div>
            </div>
          </section>
        )}

        {!loading && result && (
          <section className="rounded-xl border border-[#E1E9E6] bg-white p-6">
            {status === 'ACTIVE' && (
              <div className="flex items-start gap-3 rounded-lg border border-[#B7DFD5] bg-[#E5F3F0] p-4">
                <BadgeCheck size={24} className="mt-0.5 shrink-0 text-[#176B63]" />
                <div>
                  <h2 className="text-base font-bold text-[#123B3A]">
                    ACTIVE WORKCRED PASS
                  </h2>
                  <p className="mt-1 text-sm text-[#425653]">
                    This Pass is currently active and verified by WORKCRED.
                  </p>
                </div>
              </div>
            )}

            {status === 'EXPIRED' && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4"
              >
                <AlertTriangle size={24} className="mt-0.5 shrink-0 text-amber-700" />
                <div>
                  <h2 className="text-base font-bold text-amber-900">
                    EXPIRED WORKCRED PASS
                  </h2>
                  <p className="mt-1 text-sm text-amber-800">
                    Warning: This Pass has expired and is no longer valid for current work verification.
                  </p>
                </div>
              </div>
            )}

            {status === 'SUSPENDED' && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4"
              >
                <AlertTriangle size={24} className="mt-0.5 shrink-0 text-amber-700" />
                <div>
                  <h2 className="text-base font-bold text-amber-900">
                    SUSPENDED WORKCRED PASS
                  </h2>
                  <p className="mt-1 text-sm text-amber-800">
                    Warning: This Pass is temporarily suspended. Profile details are withheld during suspension.
                  </p>
                </div>
              </div>
            )}

            {status === 'REVOKED' && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-lg border border-red-300 bg-red-50 p-4"
              >
                <XCircle size={24} className="mt-0.5 shrink-0 text-red-700" />
                <div>
                  <h2 className="text-base font-bold text-red-900">
                    REVOKED WORKCRED PASS
                  </h2>
                  <p className="mt-1 text-sm text-red-800">
                    Warning: This Pass has been revoked and must not be accepted for verification.
                  </p>
                </div>
              </div>
            )}

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <p className="text-xs text-[#687B77]">Pass ID</p>
                <p className="mt-1 font-mono text-sm font-bold text-[#123B3A]">
                  {result.passId}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#687B77]">Checked at</p>
                <p className="mt-1 text-sm text-[#425653]">
                  {formatDate(result.checkedAt)}
                </p>
              </div>
            </div>

            {result.profile && (
              <div className="mt-5 space-y-4 border-t border-[#E1E9E6] pt-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-[#687B77]">Professional Name</p>
                    <p className="mt-1 text-base font-bold text-[#172B2A]">
                      {result.profile.fullName}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-[#687B77]">Verification Tier</p>
                    <p className="mt-1 text-sm font-semibold text-[#176B63]">
                      {TIER_LABELS[result.profile.verificationTier] || result.profile.verificationTier}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-[#687B77]">Primary Trade</p>
                    <p className="mt-1 text-sm font-semibold capitalize text-[#172B2A]">
                      {result.profile.primaryTrade || 'Not specified'}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-[#687B77]">Experience</p>
                    <p className="mt-1 text-sm font-semibold text-[#172B2A]">
                      {typeof result.profile.yearsOfExperience === 'number'
                        ? `${result.profile.yearsOfExperience} years`
                        : 'Not specified'}
                    </p>
                  </div>

                  <div className="flex items-start gap-2">
                    <CalendarDays size={16} className="mt-0.5 text-[#176B63]" />
                    <div>
                      <p className="text-xs text-[#687B77]">Issued</p>
                      <p className="text-sm font-medium">{formatDate(result.issuedAt)}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2">
                    <Clock3 size={16} className="mt-0.5 text-[#176B63]" />
                    <div>
                      <p className="text-xs text-[#687B77]">Valid until</p>
                      <p className="text-sm font-medium">{formatDate(result.expiresAt)}</p>
                    </div>
                  </div>
                </div>

                {result.profile.skills?.length > 0 && (
                  <div>
                    <p className="text-xs text-[#687B77]">Recorded Skills</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {result.profile.skills.map((skill) => (
                        <span
                          key={skill}
                          className="rounded-full bg-[#E5F3F0] px-2.5 py-0.5 text-xs font-medium text-[#123B3A]"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <p className="mt-5 border-t border-[#E1E9E6] pt-4 text-xs leading-5 text-[#687B77]">
              Privacy notice: Private identity documents, Aadhaar/PAN numbers, phone numbers, and permanent addresses are never exposed on public verification pages.
            </p>
          </section>
        )}
      </main>
    </div>
  )
}

export default PublicVerify
