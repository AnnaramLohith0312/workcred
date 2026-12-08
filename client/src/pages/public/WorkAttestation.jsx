import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  Clock,
  Lock,
  MapPin,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import api from '../../lib/api'

function formatDate(value) {
  if (!value) return 'Not available'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return 'Not available'
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function formatDateTime(value) {
  if (!value) return 'Not available'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return 'Not available'
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function WorkAttestation() {
  const { challengeToken } = useParams()

  const [challenge, setChallenge] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const [otp, setOtp] = useState('')
  const [outcome, setOutcome] = useState('ATTESTED')
  const [remarks, setRemarks] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [verifiedResult, setVerifiedResult] = useState(null)

  const loadChallenge = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      const res = await api.get(`/public/work-attestations/${challengeToken}`)
      setChallenge(res.data?.data?.challenge || null)
    } catch (err) {
      setLoadError(
        err.response?.data?.message || 'Unable to load this work attestation request.'
      )
    } finally {
      setLoading(false)
    }
  }, [challengeToken])

  useEffect(() => {
    loadChallenge()
  }, [loadChallenge])

  async function handleSubmit(e) {
    e.preventDefault()
    setSubmitError('')

    if (!/^\d{6}$/.test(otp.trim())) {
      setSubmitError('Please enter the 6-digit OTP sent to your mobile number.')
      return
    }

    setSubmitting(true)
    try {
      const res = await api.post(`/public/work-attestations/${challengeToken}/verify`, {
        otp: otp.trim(),
        outcome,
        ...(remarks.trim() ? { remarks: remarks.trim() } : {}),
      })
      setVerifiedResult(res.data?.data?.attestation || null)
      await loadChallenge()
    } catch (err) {
      setSubmitError(err.response?.data?.message || 'Unable to verify attestation OTP.')
      await loadChallenge()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F7FAF9] text-[#172B2A]">
      <header className="border-b border-[#E1E9E6] bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#176B63] text-white">
              <ShieldCheck size={18} />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight">WORKCRED</p>
              <p className="text-xs text-[#687B77]">Client / RWA Work-Log Attestation</p>
            </div>
          </div>

          <Link
            to="/verify"
            className="text-xs font-semibold text-[#176B63] hover:underline"
          >
            Pass Verification
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8">
        {loading ? (
          <div className="rounded-2xl border border-[#E1E9E6] bg-white p-8 text-center text-sm text-[#425653]">
            Loading work attestation details...
          </div>
        ) : loadError ? (
          <div className="rounded-2xl border border-red-200 bg-white p-8 text-center">
            <XCircle className="mx-auto text-red-600" size={32} />
            <h1 className="mt-3 text-lg font-bold text-[#172B2A]">
              Attestation Link Unavailable
            </h1>
            <p className="mt-1 text-sm text-[#425653]">{loadError}</p>
          </div>
        ) : challenge ? (
          <div className="space-y-6">
            {/* Work Summary Card */}
            <section className="rounded-2xl border border-[#E1E9E6] bg-white p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#176B63]">
                    Work Completion Record · {challenge.workerSummary?.firstName} (
                    {challenge.workerSummary?.applicationReference})
                  </p>
                  <h1 className="mt-1 text-xl font-bold text-[#172B2A]">
                    {challenge.workLog?.workTitle}
                  </h1>
                </div>
                <span className="rounded-full bg-[#E5F3F0] px-3 py-1 text-xs font-semibold text-[#123B3A]">
                  {challenge.workLog?.evidenceLevel === 'L2'
                    ? 'L2 · Client/RWA Attested'
                    : 'L1 · Pending L2 Attestation'}
                </span>
              </div>

              <p className="mt-3 text-sm leading-6 text-[#425653]">
                {challenge.workLog?.workDescription}
              </p>

              <div className="mt-4 flex flex-wrap gap-4 text-xs text-[#687B77]">
                <span className="inline-flex items-center gap-1 capitalize">
                  <BriefcaseBusiness size={14} />
                  {challenge.workLog?.trade}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin size={14} />
                  {challenge.workLog?.locality}
                </span>
                <span className="inline-flex items-center gap-1">
                  <CalendarDays size={14} />
                  Completed {formatDate(challenge.workLog?.completionDate)}
                </span>
              </div>

              {challenge.workLog?.skills?.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {challenge.workLog.skills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-full bg-[#F2F6F5] px-2.5 py-0.5 text-xs font-medium text-[#425653]"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              )}

              <div className="mt-5 rounded-xl bg-[#F7FAF9] p-4 text-xs text-[#425653]">
                <p>
                  <span className="font-semibold text-[#172B2A]">Designated Attestor:</span>{' '}
                  {challenge.attestorType === 'RWA' ? 'RWA Representative' : 'Client'} —{' '}
                  {challenge.attestorName}
                  {challenge.attestorOrg ? ` (${challenge.attestorOrg})` : ''} ·{' '}
                  {challenge.maskedAttestorMobile}
                </p>
                <p className="mt-1 inline-flex items-center gap-1.5 text-[#687B77]">
                  <Clock size={13} />
                  OTP expires at {formatDateTime(challenge.expiresAt)}
                </p>
              </div>
            </section>

            {/* Verification / Outcome Card */}
            {verifiedResult || challenge.challengeState === 'CONSUMED' ? (
              <section className="rounded-2xl border border-green-200 bg-white p-6">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 text-green-700" size={24} />
                  <div>
                    <h2 className="text-base font-bold text-[#172B2A]">
                      {(verifiedResult?.outcome || challenge.outcome) === 'ATTESTED'
                        ? 'Work Attested & Upgraded to L2'
                        : 'Work Log Dispute Recorded'}
                    </h2>
                    <p className="mt-1 text-sm text-[#425653]">
                      {(verifiedResult?.outcome || challenge.outcome) === 'ATTESTED'
                        ? 'Thank you. This work log has been verified via OTP and upgraded to Evidence Level L2.'
                        : 'Your dispute has been recorded. This work log remains at L1 and has not been upgraded.'}
                    </p>
                    <p className="mt-2 text-xs text-[#687B77]">
                      Recorded at{' '}
                      {formatDateTime(
                        verifiedResult?.attestedAt || challenge.workLog?.attestedAt
                      )}
                    </p>
                  </div>
                </div>
              </section>
            ) : challenge.challengeState === 'EXPIRED' ? (
              <section className="rounded-2xl border border-amber-200 bg-white p-6">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 text-amber-600" size={22} />
                  <div>
                    <h2 className="text-base font-bold text-[#172B2A]">
                      Attestation OTP Expired
                    </h2>
                    <p className="mt-1 text-sm text-[#425653]">
                      This OTP challenge has expired. Please ask the service professional to
                      send a fresh attestation request from their Work Portfolio.
                    </p>
                  </div>
                </div>
              </section>
            ) : challenge.challengeState === 'LOCKED' ? (
              <section className="rounded-2xl border border-red-200 bg-white p-6">
                <div className="flex items-start gap-3">
                  <Lock className="mt-0.5 text-red-600" size={22} />
                  <div>
                    <h2 className="text-base font-bold text-[#172B2A]">
                      Maximum Attempts Exceeded
                    </h2>
                    <p className="mt-1 text-sm text-[#425653]">
                      Too many incorrect OTP attempts were submitted for this challenge. Please
                      ask the worker to generate a new attestation request.
                    </p>
                  </div>
                </div>
              </section>
            ) : (
              <section className="rounded-2xl border border-[#E1E9E6] bg-white p-6">
                <h2 className="text-base font-bold text-[#172B2A]">
                  Verify OTP & Record Attestation
                </h2>
                <p className="mt-1 text-xs text-[#687B77]">
                  Enter the 6-digit OTP delivered to {challenge.maskedAttestorMobile}. Remaining
                  attempts: {challenge.attemptsRemaining}.
                </p>

                <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#425653]">
                      6-Digit Attestation OTP
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                      placeholder="123456"
                      required
                      className="mt-1 w-full rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm tracking-widest"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#425653]">
                      Attestation Decision
                    </label>
                    <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
                      <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm">
                        <input
                          type="radio"
                          name="outcome"
                          value="ATTESTED"
                          checked={outcome === 'ATTESTED'}
                          onChange={() => setOutcome('ATTESTED')}
                        />
                        <span>Confirm work completed (Upgrade to L2)</span>
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm">
                        <input
                          type="radio"
                          name="outcome"
                          value="DISPUTED"
                          checked={outcome === 'DISPUTED'}
                          onChange={() => setOutcome('DISPUTED')}
                        />
                        <span>Dispute / Did not occur</span>
                      </label>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#425653]">
                      Optional Remarks
                    </label>
                    <textarea
                      rows={2}
                      maxLength={400}
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      placeholder="Optional feedback on work completion"
                      className="mt-1 w-full rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
                    />
                  </div>

                  {submitError && (
                    <p className="rounded-lg bg-red-50 p-3 text-xs text-red-700">
                      {submitError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex h-10 items-center justify-center rounded-lg bg-[#176B63] px-5 text-sm font-semibold text-white hover:bg-[#12554E] disabled:opacity-60"
                  >
                    {submitting ? 'Verifying...' : 'Submit Attestation'}
                  </button>
                </form>
              </section>
            )}
          </div>
        ) : null}
      </main>
    </div>
  )
}

export default WorkAttestation
