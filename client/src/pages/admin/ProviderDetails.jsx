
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
  Eye,
  RefreshCw,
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

  // Application decision state
  const [decision, setDecision] = useState('')
  const [decisionReason, setDecisionReason] = useState('')
  const [decisionLoading, setDecisionLoading] = useState(false)
  const [decisionError, setDecisionError] = useState('')
  const [decisionSuccess, setDecisionSuccess] = useState('')

  // Provider document management state
  const [providerDocuments, setProviderDocuments] = useState([])
  const [documentsLoading, setDocumentsLoading] = useState(true)
  const [documentsError, setDocumentsError] = useState('')

  const [documentPreviewLoading, setDocumentPreviewLoading] = useState('')

  const [documentReviewDrafts, setDocumentReviewDrafts] = useState({})
  const [documentReviewLoading, setDocumentReviewLoading] = useState('')
  const [documentReviewError, setDocumentReviewError] = useState('')
  const [documentReviewSuccess, setDocumentReviewSuccess] = useState('')

  // Verification workflow state
  const [verificationSummary, setVerificationSummary] = useState(null)
  const [verificationLoading, setVerificationLoading] = useState(true)
  const [verificationError, setVerificationError] = useState('')
  const [verificationSuccess, setVerificationSuccess] = useState('')
  const [verRecordForm, setVerRecordForm] = useState({
    verificationType: 'IDENTITY_DOCUMENT_CHECK',
    targetTier: 'TIER_1',
    status: 'VERIFIED',
    sourceType: 'DOCUMENT_REVIEW',
    sourceReference: 'Approved IDENTITY_PROOF',
    decisionReason: '',
  })
  const [verSubmitting, setVerSubmitting] = useState(false)
  const [tierTarget, setTierTarget] = useState('TIER_1')
  const [tierReason, setTierReason] = useState('')
  const [tierSubmitting, setTierSubmitting] = useState(false)
  const [recordActionLoading, setRecordActionLoading] = useState('')

  // WORKCRED Pass lifecycle state
  const [passSummary, setPassSummary] = useState(null)
  const [passError, setPassError] = useState('')
  const [passSuccess, setPassSuccess] = useState('')
  const [passIssueReason, setPassIssueReason] = useState('')
  const [passValidityDays, setPassValidityDays] = useState(365)
  const [passActionLoading, setPassActionLoading] = useState(false)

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
  // FETCH PROVIDER DOCUMENTS
  // --------------------------------------------------

  useEffect(() => {
    const controller = new AbortController()

    const fetchProviderDocuments = async () => {
      try {
        setDocumentsLoading(true)
        setDocumentsError('')

        const response = await api.get(
          `/admin/providers/${id}/documents`,
          { signal: controller.signal }
        )

        const records = response.data?.data?.documents

        if (!Array.isArray(records)) {
          throw new Error('Document records were not found in the response.')
        }

        setProviderDocuments(records)
      } catch (err) {
        if (controller.signal.aborted) return

        setProviderDocuments([])

        setDocumentsError(
          err.response?.data?.message ||
          err.message ||
          'Unable to load provider documents.'
        )
      } finally {
        if (!controller.signal.aborted) {
          setDocumentsLoading(false)
        }
      }
    }

    if (id) {
      fetchProviderDocuments()
    } else {
      setProviderDocuments([])
      setDocumentsError('Provider ID is missing from the URL.')
      setDocumentsLoading(false)
    }

    return () => controller.abort()
  }, [id, retryCount])

  const fetchVerificationSummary = async () => {
    if (!id) return
    try {
      setVerificationLoading(true)
      const [verRes, passRes] = await Promise.all([
        api.get(`/admin/providers/${id}/verification`),
        api.get(`/admin/providers/${id}/pass`).catch(() => null),
      ])
      setVerificationSummary(verRes.data?.data || null)
      if (passRes?.data?.data) {
        setPassSummary(passRes.data.data)
      }
    } catch {
      // Non-blocking for initial load
    } finally {
      setVerificationLoading(false)
    }
  }

  const handleIssuePass = async () => {
    setPassError('')
    setPassSuccess('')
    if (passIssueReason.trim().length < 10) {
      setPassError('Pass issuance reason must be at least 10 characters.')
      return
    }
    try {
      setPassActionLoading(true)
      await api.post(`/admin/providers/${id}/pass/issue`, {
        reason: passIssueReason.trim(),
        validityDays: Number(passValidityDays) || 365,
      })
      setPassSuccess('WORKCRED Pass issued successfully.')
      setPassIssueReason('')
      setRetryCount((c) => c + 1)
    } catch (err) {
      setPassError(err.response?.data?.message || 'Unable to issue WORKCRED Pass.')
    } finally {
      setPassActionLoading(false)
    }
  }

  const handlePassTransition = async (action) => {
    const reason = window.prompt(`Enter reason to ${action} Pass (min 10 characters):`)
    if (!reason || reason.trim().length < 10) return
    setPassError('')
    setPassSuccess('')
    try {
      setPassActionLoading(true)
      await api.post(`/admin/providers/${id}/pass/transition`, {
        action,
        reason: reason.trim(),
        validityDays: Number(passValidityDays) || 365,
      })
      setPassSuccess(`WORKCRED Pass ${action.toLowerCase()} completed.`)
      setRetryCount((c) => c + 1)
    } catch (err) {
      setPassError(err.response?.data?.message || `Unable to ${action.toLowerCase()} Pass.`)
    } finally {
      setPassActionLoading(false)
    }
  }

  useEffect(() => {
    fetchVerificationSummary()
  }, [id, retryCount])

  const handleAddVerificationRecord = async (e) => {
    e.preventDefault()
    setVerificationError('')
    setVerificationSuccess('')

    if (verRecordForm.decisionReason.trim().length < 10) {
      setVerificationError('Verification decision reason must be at least 10 characters.')
      return
    }

    try {
      setVerSubmitting(true)
      await api.post(`/admin/providers/${id}/verification/records`, {
        ...verRecordForm,
        decisionReason: verRecordForm.decisionReason.trim(),
      })
      setVerificationSuccess('Verification evidence recorded.')
      setVerRecordForm((prev) => ({ ...prev, decisionReason: '' }))
      await fetchVerificationSummary()
    } catch (err) {
      setVerificationError(
        err.response?.data?.message || 'Unable to record verification evidence.'
      )
    } finally {
      setVerSubmitting(false)
    }
  }

  const handleGrantVerificationTier = async () => {
    setVerificationError('')
    setVerificationSuccess('')

    if (tierReason.trim().length < 10) {
      setVerificationError('Tier transition reason must be at least 10 characters.')
      return
    }

    try {
      setTierSubmitting(true)
      await api.post(`/admin/providers/${id}/verification/tier`, {
        targetTier: tierTarget,
        reason: tierReason.trim(),
      })
      setVerificationSuccess(`Verification tier updated to ${tierTarget}.`)
      setTierReason('')
      setRetryCount((c) => c + 1)
    } catch (err) {
      setVerificationError(
        err.response?.data?.message || 'Unable to update verification tier.'
      )
    } finally {
      setTierSubmitting(false)
    }
  }

  const handleEscalateRecord = async (recordId) => {
    const reason = window.prompt('Enter escalation reason (min 10 characters):')
    if (!reason || reason.trim().length < 10) return
    try {
      setRecordActionLoading(recordId)
      setVerificationError('')
      await api.post(`/admin/verification/records/${recordId}/escalate`, {
        reason: reason.trim(),
      })
      setVerificationSuccess('Verification record escalated for Compliance Lead review.')
      await fetchVerificationSummary()
    } catch (err) {
      setVerificationError(err.response?.data?.message || 'Escalation failed.')
    } finally {
      setRecordActionLoading('')
    }
  }

  const handleResolveRecord = async (recordId, outcome) => {
    const reason = window.prompt(`Enter Compliance Lead resolution note for ${outcome} (min 10 chars):`)
    if (!reason || reason.trim().length < 10) return
    try {
      setRecordActionLoading(recordId)
      setVerificationError('')
      await api.post(`/admin/verification/records/${recordId}/resolve`, {
        outcome,
        reason: reason.trim(),
      })
      setVerificationSuccess(`Verification record resolved as ${outcome}.`)
      await fetchVerificationSummary()
    } catch (err) {
      setVerificationError(err.response?.data?.message || 'Resolution failed.')
    } finally {
      setRecordActionLoading('')
    }
  }

  const handleRevalidateRecord = async (recordId) => {
    const reason = window.prompt('Enter revalidation reason (min 10 characters):')
    if (!reason || reason.trim().length < 10) return
    try {
      setRecordActionLoading(recordId)
      setVerificationError('')
      await api.post(`/admin/verification/records/${recordId}/revalidate`, {
        reason: reason.trim(),
      })
      setVerificationSuccess('Verification record flagged for revalidation.')
      await fetchVerificationSummary()
    } catch (err) {
      setVerificationError(err.response?.data?.message || 'Revalidation flag failed.')
    } finally {
      setRecordActionLoading('')
    }
  }

  // --------------------------------------------------
  // ADMIN APPLICATION DECISION
  // --------------------------------------------------

  const handleDecisionSubmit = async () => {
    const reason = decisionReason.trim()

    if (!decision) {
      setDecisionError('Please select an application decision.')
      return
    }

    if (reason.length < 10 || reason.length > 1000) {
      setDecisionError(
        'Reason must contain between 10 and 1000 characters.'
      )
      return
    }

    const decisionLabels = {
      APPROVE: 'approve this application',
      REJECT: 'reject this application',
      REQUEST_CORRECTION: 'request corrections for this application',
      ESCALATE: 'escalate this application',
    }

    const confirmed = window.confirm(
      `Are you sure you want to ${decisionLabels[decision]}? This action will be recorded in the audit log.`
    )

    if (!confirmed) return

    try {
      setDecisionLoading(true)
      setDecisionError('')
      setDecisionSuccess('')

      await api.post(`/admin/providers/${id}/decision`, {
        decision,
        reason,
      })

      setDecisionSuccess(
        'Application decision submitted successfully.'
      )

      setDecision('')
      setDecisionReason('')

      // Refresh provider details to display updated status and history.
      setRetryCount((count) => count + 1)
    } catch (err) {
      setDecisionError(
        err.response?.data?.message ||
        'Unable to submit the application decision. Please try again.'
      )
    } finally {
      setDecisionLoading(false)
    }
  }

  // --------------------------------------------------
  // ADMIN DOCUMENT PREVIEW
  // --------------------------------------------------

  const handleDocumentPreview = async (documentId) => {
    // Open synchronously to avoid browser popup blocking.
    const previewWindow = window.open('about:blank', '_blank')

    if (!previewWindow) {
      setDocumentsError('Allow pop-ups for this site to preview documents.')
      return
    }

    previewWindow.opener = null

    try {
      setDocumentPreviewLoading(documentId)
      setDocumentsError('')

      const response = await api.get(
        `/admin/documents/${documentId}/preview`
      )

      const previewUrl = response.data?.data?.previewUrl

      if (!previewUrl) {
        throw new Error('The secure preview URL was not returned.')
      }

      previewWindow.location.href = previewUrl
    } catch (err) {
      previewWindow.close()

      setDocumentsError(
        err.response?.data?.message ||
        err.message ||
        'Unable to generate document preview.'
      )
    } finally {
      setDocumentPreviewLoading('')
    }
  }

  // --------------------------------------------------
  // ADMIN DOCUMENT REVIEW
  // --------------------------------------------------

  const handleDocumentReview = async (documentId) => {
    const draft = documentReviewDrafts[documentId] || {}

    const reviewDecision = draft.decision
    const reason = (draft.reason || '').trim()

    if (!['APPROVED', 'REJECTED', 'REUPLOAD_REQUIRED'].includes(reviewDecision)) {
      setDocumentReviewError('Select a valid document review decision.')
      return
    }

    if (reason.length < 10 || reason.length > 1000) {
      setDocumentReviewError(
        'Document review reason must contain between 10 and 1000 characters.'
      )
      return
    }

    const labels = {
      APPROVED: 'approve this document',
      REJECTED: 'reject this document',
      REUPLOAD_REQUIRED: 'request a document re-upload',
    }

    if (!window.confirm(`Are you sure you want to ${labels[reviewDecision]}?`)) {
      return
    }

    try {
      setDocumentReviewLoading(documentId)
      setDocumentReviewError('')
      setDocumentReviewSuccess('')

      await api.patch(`/admin/documents/${documentId}/review`, {
        decision: reviewDecision,
        reason,
      })

      setDocumentReviewSuccess('Document review recorded successfully.')

      setDocumentReviewDrafts((current) => ({
        ...current,
        [documentId]: {
          decision: '',
          reason: '',
        },
      }))

      const response = await api.get(
        `/admin/providers/${id}/documents`
      )

      const records = response.data?.data?.documents

      if (Array.isArray(records)) {
        setProviderDocuments(records)
      }
    } catch (err) {
      setDocumentReviewError(
        err.response?.data?.message ||
        'Unable to submit the document review. Please try again.'
      )
    } finally {
      setDocumentReviewLoading('')
    }
  }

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

  const skills = Array.isArray(professional.skills)
    ? professional.skills.join(', ')
    : professional.skills

  const applicationStatus = formatLabel(application.status)
  const passStatus = formatLabel(workcredPass.status)

  // --------------------------------------------------
  // ADMIN ROLE & DECISION PERMISSIONS
  // --------------------------------------------------

  const getAdminProfile = () => {
    try {
      return JSON.parse(
        sessionStorage.getItem('workcred_admin_profile') || '{}'
      )
    } catch {
      return {}
    }
  }

  const adminRole = getAdminProfile().role

  const isReviewable = [
    'SUBMITTED',
    'AUTO_CHECKED',
    'IN_REVIEW',
  ].includes(application.status)

  const isEscalated = application.status === 'ESCALATED'

  const canDecide =
    isReviewable ||
    (isEscalated && adminRole === 'COMPLIANCE_LEAD')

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
              subtitle="Uploaded documents and individual review decisions"
              icon={FileText}
            >

              {documentsError && (
                <div className="mb-4 rounded-lg border border-[#F2C7C4] bg-[#FDECEC] p-3 text-sm text-[#B42318]">
                  {documentsError}
                </div>
              )}

              {documentReviewError && (
                <div className="mb-4 rounded-lg border border-[#F2C7C4] bg-[#FDECEC] p-3 text-sm text-[#B42318]">
                  {documentReviewError}
                </div>
              )}

              {documentReviewSuccess && (
                <div className="mb-4 rounded-lg border border-[#B8DDD4] bg-[#E5F3F0] p-3 text-sm text-[#176B63]">
                  {documentReviewSuccess}
                </div>
              )}

              {documentsLoading ? (
                <div className="flex items-center justify-center gap-3 rounded-lg border border-[#E1E9E6] p-6">
                  <div className="w-5 h-5 border-2 border-[#D5E5E0] border-t-[#176B63] rounded-full animate-spin" />
                  <p className="text-sm text-[#687B77]">
                    Loading uploaded documents...
                  </p>
                </div>
              ) : providerDocuments.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#C9D6D2] bg-[#F4F7F6] p-6 text-center">
                  <FileText size={32} className="mx-auto text-[#687B77]" />

                  <h3 className="text-sm font-semibold text-[#172B2A] mt-3">
                    No uploaded documents
                  </h3>

                  <p className="text-xs text-[#687B77] mt-2">
                    {documentsError
                      ? 'Document records could not be loaded.'
                      : 'No document records have been submitted by this provider.'}
                  </p>

                  <button
                    type="button"
                    onClick={() => setRetryCount((count) => count + 1)}
                    className="inline-flex items-center gap-2 mt-4 text-xs font-medium text-[#176B63] hover:underline"
                  >
                    <RefreshCw size={14} />
                    Refresh documents
                  </button>
                </div>
              ) : (
                <div className="space-y-4">

                  <div className="flex items-center justify-between">
                    <p className="text-xs text-[#687B77]">
                      {providerDocuments.length} document record(s)
                    </p>

                    <button
                      type="button"
                      onClick={() => setRetryCount((count) => count + 1)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#176B63] hover:underline"
                    >
                      <RefreshCw size={13} />
                      Refresh
                    </button>
                  </div>

                  {providerDocuments.map((document) => {
                    const draft = documentReviewDrafts[document.id] || {
                      decision: '',
                      reason: '',
                    }

                    const canReview = [
                      'PENDING',
                      'UNDER_REVIEW',
                    ].includes(document.reviewStatus)

                    const statusClass = {
                      PENDING: 'bg-[#FFF4DB] text-[#8A5A00]',
                      UNDER_REVIEW: 'bg-[#E8F0FE] text-[#2457A6]',
                      APPROVED: 'bg-[#E5F3F0] text-[#176B63]',
                      REJECTED: 'bg-[#FDECEC] text-[#B42318]',
                      REUPLOAD_REQUIRED: 'bg-[#FFF4DB] text-[#8A5A00]',
                    }[document.reviewStatus] || 'bg-[#F4F7F6] text-[#687B77]'

                    return (
                      <div
                        key={document.id}
                        className="rounded-xl border border-[#E1E9E6] p-4"
                      >

                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">

                          <div className="flex items-start gap-3 min-w-0">

                            <div className="w-10 h-10 rounded-lg bg-[#F4F7F6] flex items-center justify-center shrink-0">
                              <FileText size={18} className="text-[#176B63]" />
                            </div>

                            <div className="min-w-0">

                              <p className="text-sm font-semibold text-[#172B2A] break-words">
                                {formatLabel(document.documentType)}
                              </p>

                              <p className="text-xs text-[#687B77] mt-1 break-all">
                                {document.originalFileName || 'Uploaded document'}
                              </p>

                              <p className="text-xs text-[#687B77] mt-1">
                                {document.mimeType || 'Unknown format'}
                                {' · '}
                                {document.fileSize
                                  ? `${(document.fileSize / 1024).toFixed(1)} KB`
                                  : 'Size unavailable'}
                              </p>

                              <p className="text-xs text-[#687B77] mt-1">
                                Uploaded: {formatDate(document.uploadedAt)}
                              </p>

                            </div>
                          </div>

                          <span className={`inline-flex self-start px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap ${statusClass}`}>
                            {formatLabel(document.reviewStatus)}
                          </span>

                        </div>

                        <button
                          type="button"
                          disabled={documentPreviewLoading === document.id}
                          onClick={() => handleDocumentPreview(document.id)}
                          className="mt-4 w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm font-medium text-[#176B63] hover:bg-[#F4F7F6] disabled:opacity-50"
                        >
                          <Eye size={16} />

                          {documentPreviewLoading === document.id
                            ? 'Preparing preview...'
                            : 'Preview document'}
                        </button>

                        {canReview && (
                          <div className="mt-4 pt-4 border-t border-[#E1E9E6] space-y-3">

                            <label className="block">
                              <span className="block text-xs font-medium text-[#425653] mb-1.5">
                                Document review decision
                              </span>

                              <select
                                value={draft.decision}
                                onChange={(event) => {
                                  setDocumentReviewError('')

                                  setDocumentReviewDrafts((current) => ({
                                    ...current,
                                    [document.id]: {
                                      ...draft,
                                      decision: event.target.value,
                                    },
                                  }))
                                }}
                                className="w-full rounded-lg border border-[#C9D6D2] bg-white px-3 py-2.5 text-sm text-[#172B2A] outline-none focus:border-[#176B63]"
                              >
                                <option value="">Select a decision</option>
                                <option value="APPROVED">Approve document</option>
                                <option value="REJECTED">Reject document</option>
                                <option value="REUPLOAD_REQUIRED">Request re-upload</option>
                              </select>
                            </label>

                            <label className="block">
                              <span className="block text-xs font-medium text-[#425653] mb-1.5">
                                Review reason *
                              </span>

                              <textarea
                                rows={3}
                                maxLength={1000}
                                value={draft.reason}
                                onChange={(event) => {
                                  setDocumentReviewError('')

                                  setDocumentReviewDrafts((current) => ({
                                    ...current,
                                    [document.id]: {
                                      ...draft,
                                      reason: event.target.value,
                                    },
                                  }))
                                }}
                                placeholder="Explain the document review decision (minimum 10 characters)..."
                                className="w-full rounded-lg border border-[#C9D6D2] p-3 text-sm text-[#172B2A] outline-none focus:border-[#176B63] resize-y"
                              />

                              <p className="text-xs text-[#687B77] mt-1 text-right">
                                {(draft.reason || '').trim().length}/1000
                              </p>
                            </label>

                            <button
                              type="button"
                              disabled={
                                documentReviewLoading === document.id ||
                                !draft.decision ||
                                (draft.reason || '').trim().length < 10 ||
                                (draft.reason || '').trim().length > 1000
                              }
                              onClick={() => handleDocumentReview(document.id)}
                              className="w-full rounded-lg bg-[#176B63] px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              {documentReviewLoading === document.id
                                ? 'Submitting review...'
                                : 'Submit document review'}
                            </button>

                          </div>
                        )}

                        {!canReview && document.reviewStatus && (
                          <p className="mt-3 text-xs text-[#687B77]">
                            This document is no longer awaiting review.
                            {document.reviewedAt
                              ? ` Reviewed: ${formatDate(document.reviewedAt)}`
                              : ''}
                          </p>
                        )}

                      </div>
                    )
                  })}

                </div>
              )}

              <p className="text-xs text-[#687B77] mt-4">
                Document decisions are recorded separately from application decisions.
                Approving a document does not approve the provider's application or issue a WORKCRED Pass.
              </p>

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

              {/* APPLICATION STATUS HISTORY */}

              <div className="mt-5 pt-4 border-t border-[#E1E9E6]">

                <h3 className="text-sm font-semibold text-[#172B2A] mb-4">
                  Status History
                </h3>

                {Array.isArray(application.statusHistory) &&
                application.statusHistory.length > 0 ? (

                  <div className="space-y-4">

                    {[...application.statusHistory].reverse().map((entry, index) => (

                      <div
                        key={entry.id || index}
                        className="relative pl-5 border-l-2 border-[#D5E5E0] pb-2 last:border-0"
                      >

                        <div className="absolute -left-[5px] top-1 w-2 h-2 rounded-full bg-[#176B63]" />

                        <p className="text-sm font-semibold text-[#172B2A]">
                          {formatLabel(entry.previousStatus || 'NEW')} →{' '}
                          {formatLabel(entry.newStatus)}
                        </p>

                        <p className="text-xs text-[#687B77] mt-1">
                          {formatLabel(entry.changedByType)}
                          {entry.adminName ? ` · ${entry.adminName}` : ''}
                          {entry.adminRole ? ` · ${formatLabel(entry.adminRole)}` : ''}
                        </p>

                        {entry.reason && (
                          <p className="text-xs text-[#425653] mt-2 bg-[#F4F7F6] rounded-lg p-3">
                            {entry.reason}
                          </p>
                        )}

                        <p className="text-xs text-[#687B77] mt-2">
                          {formatDate(entry.changedAt)}
                        </p>

                      </div>

                    ))}

                  </div>

                ) : (

                  <p className="text-xs text-[#687B77]">
                    No application status history available.
                  </p>

                )}

              </div>

            </SectionCard>

          </div>

          {/* RIGHT COLUMN — VERIFICATION & ACTIONS */}

          <div className="lg:col-span-4 space-y-5">

            {/* VERIFICATION CHECKLIST */}

            <SectionCard
              title="Verification & Tier Eligibility"
              subtitle="Evidence-backed verification requirements"
              icon={ClipboardCheck}
            >
              {verificationLoading ? (
                <p className="text-xs text-[#687B77]">Loading verification status…</p>
              ) : verificationSummary?.eligibility ? (
                <div className="space-y-3">
                  {['TIER_1', 'TIER_2', 'TIER_3'].map((tKey) => {
                    const info = verificationSummary.eligibility[tKey]
                    if (!info) return null
                    return (
                      <div
                        key={tKey}
                        className="rounded-lg border border-[#E1E9E6] bg-[#F8FAF9] p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#172B2A]">
                            {tKey.replace('_', ' ')} — {info.label}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 font-semibold ${
                              info.eligible
                                ? 'bg-green-100 text-green-800'
                                : 'bg-gray-100 text-gray-700'
                            }`}
                          >
                            {info.eligible ? 'Eligible' : 'Not eligible'}
                          </span>
                        </div>
                        {info.missingRequirements?.length > 0 && (
                          <ul className="mt-2 space-y-0.5 text-[11px] text-[#687B77]">
                            {info.missingRequirements.map((m) => (
                              <li key={m}>• {m}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )
                  })}
                </div>
              ) : (
                <p className="text-xs text-[#687B77]">Verification data unavailable.</p>
              )}

              {verificationSummary?.records?.length > 0 && (
                <div className="mt-4 border-t border-[#E1E9E6] pt-3">
                  <p className="text-xs font-semibold text-[#123B3A]">
                    Recorded Verification Evidence ({verificationSummary.records.length})
                  </p>
                  <ul className="mt-2 space-y-2">
                    {verificationSummary.records.slice(0, 5).map((rec) => (
                      <li
                        key={rec.id}
                        className="rounded border border-[#E1E9E6] bg-white p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold">{rec.verificationType}</span>
                          <span className="font-semibold text-[#176B63]">{rec.status}</span>
                        </div>
                        <p className="mt-1 text-[11px] text-[#425653]">
                          Provenance: {rec.provenance?.evidenceClassification || 'REVIEWED_EVIDENCE'} ·{' '}
                          {rec.provenance?.sourceReference}
                        </p>
                        <p className="mt-1 text-[11px] text-[#687B77]">
                          {rec.decisionReason}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {rec.status !== 'ESCALATED' && (
                            <button
                              type="button"
                              disabled={recordActionLoading === rec.id}
                              onClick={() => handleEscalateRecord(rec.id)}
                              className="rounded border border-amber-300 px-2 py-0.5 text-[11px] font-medium text-amber-800 hover:bg-amber-50"
                            >
                              Escalate
                            </button>
                          )}
                          {rec.status === 'VERIFIED' && (
                            <button
                              type="button"
                              disabled={recordActionLoading === rec.id}
                              onClick={() => handleRevalidateRecord(rec.id)}
                              className="rounded border border-[#C9D6D2] px-2 py-0.5 text-[11px] font-medium text-[#425653] hover:bg-[#F4F7F6]"
                            >
                              Flag Revalidation
                            </button>
                          )}
                          {['ESCALATED', 'NEEDS_HUMAN_REVIEW'].includes(rec.status) &&
                            adminRole === 'COMPLIANCE_LEAD' && (
                              <>
                                <button
                                  type="button"
                                  disabled={recordActionLoading === rec.id}
                                  onClick={() => handleResolveRecord(rec.id, 'VERIFIED')}
                                  className="rounded bg-[#176B63] px-2 py-0.5 text-[11px] font-medium text-white"
                                >
                                  Resolve Verified
                                </button>
                                <button
                                  type="button"
                                  disabled={recordActionLoading === rec.id}
                                  onClick={() => handleResolveRecord(rec.id, 'FAILED')}
                                  className="rounded bg-red-600 px-2 py-0.5 text-[11px] font-medium text-white"
                                >
                                  Resolve Failed
                                </button>
                              </>
                            )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </SectionCard>

            {/* VERIFICATION & WORKCRED PASS */}

            <SectionCard
              title="Verification & WORKCRED Pass"
              subtitle="Record evidence and manage verification tier"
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

              {/* Pass Issuance & Lifecycle Controls */}
              <div className="mt-4 space-y-3 border-t border-[#E1E9E6] pt-4 text-xs">
                <p className="font-semibold text-[#123B3A]">
                  WORKCRED Pass Management
                </p>

                {passError && (
                  <p className="rounded bg-red-50 p-2 text-red-700">{passError}</p>
                )}
                {passSuccess && (
                  <p className="rounded bg-green-50 p-2 text-green-800">{passSuccess}</p>
                )}

                {passSummary?.eligibility && !passSummary.eligibility.eligible && (
                  <div className="rounded border border-[#E1E9E6] bg-[#F8FAF9] p-2.5 text-[11px] text-[#687B77]">
                    <p className="font-semibold text-[#425653]">Pass issuance requirements:</p>
                    <ul className="mt-1 space-y-0.5">
                      {passSummary.eligibility.missingRequirements.map((m) => (
                        <li key={m}>• {m}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {(!workcredPass.status || workcredPass.status === 'NOT_ISSUED') && (
                  <div className="space-y-2">
                    <input
                      type="number"
                      min={30}
                      max={730}
                      value={passValidityDays}
                      onChange={(e) => setPassValidityDays(e.target.value)}
                      placeholder="Validity (days)"
                      className="w-full rounded border border-[#C9D6D2] px-2.5 py-2"
                    />
                    <input
                      type="text"
                      value={passIssueReason}
                      onChange={(e) => setPassIssueReason(e.target.value)}
                      placeholder="Issuance reason (min 10 chars)"
                      className="w-full rounded border border-[#C9D6D2] px-2.5 py-2"
                    />
                    <button
                      type="button"
                      disabled={passActionLoading || !passSummary?.eligibility?.eligible}
                      onClick={handleIssuePass}
                      className="w-full rounded-lg bg-[#123B3A] py-2 font-semibold text-white disabled:opacity-40"
                    >
                      {passActionLoading ? 'Issuing Pass…' : 'Issue WORKCRED Pass'}
                    </button>
                  </div>
                )}

                {workcredPass.status && workcredPass.status !== 'NOT_ISSUED' && (
                  <div className="flex flex-wrap gap-1.5">
                    {workcredPass.status === 'ACTIVE' && (
                      <>
                        <button
                          type="button"
                          disabled={passActionLoading}
                          onClick={() => handlePassTransition('SUSPEND')}
                          className="rounded border border-amber-300 px-2.5 py-1.5 font-semibold text-amber-800 hover:bg-amber-50"
                        >
                          Suspend
                        </button>
                        <button
                          type="button"
                          disabled={passActionLoading}
                          onClick={() => handlePassTransition('EXPIRE')}
                          className="rounded border border-[#C9D6D2] px-2.5 py-1.5 font-semibold text-[#425653] hover:bg-[#F4F7F6]"
                        >
                          Mark Expired
                        </button>
                      </>
                    )}
                    {workcredPass.status === 'SUSPENDED' && (
                      <button
                        type="button"
                        disabled={passActionLoading}
                        onClick={() => handlePassTransition('REACTIVATE')}
                        className="rounded bg-[#176B63] px-2.5 py-1.5 font-semibold text-white"
                      >
                        Reactivate
                      </button>
                    )}
                    {['ACTIVE', 'SUSPENDED'].includes(workcredPass.status) &&
                      adminRole === 'COMPLIANCE_LEAD' && (
                        <button
                          type="button"
                          disabled={passActionLoading}
                          onClick={() => handlePassTransition('REVOKE')}
                          className="rounded bg-red-600 px-2.5 py-1.5 font-semibold text-white"
                        >
                          Revoke Pass
                        </button>
                      )}
                    {['EXPIRED', 'SUSPENDED', 'REVOKED'].includes(workcredPass.status) && (
                      <button
                        type="button"
                        disabled={passActionLoading}
                        onClick={() => handlePassTransition('REISSUE')}
                        className="rounded bg-[#123B3A] px-2.5 py-1.5 font-semibold text-white"
                      >
                        Reissue New Pass
                      </button>
                    )}
                  </div>
                )}

                {passSummary?.passes?.length > 0 && (
                  <div className="pt-2">
                    <p className="font-semibold text-[#425653]">Pass History</p>
                    <ul className="mt-1.5 space-y-1">
                      {passSummary.passes.map((p) => (
                        <li
                          key={p.id}
                          className="flex items-center justify-between rounded border border-[#E1E9E6] bg-[#F8FAF9] px-2 py-1 text-[11px]"
                        >
                          <span className="font-medium">{p.passId}</span>
                          <span className="font-semibold text-[#176B63]">{p.status}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {verificationError && (
                <p className="mt-3 rounded bg-red-50 p-2 text-xs text-red-700">
                  {verificationError}
                </p>
              )}
              {verificationSuccess && (
                <p className="mt-3 rounded bg-green-50 p-2 text-xs text-green-800">
                  {verificationSuccess}
                </p>
              )}

              <form
                onSubmit={handleAddVerificationRecord}
                className="mt-4 space-y-2.5 border-t border-[#E1E9E6] pt-4 text-xs"
              >
                <p className="font-semibold text-[#123B3A]">
                  Record Verification Evidence
                </p>

                <select
                  value={verRecordForm.verificationType}
                  onChange={(e) =>
                    setVerRecordForm((p) => ({ ...p, verificationType: e.target.value }))
                  }
                  className="w-full rounded border border-[#C9D6D2] bg-white px-2.5 py-2"
                >
                  <option value="IDENTITY_DOCUMENT_CHECK">Identity Document Check</option>
                  <option value="SKILL_EXPERIENCE_REVIEW">Skill & Experience Review</option>
                  <option value="WORK_HISTORY_ATTESTATION">Work History Attestation</option>
                  <option value="POLICE_BACKGROUND_CHECK">Police Background Check (Compliance Lead)</option>
                </select>

                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={verRecordForm.targetTier}
                    onChange={(e) =>
                      setVerRecordForm((p) => ({ ...p, targetTier: e.target.value }))
                    }
                    className="rounded border border-[#C9D6D2] bg-white px-2.5 py-2"
                  >
                    <option value="TIER_1">Tier 1</option>
                    <option value="TIER_2">Tier 2</option>
                    <option value="TIER_3">Tier 3</option>
                  </select>

                  <select
                    value={verRecordForm.status}
                    onChange={(e) =>
                      setVerRecordForm((p) => ({ ...p, status: e.target.value }))
                    }
                    className="rounded border border-[#C9D6D2] bg-white px-2.5 py-2"
                  >
                    <option value="VERIFIED">Verified</option>
                    <option value="FAILED">Failed</option>
                    <option value="PENDING">Pending</option>
                  </select>
                </div>

                <input
                  type="text"
                  value={verRecordForm.sourceReference}
                  onChange={(e) =>
                    setVerRecordForm((p) => ({ ...p, sourceReference: e.target.value }))
                  }
                  placeholder="Source reference"
                  className="w-full rounded border border-[#C9D6D2] px-2.5 py-2"
                  required
                />

                <textarea
                  rows={2}
                  value={verRecordForm.decisionReason}
                  onChange={(e) =>
                    setVerRecordForm((p) => ({ ...p, decisionReason: e.target.value }))
                  }
                  placeholder="Verification reason (min 10 chars)"
                  className="w-full rounded border border-[#C9D6D2] px-2.5 py-2"
                  required
                />

                <button
                  type="submit"
                  disabled={verSubmitting}
                  className="w-full rounded-lg border border-[#176B63] bg-white py-2 font-semibold text-[#176B63] disabled:opacity-50"
                >
                  {verSubmitting ? 'Recording…' : 'Record Evidence'}
                </button>
              </form>

              <div className="mt-4 space-y-2.5 border-t border-[#E1E9E6] pt-4 text-xs">
                <p className="font-semibold text-[#123B3A]">
                  Transition Verification Tier
                </p>

                <select
                  value={tierTarget}
                  onChange={(e) => setTierTarget(e.target.value)}
                  className="w-full rounded border border-[#C9D6D2] bg-white px-2.5 py-2"
                >
                  <option value="TIER_1">TIER_1 — ID & Document Verified</option>
                  <option value="TIER_2">TIER_2 — Verified Pro</option>
                  <option value="TIER_3">TIER_3 — High-Trust (Compliance Lead)</option>
                </select>

                <input
                  type="text"
                  value={tierReason}
                  onChange={(e) => setTierReason(e.target.value)}
                  placeholder="Tier transition reason (min 10 chars)"
                  className="w-full rounded border border-[#C9D6D2] px-2.5 py-2"
                />

                <button
                  type="button"
                  disabled={tierSubmitting}
                  onClick={handleGrantVerificationTier}
                  className="w-full rounded-lg bg-[#176B63] py-2 font-semibold text-white disabled:opacity-50"
                >
                  {tierSubmitting ? 'Updating Tier…' : 'Grant Eligible Tier'}
                </button>
              </div>

            </SectionCard>

            {/* REVIEW DECISIONS */}

            <SectionCard
              title="Review Decisions"
              subtitle="Administrative actions"
              icon={ClipboardCheck}
            >

              <div className="space-y-4">

                {decisionSuccess && (
                  <div className="p-3 rounded-lg bg-[#E5F3F0] text-[#176B63] text-sm">
                    {decisionSuccess}
                  </div>
                )}

                {decisionError && (
                  <div className="p-3 rounded-lg bg-[#FDECEC] text-[#B42318] text-sm">
                    {decisionError}
                  </div>
                )}

                {!canDecide ? (

                  <div className="p-4 rounded-lg bg-[#F4F7F6] border border-[#E1E9E6]">

                    <p className="text-sm font-medium text-[#172B2A]">
                      {isEscalated
                        ? 'This application has been escalated.'
                        : `No review actions available for ${applicationStatus}.`}
                    </p>

                    <p className="text-xs text-[#687B77] mt-2">
                      {isEscalated
                        ? 'Only a Compliance Lead can resolve an escalated application.'
                        : 'Review decisions are available only for applications awaiting review.'}
                    </p>

                  </div>

                ) : (

                  <>

                    <p className="text-xs text-[#687B77]">
                      Select an action and provide a reason. All decisions are recorded
                      in the application history and audit log.
                    </p>

                    <div className="space-y-2">

                      <button
                        type="button"
                        onClick={() => {
                          setDecision('APPROVE')
                          setDecisionError('')
                          setDecisionSuccess('')
                        }}
                        className={`w-full min-h-11 rounded-lg text-sm font-medium flex items-center justify-center gap-2 ${
                          decision === 'APPROVE'
                            ? 'bg-[#176B63] text-white'
                            : 'border border-[#C9D6D2] text-[#176B63]'
                        }`}
                      >
                        <CheckCircle2 size={17} />
                        Approve Application
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setDecision('REQUEST_CORRECTION')
                          setDecisionError('')
                          setDecisionSuccess('')
                        }}
                        className={`w-full min-h-11 rounded-lg text-sm font-medium ${
                          decision === 'REQUEST_CORRECTION'
                            ? 'bg-[#2457A6] text-white'
                            : 'border border-[#C9D6D2] text-[#425653]'
                        }`}
                      >
                        Request Correction
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setDecision('REJECT')
                          setDecisionError('')
                          setDecisionSuccess('')
                        }}
                        className={`w-full min-h-11 rounded-lg text-sm font-medium flex items-center justify-center gap-2 ${
                          decision === 'REJECT'
                            ? 'bg-[#B42318] text-white'
                            : 'bg-[#FDECEC] text-[#B42318]'
                        }`}
                      >
                        <XCircle size={17} />
                        Reject Application
                      </button>

                      {!isEscalated && (

                        <button
                          type="button"
                          onClick={() => {
                            setDecision('ESCALATE')
                            setDecisionError('')
                            setDecisionSuccess('')
                          }}
                          className={`w-full min-h-11 rounded-lg text-sm font-medium ${
                            decision === 'ESCALATE'
                              ? 'bg-[#2457A6] text-white'
                              : 'border border-[#C9D6D2] text-[#2457A6]'
                          }`}
                        >
                          Escalate to Compliance Lead
                        </button>

                      )}

                    </div>

                    {decision && (

                      <div className="space-y-3 pt-3 border-t border-[#E1E9E6]">

                        <div>

                          <label className="block text-sm font-medium text-[#172B2A] mb-2">
                            Decision Reason *
                          </label>

                          <textarea
                            value={decisionReason}
                            onChange={(event) => setDecisionReason(event.target.value)}
                            rows={4}
                            maxLength={1000}
                            placeholder="Enter the reason for this decision (minimum 10 characters)..."
                            className="w-full rounded-lg border border-[#C9D6D2] p-3 text-sm text-[#172B2A] outline-none focus:border-[#176B63] resize-y"
                          />

                          <p className="text-xs text-[#687B77] mt-1 text-right">
                            {decisionReason.trim().length}/1000
                          </p>

                        </div>

                        <button
                          type="button"
                          disabled={
                            decisionLoading ||
                            decisionReason.trim().length < 10 ||
                            decisionReason.trim().length > 1000
                          }
                          onClick={handleDecisionSubmit}
                          className="w-full min-h-11 rounded-lg bg-[#176B63] text-white text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {decisionLoading
                            ? 'Submitting Decision...'
                            : 'Confirm Decision'}
                        </button>

                        <button
                          type="button"
                          disabled={decisionLoading}
                          onClick={() => {
                            setDecision('')
                            setDecisionReason('')
                            setDecisionError('')
                          }}
                          className="w-full text-sm text-[#687B77] hover:text-[#172B2A]"
                        >
                          Cancel
                        </button>

                      </div>

                    )}

                  </>

                )}

                <p className="text-xs text-[#687B77] text-center">
                  Application approval does not automatically issue or activate a WORKCRED Pass.
                </p>

              </div>

            </SectionCard>

          </div>

        </div>
      </main>
    </div>
  )
}

export default ProviderDetails
