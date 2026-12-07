
import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  BriefcaseBusiness,
  MapPin,
  ShieldCheck,
  UserRound,
  Clock3,
  Mail,
  Phone,
  FileText,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../../lib/api'

const WORKER_ACCESS_TOKEN_KEY = 'workcred_access_token'

function DetailItem({ label, value, icon: Icon }) {
  return (
    <div className="flex gap-3 rounded-lg border border-[#E1E9E6] bg-white p-4">
      {Icon && (
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#E5F3F0] text-[#176B63]">
          <Icon size={19} />
        </div>
      )}

      <div className="min-w-0">
        <p className="text-xs font-medium text-[#687B77]">
          {label}
        </p>

        <p className="mt-1 break-words text-sm font-semibold text-[#172B2A]">
          {value || 'Not provided'}
        </p>
      </div>
    </div>
  )
}

function LoadingScreen() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F4F7F6] p-6">
      <div className="text-center">
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#D5E6E1] border-t-[#176B63]" />

        <p className="mt-4 text-sm font-medium text-[#425653]">
          Loading your professional profile...
        </p>
      </div>
    </main>
  )
}

function ProfessionalProfile() {
  const navigate = useNavigate()

  const [worker, setWorker] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let isMounted = true

    async function loadProfile() {
      const token = sessionStorage.getItem(WORKER_ACCESS_TOKEN_KEY)

      if (!token) {
        navigate('/worker/auth', { replace: true })
        return
      }

      try {
        setLoading(true)
        setError('')

        const response = await api.get('/workers/me', {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })

        if (!response.data?.data) {
          throw new Error('Your profile information was not returned.')
        }

        if (isMounted) {
          setWorker(response.data.data)
        }
      } catch (requestError) {
        if (requestError.response?.status === 401) {
          sessionStorage.removeItem(WORKER_ACCESS_TOKEN_KEY)

          if (isMounted) {
            navigate('/worker/auth', { replace: true })
          }

          return
        }

        if (isMounted) {
          setError(
            requestError.response?.data?.message ||
              requestError.message ||
              'Unable to load your professional profile.'
          )
        }
      } finally {
        if (isMounted) {
          setLoading(false)
        }
      }
    }

    loadProfile()

    return () => {
      isMounted = false
    }
  }, [navigate])

  if (loading) {
    return <LoadingScreen />
  }

  if (error) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F4F7F6] p-6">
        <div className="w-full max-w-md rounded-xl border border-[#E1E9E6] bg-white p-6 text-center">
          <h1 className="text-xl font-bold text-[#172B2A]">
            Unable to load profile
          </h1>

          <p className="mt-3 text-sm leading-6 text-[#687B77]">
            {error}
          </p>

          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 rounded-lg bg-[#176B63] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#123B3A]"
          >
            Try Again
          </button>

          <div className="mt-4">
            <Link
              to="/worker/dashboard"
              className="text-sm font-semibold text-[#176B63]"
            >
              Back to Dashboard
            </Link>
          </div>
        </div>
      </main>
    )
  }

  const skills = Array.isArray(worker?.skills)
    ? worker.skills
    : []

  const affiliationLabels = {
    INDEPENDENT: 'Independent Professional',
    AGENCY_LINKED: 'Agency-linked Professional',
  }

  const experienceText =
    worker?.yearsOfExperience === 1
      ? '1 year'
      : `${worker?.yearsOfExperience ?? 0} years`

  const formattedDate = worker?.createdAt
    ? new Date(worker.createdAt).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : 'Not available'

  return (
    <div className="min-h-screen bg-[#F4F7F6] pb-10 font-sans text-[#172B2A]">

      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-[#E1E9E6] bg-white px-5 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <Link
            to="/worker/dashboard"
            className="flex items-center gap-2"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#123B3A] text-white">
              <ShieldCheck size={21} />
            </div>

            <span className="text-lg font-bold tracking-tight text-[#123B3A]">
              WORKCRED
            </span>
          </Link>

          <Link
            to="/worker/dashboard"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#176B63] hover:text-[#123B3A]"
          >
            <ArrowLeft size={16} />
            Dashboard
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-5 py-8">

        {/* Page heading */}
        <section>
          <p className="text-sm font-semibold text-[#176B63]">
            WORKCRED ACCOUNT
          </p>

          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#172B2A] md:text-3xl">
            Professional Profile
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#687B77]">
            View the professional information associated with your WORKCRED account.
          </p>
        </section>

        {/* Profile identity card */}
        <section className="rounded-2xl border border-[#E1E9E6] bg-white p-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">

            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#E5F3F0] text-[#176B63]">
              <UserRound size={32} />
            </div>

            <div className="min-w-0 flex-1">
              <h2 className="break-words text-xl font-bold text-[#172B2A]">
                {worker?.fullName || 'Name not available'}
              </h2>

              <p className="mt-1 text-sm text-[#687B77]">
                {worker?.primaryTrade || 'Trade not specified'}
              </p>

              <p className="mt-2 text-xs text-[#687B77]">
                WORKCRED ID: {worker?.applicationId || 'Not available'}
              </p>
            </div>

            <div className="self-start rounded-full bg-[#E5F3F0] px-3 py-1.5 text-xs font-semibold text-[#176B63]">
              {worker?.applicationStatus?.replaceAll('_', ' ') || 'Status unavailable'}
            </div>

          </div>
        </section>

        {/* Personal information */}
        <section className="flex flex-col gap-4">
          <div>
            <h2 className="text-lg font-bold text-[#172B2A]">
              Personal Information
            </h2>

            <p className="mt-1 text-sm text-[#687B77]">
              Basic information associated with your account.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">

            <DetailItem
              label="Full Name"
              value={worker?.fullName}
              icon={UserRound}
            />

            <DetailItem
              label="Mobile Number"
              value={worker?.mobileNumber}
              icon={Phone}
            />

            <DetailItem
              label="Email Address"
              value={worker?.email}
              icon={Mail}
            />

            <DetailItem
              label="Preferred Language"
              value={worker?.preferredLanguage?.toUpperCase()}
              icon={FileText}
            />

          </div>
        </section>

        {/* Professional information */}
        <section className="flex flex-col gap-4">
          <div>
            <h2 className="text-lg font-bold text-[#172B2A]">
              Professional Information
            </h2>

            <p className="mt-1 text-sm text-[#687B77]">
              Your declared trade, skills and professional experience.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">

            <DetailItem
              label="Primary Trade"
              value={worker?.primaryTrade}
              icon={BriefcaseBusiness}
            />

            <DetailItem
              label="Work Affiliation"
              value={
                affiliationLabels[worker?.workAffiliation] ||
                worker?.workAffiliation
              }
              icon={UserRound}
            />

            <DetailItem
              label="Years of Experience"
              value={experienceText}
              icon={Clock3}
            />

            <DetailItem
              label="Working Locality"
              value={worker?.workingLocality}
              icon={MapPin}
            />

          </div>
        </section>

        {/* Skills */}
        <section className="rounded-xl border border-[#E1E9E6] bg-white p-5">
          <h2 className="text-base font-bold text-[#172B2A]">
            Skills
          </h2>

          <p className="mt-1 text-sm text-[#687B77]">
            Skills declared during registration.
          </p>

          {skills.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {skills.map((skill, index) => (
                <span
                  key={`${skill}-${index}`}
                  className="rounded-full border border-[#D5E6E1] bg-[#E5F3F0] px-3 py-2 text-sm font-medium text-[#176B63]"
                >
                  {skill}
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-sm text-[#687B77]">
              No skills have been recorded.
            </p>
          )}
        </section>

        {/* Work summary */}
        <section className="rounded-xl border border-[#E1E9E6] bg-white p-5">
          <h2 className="text-base font-bold text-[#172B2A]">
            Professional Summary
          </h2>

          <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-[#425653]">
            {worker?.workSummary || 'No professional summary has been provided.'}
          </p>
        </section>

        {/* Account information */}
        <section className="rounded-xl border border-[#E1E9E6] bg-white p-5">
          <h2 className="text-base font-bold text-[#172B2A]">
            Account Information
          </h2>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">

            <div>
              <p className="text-xs text-[#687B77]">
                Application Reference
              </p>

              <p className="mt-1 break-all text-sm font-semibold text-[#172B2A]">
                {worker?.applicationId || 'Not available'}
              </p>
            </div>

            <div>
              <p className="text-xs text-[#687B77]">
                Account Created
              </p>

              <p className="mt-1 text-sm font-semibold text-[#172B2A]">
                {formattedDate}
              </p>
            </div>

            <div>
              <p className="text-xs text-[#687B77]">
                Verification Tier
              </p>

              <p className="mt-1 text-sm font-semibold text-[#172B2A]">
                {worker?.verificationTier || 'Not available'}
              </p>
            </div>

            <div>
              <p className="text-xs text-[#687B77]">
                WORKCRED Pass Status
              </p>

              <p className="mt-1 text-sm font-semibold text-[#172B2A]">
                {worker?.passStatus || 'Not available'}
              </p>
            </div>

          </div>
        </section>

        {/* Read-only notice */}
        <div className="rounded-xl border border-[#F0D9A6] bg-[#FFF4D6] p-4">
          <p className="text-sm font-semibold text-[#765B2D]">
            Profile editing is not available yet
          </p>

          <p className="mt-1 text-xs leading-5 text-[#765B2D]">
            This page currently displays information retrieved from your WORKCRED account.
            Profile changes will be enabled after secure update functionality is implemented.
          </p>
        </div>

        <Link
          to="/worker/dashboard"
          className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-lg bg-[#176B63] px-5 text-sm font-semibold text-white hover:bg-[#123B3A]"
        >
          <ArrowLeft size={16} />
          Return to Dashboard
        </Link>

      </main>
    </div>
  )
}

export default ProfessionalProfile
