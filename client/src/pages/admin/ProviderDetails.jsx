
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import api from '../../lib/api'

import {
  ArrowLeft,
  UserRound,
  BriefcaseBusiness,
  MapPin,
  FileText,
  ShieldCheck,
  ClipboardCheck,
  Clock3,
  LockKeyhole,
  AlertCircle,
  CheckCircle2,
  XCircle,
} from 'lucide-react'

// --------------------------------------------------
// HELPER FUNCTIONS
// --------------------------------------------------

const displayValue = (value) => {
  if (value === null || value === undefined || value === '') {
    return '—'
  }

  return value
}

const formatLabel = (value) => {
  if (!value) return '—'

  return String(value)
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (character) => character.toUpperCase())
}

const formatDate = (value) => {
  if (!value) return '—'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return '—'
  }

  return date.toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

const formatBoolean = (value) => {
  if (value === true) return 'Yes'
  if (value === false) return 'No'

  return 'Not available'
}

// --------------------------------------------------
// REUSABLE COMPONENTS
// --------------------------------------------------

const InfoRow = ({ label, value, icon: Icon }) => (
  <div className="flex items-start gap-3 py-3 border-b border-[#E1E9E6] last:border-0">
    {Icon && (
      <Icon size={17} className="mt-0.5 text-[#687B77]" />
    )}

    <div className="min-w-0">
      <p className="text-xs text-[#687B77]">
        {label}
      </p>

      <p className="mt-1 text-sm font-medium text-[#172B2A] break-words">
        {displayValue(value)}
      </p>
    </div>
  </div>
)

const SectionCard = ({ title, subtitle, icon: Icon, children }) => (
  <section className="bg-white border border-[#E1E9E6] rounded-xl p-5">
    <div className="flex items-start gap-3 mb-5">
      {Icon && (
        <div className="w-9 h-9 rounded-lg bg-[#E5F3F0] flex items-center justify-center shrink-0">
          <Icon size={19} className="text-[#176B63]" />
        </div>
      )}

      <div>
        <h2 className="font-semibold text-base text-[#172B2A]">
          {title}
        </h2>

        {subtitle && (
          <p className="text-xs text-[#687B77] mt-1">
            {subtitle}
          </p>
        )}
      </div>
    </div>

    {children}
  </section>
)

// --------------------------------------------------
// PROVIDER DETAILS PAGE
// --------------------------------------------------

