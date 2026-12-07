
import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  Clock3,
  ExternalLink,
  Lock,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import api from '../../lib/api'

const ACCESS_TOKEN_KEY = 'workcred_access_token'

function getPassStatus(worker) {
  return worker?.passStatus || 'NOT_ISSUED'
}

function getTierLabel(tier) {
  const labels = {
    TIER_0: 'Tier 0 — Registered Profile',
    TIER_1: 'Tier 1 — Identity & Document Reviewed',
    TIER_2: 'Tier 2 — Additional Verification',
    TIER_3: 'Tier 3 — Enhanced Verification',
  }

  return labels[tier] || 'Verification tier unavailable'
}

function StatusBadge({ status }) {
  const styles = {
    ACTIVE: 'bg-green-100 text-green-800',
    EXPIRED: 'bg-amber-100 text-amber-800',
    SUSPENDED: 'bg-amber-100 text-amber-800',
    REVOKED: 'bg-red-100 text-red-800',
    NOT_ISSUED: 'bg-gray-100 text-gray-700',
  }

  const labels = {
    ACTIVE: 'Active Pass',
    EXPIRED: 'Expired',
    SUSPENDED: 'Suspended',
    REVOKED: 'Revoked',
    NOT_ISSUED: 'Not Issued',
  }

  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1.5 text-xs font-semibold ${
        styles[status] || styles.NOT_ISSUED
      }`}
    >
      {labels[status] || 'Status Unavailable'}
    </span>
  )
}

function WorkcredPass() {
  const [worker, setWorker] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function fetchWorker() {
      const token = sessionStorage.getItem(ACCESS_TOKEN_KEY)

      if (!token) {
        setError('Your worker session could not be found. Please log in again.')
        setLoading(false)
        return
      }

      try {
        const response = await api.get('/workers/me', {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })

        const workerData =
          response.data?.worker || response.data?.data || response.data

        setWorker(workerData)
      } catch (err) {
        setError(
          err.response?.data?.message ||
          'Unable to load your WORKCRED Pass information.'
        )
      } finally {
        setLoading(false)
      }
    }

    fetchWorker()
  }, [])

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F4F7F6]">
        <p className="text-sm text-[#425653]">
          Loading your WORKCRED Pass...
        </p>
      </main>
    )
  }

  if (error) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F4F7F6] px-5">
        <section className="w-full max-w-md rounded-xl border border-[#E1E9E6] bg-white p-6">
          <ShieldAlert size={32} className="text-red-600" />
          <h1 className="mt-4 text-xl font-bold text-[#172B2A]">
            Unable to load Pass
          </h1>
          <p className="mt-2 text-sm text-[#425653]">{error}</p>
          <Link
            to="/worker/dashboard"
            className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#176B63]"
          >
            <ArrowLeft size={16} /> Return to Dashboard
          </Link>
        </section>
      </main>
    )
  }

  const passStatus = getPassStatus(worker)
  const applicationStatus = worker?.applicationStatus || 'UNKNOWN'
  const isActive = passStatus === 'ACTIVE'
  const isRevoked = passStatus === 'REVOKED'
  const isExpired = passStatus === 'EXPIRED'
  const isSuspended = passStatus === 'SUSPENDED'
  const isActionNeeded = applicationStatus === 'ACTION_NEEDED'
  const isRejected = applicationStatus === 'REJECTED'

  const workerName = worker?.fullName || 'Worker'
  const trade = worker?.primaryTrade || 'Trade information unavailable'
  const locality = worker?.workingLocality || 'Locality unavailable'
  const passId = worker?.passId || null
  const tier = worker?.verificationTier || 'TIER_0'

  const heading = isActive
    ? 'Your WORKCRED Pass is Active'
    : isRevoked
      ? 'WORKCRED Pass Revoked'
      : isExpired
        ? 'WORKCRED Pass Expired'
        : isSuspended
          ? 'WORKCRED Pass Suspended'
          : isActionNeeded
            ? 'Pass locked — Correction needed'
            : isRejected
              ? 'Pass not issued — Application rejected'
              : 'Your WORKCRED Pass is not yet issued'

  const description = isActive
    ? 'Your Pass is available based on the verification status recorded by WORKCRED.'
    : isRevoked
      ? 'This Pass is no longer active and must not be used for verification.'
      : isExpired
        ? 'This Pass has expired and is not currently valid.'
        : isSuspended
          ? 'This Pass is temporarily unavailable for verification.'
          : isActionNeeded
            ? 'Your application requires an additional correction before a Pass can be issued.'
            : isRejected
              ? 'Your application was not approved. No active WORKCRED Pass is available.'
              : 'Your onboarding application is awaiting the required review and approval.'

  return (
    <div className="min-h-screen bg-[#F4F7F6] text-[#172B2A]">
      <header className="sticky top-0 z-20 border-b border-[#E1E9E6] bg-white px-5 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <Link
            to="/worker/dashboard"
            className="flex items-center gap-2 text-sm font-semibold text-[#123B3A]"
          >
            <ShieldCheck size={23} />
            WORKCRED
          </Link>

          <Link
            to="/worker/dashboard"
            className="text-sm font-medium text-[#176B63]"
          >
            Dashboard
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-5 py-8 pb-12">
        <section className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#176B63]">
              Worker Pass Wallet
            </p>
            <h1 className="mt-2 text-2xl font-bold">
              WORKCRED Pass
            </h1>
            <p className="mt-2 text-sm text-[#687B77]">
              Portable professional identity and verification record.
            </p>
          </div>

          <StatusBadge status={passStatus} />
        </section>

        <section className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <article className="flex flex-col gap-5 rounded-xl border border-[#E1E9E6] bg-white p-6 lg:col-span-7">
            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#E5F3F0] text-[#176B63]">
                {isActive ? (
                  <BadgeCheck size={27} />
                ) : isRevoked ? (
                  <XCircle size={27} />
                ) : (
                  <Lock size={25} />
                )}
              </div>

              <div>
                <h2 className="text-lg font-bold">{heading}</h2>
                <p className="mt-2 text-sm leading-6 text-[#425653]">
                  {description}
                </p>
              </div>
            </div>

            {isActive && passId ? (
              <div className="rounded-lg border border-[#D7E9E5] bg-[#E5F3F0] p-5">
                <div className="flex items-center gap-2 text-[#176B63]">
                  <CheckCircle2 size={19} />
                  <span className="text-sm font-bold">
                    WORKCRED Pass issued
                  </span>
                </div>

                <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-[#425653]">
                  Pass ID
                </p>

                <p className="mt-1 break-all text-lg font-bold tracking-wide">
                  {passId}
                </p>

                <p className="mt-4 text-sm font-semibold text-[#123B3A]">
                  {getTierLabel(tier)}
                </p>

                <p className="mt-2 text-xs text-[#425653]">
                  QR-based public verification will be enabled when the
                  public verification endpoint is available.
                </p>
              </div>
            ) : (
              <div className="rounded-lg border border-[#E1E9E6] bg-[#F4F7F6] p-5">
                <div className="flex items-center gap-2">
                  <Lock size={18} className="text-[#687B77]" />
                  <span className="text-sm font-bold">
                    No QR code issued
                  </span>
                </div>

                <p className="mt-2 text-sm leading-6 text-[#425653]">
                  A shareable verification QR will only be displayed after
                  WORKCRED officially issues a Pass.
                </p>
              </div>
            )}

            <div className="border-t border-[#E1E9E6] pt-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#687B77]">
                Worker information
              </p>

              <h3 className="mt-3 text-lg font-bold">{workerName}</h3>

              <p className="mt-1 text-sm text-[#425653]">
                {trade} · {locality}
              </p>

              <p className="mt-3 text-sm font-semibold text-[#176B63]">
                {getTierLabel(tier)}
              </p>
            </div>
          </article>

          <aside className="flex flex-col gap-4 lg:col-span-5">
            <section className="rounded-xl border border-[#E1E9E6] bg-white p-5">
              <h2 className="font-bold">Pass information</h2>

              <div className="mt-4 flex items-start gap-3">
                <CalendarDays size={19} className="mt-0.5 text-[#176B63]" />
                <div>
                  <p className="text-xs text-[#687B77]">
                    Issue date
                  </p>
                  <p className="mt-1 text-sm font-semibold">
                    {worker?.issuedAt || 'Not available'}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-start gap-3">
                <Clock3 size={19} className="mt-0.5 text-[#176B63]" />
                <div>
                  <p className="text-xs text-[#687B77]">
                    Expiry date
                  </p>
                  <p className="mt-1 text-sm font-semibold">
                    {worker?.expiresAt || 'Not available'}
                  </p>
                </div>
              </div>
            </section>

            <section className="rounded-xl border border-[#E1E9E6] bg-white p-5">
              <h2 className="font-bold">What this Pass represents</h2>

              <p className="mt-3 text-sm leading-6 text-[#425653]">
                A WORKCRED Pass is a portable professional identity record.
                It communicates only the verification information that
                WORKCRED has actually confirmed.
              </p>

              <div className="mt-4 rounded-lg border border-[#D7E9E5] bg-[#E5F3F0] p-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#123B3A]">
                  <ShieldCheck size={17} />
                  Privacy protection
                </div>

                <p className="mt-2 text-xs leading-5 text-[#425653]">
                  Private identity documents, full document numbers,
                  permanent addresses and private contact information
                  are not displayed on this screen.
                </p>
              </div>
            </section>

            <section className="rounded-xl border border-[#E1E9E6] bg-white p-5">
              <h2 className="font-bold">Application status</h2>

              <p className="mt-3 text-sm text-[#425653]">
                {applicationStatus.replaceAll('_', ' ')}
              </p>

              {isActionNeeded && (
                <Link
                  to="/worker/action-needed"
                  className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#176B63] px-4 text-sm font-semibold text-white"
                >
                  Review correction <ArrowRight size={16} />
                </Link>
              )}

              <Link
                to="/worker/dashboard"
                className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#176B63]"
              >
                <ArrowLeft size={16} /> Return to Dashboard
              </Link>
            </section>
          </aside>
        </section>

        <p className="text-center text-xs leading-5 text-[#687B77]">
          WORKCRED displays Pass information according to the latest
          available application and verification records.
        </p>
      </main>
    </div>
  )
}

export default WorkcredPass