const ProviderDetails = () => {
  const navigate = useNavigate()
  const { id } = useParams()

  const [provider, setProvider] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryCount, setRetryCount] = useState(0)

  // --------------------------------------------------
  // FETCH PROVIDER DETAILS FROM BACKEND
  // --------------------------------------------------

  useEffect(() => {
    const controller = new AbortController()

    const fetchProviderDetails = async () => {
      try {
        setLoading(true)
        setError('')

        const response = await api.get(`/admin/providers/${id}`, {
          signal: controller.signal,
        })

        const providerData = response.data?.data?.provider

        if (!providerData) {
          throw new Error('Provider details were not found in the response.')
        }

        setProvider(providerData)
      } catch (err) {
        if (controller.signal.aborted) return

        setProvider(null)

        setError(
          err.response?.data?.message ||
          err.message ||
          'Unable to load provider details. Please try again.'
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    if (id) {
      fetchProviderDetails()
    } else {
      setProvider(null)
      setError('Provider ID is missing from the URL.')
      setLoading(false)
    }

    return () => controller.abort()
  }, [id, retryCount])

  // --------------------------------------------------
  // LOADING STATE
  // --------------------------------------------------

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F7F6] flex items-center justify-center p-6">
        <div className="text-center">
          <div className="w-9 h-9 border-4 border-[#E5F3F0] border-t-[#176B63] rounded-full animate-spin mx-auto" />

          <p className="text-sm text-[#425653] mt-4">
            Loading provider details...
          </p>
        </div>
      </div>
    )
  }

  // --------------------------------------------------
  // ERROR STATE
  // --------------------------------------------------

  if (error || !provider) {
    return (
      <div className="min-h-screen bg-[#F4F7F6] flex items-center justify-center p-6">
        <div className="bg-white border border-[#E1E9E6] rounded-xl p-6 max-w-md w-full text-center">
          <AlertCircle
            size={32}
            className="text-[#B42318] mx-auto"
          />

          <h2 className="text-lg font-semibold text-[#172B2A] mt-3">
            Unable to load provider
          </h2>

          <p className="text-sm text-[#687B77] mt-2">
            {error || 'Provider details were not found.'}
          </p>

          <div className="flex justify-center gap-3 mt-5">
            <button
              type="button"
              onClick={() => setRetryCount((count) => count + 1)}
              className="px-4 py-2 rounded-lg bg-[#176B63] text-white text-sm"
            >
              Try Again
            </button>

            <button
              type="button"
              onClick={() => navigate('/admin/providers')}
              className="px-4 py-2 rounded-lg border border-[#C9D6D2] text-[#425653] text-sm"
            >
              Back
            </button>
          </div>
        </div>
      </div>
    )
  }

  // --------------------------------------------------
  // MAP BACKEND RESPONSE
  // --------------------------------------------------

  const personal = provider.personalInformation || {}
  const professional = provider.professionalInformation || {}
  const consent = provider.consent || {}
  const application = provider.application || {}
  const verification = provider.verification || {}
  const workcredPass = provider.workcredPass || {}
  const documents = provider.documents || {}

  const skills = Array.isArray(professional.skills)
    ? professional.skills.join(', ')
    : professional.skills

  const applicationStatus = formatLabel(application.status)
  const passStatus = formatLabel(workcredPass.status)

  // --------------------------------------------------
  // MAIN PAGE
  // --------------------------------------------------

  return (
    <div className="min-h-screen bg-[#F4F7F6]">

      {/* PAGE HEADER */}

      <header className="bg-white border-b border-[#E1E9E6] px-4 lg:px-8 py-4">
        <div className="max-w-7xl mx-auto">

          <button
            type="button"
            onClick={() => navigate('/admin/providers')}
            className="flex items-center gap-2 text-sm text-[#176B63] hover:underline mb-4"
          >
            <ArrowLeft size={17} />
            Back to Provider Directory
          </button>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">

            <div className="min-w-0">
              <p className="text-xs text-[#687B77] mb-1">
                Provider Directory / Provider Details
              </p>

              <h1 className="text-xl lg:text-2xl font-semibold text-[#172B2A]">
                Provider Review
              </h1>

              <p className="text-xs text-[#687B77] mt-1 break-all">
                Application ID: {displayValue(provider.applicationId)}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">

              <span className="px-3 py-1.5 rounded-full text-xs font-medium bg-[#F4F7F6] text-[#425653]">
                Application: {applicationStatus}
              </span>

              <span className="px-3 py-1.5 rounded-full text-xs font-medium bg-[#F4F7F6] text-[#425653]">
                Pass: {passStatus}
              </span>

            </div>
          </div>
        </div>
      </header>

      {/* REVIEW WORKSPACE */}

      <main className="max-w-7xl mx-auto p-4 lg:p-6">

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">

          {/* LEFT COLUMN — PROVIDER PROFILE */}

          <div className="lg:col-span-3 space-y-5">

            <SectionCard
              title="Provider Profile"
              subtitle="Personal and professional information"
              icon={UserRound}
            >

              <div className="flex flex-col items-center text-center py-3">

                <div className="w-16 h-16 rounded-full bg-[#E5F3F0] flex items-center justify-center">
                  <UserRound size={30} className="text-[#176B63]" />
                </div>

                <h3 className="font-semibold text-[#172B2A] mt-3">
                  {displayValue(personal.fullName)}
                </h3>

                <p className="text-xs text-[#687B77] mt-1">
                  {formatLabel(professional.primaryTrade)}
                </p>

              </div>

              <div className="border-t border-[#E1E9E6]">

                <InfoRow
                  label="Full Name"
                  value={personal.fullName}
                />

                <InfoRow
                  label="Mobile Number"
                  value={personal.mobileNumberMasked}
                />

                <InfoRow
                  label="Email Address"
                  value={personal.email}
                />

                <InfoRow
                  label="Year of Birth"
                  value={personal.yearOfBirth}
                />

                <InfoRow
                  label="Preferred Language"
                  value={formatLabel(personal.preferredLanguage)}
                />

              </div>
            </SectionCard>

            {/* PROFESSIONAL INFORMATION */}

            <SectionCard
              title="Professional Information"
              subtitle="Trade, skills and experience"
              icon={BriefcaseBusiness}
            >

              <InfoRow
                label="Primary Trade"
                value={formatLabel(professional.primaryTrade)}
              />

              <InfoRow
                label="Work Affiliation"
                value={formatLabel(professional.workAffiliation)}
              />

              <InfoRow
                label="Years of Experience"
                value={
                  professional.yearsOfExperience !== null &&
                  professional.yearsOfExperience !== undefined
                    ? `${professional.yearsOfExperience} years`
                    : '—'
                }
              />

              <InfoRow
                label="Skills"
                value={skills}
              />

              <InfoRow
                label="Work Summary"
                value={professional.workSummary}
              />

            </SectionCard>

            {/* WORKING LOCATION */}

            <SectionCard
              title="Working Location"
              subtitle="Provider's declared work locality"
              icon={MapPin}
            >

              <InfoRow
                label="Working Locality"
                value={professional.workingLocality}
              />

              <div className="flex items-center gap-2 mt-3 p-3 rounded-lg bg-[#F4F7F6]">

                <LockKeyhole size={16} className="text-[#687B77]" />

                <p className="text-xs text-[#687B77]">
                  Private permanent address is not displayed here.
                </p>

              </div>

            </SectionCard>

          </div>

          {/* CENTRE COLUMN — IDENTITY & DOCUMENTS */}

          <div className="lg:col-span-5 space-y-5">

            {/* DOCUMENT EVIDENCE */}

            <SectionCard
              title="Identity & Document Evidence"
              subtitle="Documents submitted by the provider"
              icon={FileText}
            >

              {documents.available ? (
                <div className="rounded-lg border border-[#E1E9E6] p-5">
                  <p className="text-sm text-[#425653]">
                    Document records are available. Document preview
                    integration is pending.
                  </p>
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-[#C9D6D2] bg-[#F4F7F6] p-6 text-center">

                  <FileText
                    size={32}
                    className="mx-auto text-[#687B77]"
                  />

                  <h3 className="text-sm font-semibold text-[#172B2A] mt-3">
                    No documents available
                  </h3>

                  <p className="text-xs text-[#687B77] mt-2 max-w-sm mx-auto">
                    {documents.message ||
                      'Document upload and secure storage are not yet implemented.'}
                  </p>

                </div>
              )}

              <div className="mt-5 space-y-3">

                {[
                  'Identity Document',
                  'Live Selfie',
                  'Trade Certificate',
                ].map((document) => (

                  <div
                    key={document}
                    className="flex items-center justify-between gap-3 p-3 rounded-lg border border-[#E1E9E6]"
                  >

                    <div className="flex items-center gap-3 min-w-0">

                      <div className="w-9 h-9 rounded-lg bg-[#F4F7F6] flex items-center justify-center shrink-0">
                        <FileText
                          size={17}
                          className="text-[#687B77]"
                        />
                      </div>

                      <div className="min-w-0">

                        <p className="text-sm font-medium text-[#172B2A]">
                          {document}
                        </p>

                        <p className="text-xs text-[#687B77]">
                          Upload functionality pending
                        </p>

                      </div>
                    </div>

                    <span className="text-xs text-[#687B77] shrink-0">
                      Unavailable
                    </span>

                  </div>
                ))}

              </div>

            </SectionCard>

            {/* CONSENT & PRIVACY */}

            <SectionCard
              title="Consent & Privacy"
              subtitle="Consent information recorded during onboarding"
              icon={ShieldCheck}
            >

              <InfoRow
                label="Identity Document Review Consent"
                value={formatBoolean(consent.identityDocumentReview)}
              />

              <InfoRow
                label="Selective Pass Disclosure"
                value={formatBoolean(consent.selectiveDisclosurePass)}
              />

              <InfoRow
                label="Status Notifications"
                value={formatBoolean(consent.statusAlerts)}
              />

              <InfoRow
                label="Consent Language"
                value={formatLabel(consent.language)}
              />

              <InfoRow
                label="Consent Policy Version"
                value={consent.consentVersion}
              />

              <InfoRow
                label="Consent Recorded At"
                value={formatDate(consent.recordedAt)}
              />

            </SectionCard>

            {/* APPLICATION TIMELINE */}

            <SectionCard
              title="Application Timeline"
              subtitle="Application lifecycle information"
              icon={Clock3}
            >

              <InfoRow
                label="Application ID"
                value={provider.applicationId}
              />

              <InfoRow
                label="Submitted At"
                value={formatDate(application.submittedAt)}
              />

              <InfoRow
                label="Created At"
                value={formatDate(application.createdAt)}
              />

              <InfoRow
                label="Last Updated"
                value={formatDate(application.updatedAt)}
              />

            </SectionCard>

          </div>

          {/* RIGHT COLUMN — VERIFICATION & ACTIONS */}

          <div className="lg:col-span-4 space-y-5">

            {/* VERIFICATION CHECKLIST */}

            <SectionCard
              title="Verification Checklist"
              subtitle="Review evidence before making a decision"
              icon={ClipboardCheck}
            >

              <div className="p-3 rounded-lg bg-[#F4F7F6] flex items-start gap-2 mb-4">

                <AlertCircle
                  size={17}
                  className="text-[#687B77] mt-0.5 shrink-0"
                />

                <p className="text-xs text-[#425653]">
                  Verification results will be available after the
                  review workflow and document upload system are implemented.
                </p>

              </div>

              {[
                'Identity document quality',
                'Profile name and identity match',
                'Selfie verification',
                'Trade certificate review',
              ].map((item) => (

                <div
                  key={item}
                  className="py-3 border-b border-[#E1E9E6] last:border-0"
                >

                  <p className="text-sm font-medium text-[#172B2A]">
                    {item}
                  </p>

                  <span className="inline-flex mt-2 px-2 py-1 rounded text-xs bg-[#F4F7F6] text-[#687B77]">
                    Not reviewed
                  </span>

                </div>
              ))}

            </SectionCard>

            {/* VERIFICATION & WORKCRED PASS */}

            <SectionCard
              title="Verification & WORKCRED Pass"
              subtitle="Current credential information"
              icon={ShieldCheck}
            >

              <InfoRow
                label="Verification Tier"
                value={formatLabel(verification.tier)}
              />

              <InfoRow
                label="Pass Status"
                value={formatLabel(workcredPass.status)}
              />

              <InfoRow
                label="Pass ID"
                value={workcredPass.passId}
              />

            </SectionCard>

            {/* REVIEW DECISIONS */}

            <SectionCard
              title="Review Decisions"
              subtitle="Administrative actions"
              icon={ClipboardCheck}
            >

              <div className="space-y-3">

                <button
                  type="button"
                  disabled
                  className="w-full min-h-11 rounded-lg bg-[#176B63] text-white text-sm font-medium opacity-50 cursor-not-allowed flex items-center justify-center gap-2"
                >
                  <CheckCircle2 size={17} />
                  Approve Application
                </button>

                <button
                  type="button"
                  disabled
                  className="w-full min-h-11 rounded-lg border border-[#C9D6D2] text-[#425653] text-sm font-medium opacity-50 cursor-not-allowed"
                >
                  Request Correction
                </button>

                <button
                  type="button"
                  disabled
                  className="w-full min-h-11 rounded-lg bg-[#FDECEC] text-[#B42318] text-sm font-medium opacity-50 cursor-not-allowed flex items-center justify-center gap-2"
                >
                  <XCircle size={17} />
                  Reject Application
                </button>

                <button
                  type="button"
                  disabled
                  className="w-full min-h-11 rounded-lg border border-[#C9D6D2] text-[#2457A6] text-sm font-medium opacity-50 cursor-not-allowed"
                >
                  Escalate to Senior Review
                </button>

              </div>

              <p className="text-xs text-[#687B77] mt-4 text-center">
                Review actions will be enabled after backend workflow,
                authorization and audit logging are implemented.
              </p>

            </SectionCard>

          </div>

        </div>
      </main>
    </div>
  )
}

export default ProviderDetails
