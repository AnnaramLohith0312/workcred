
import { useCallback, useEffect, useState } from 'react'
import {
  ShieldCheck,
  AlertTriangle,
  Home,
  UserRound,
  BadgeCheck,
  ScanEye,
  MapPin,
  BriefcaseBusiness,
  Clock3,
  ArrowRight,
  FileText,
  CheckCircle2,
  UploadCloud,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Bell,
} from 'lucide-react'

import { Link, useNavigate } from 'react-router-dom'
import api from '../../lib/api'

// Session storage key used after successful worker registration.
const WORKER_ACCESS_TOKEN_KEY = 'workcred_access_token'

// Reusable application status badge.
function StatusBadge({ status }) {
  const styles = {
    IN_REVIEW: 'bg-amber-100 text-amber-800',
    ACTION_NEEDED: 'bg-amber-100 text-amber-800',
    APPROVED: 'bg-green-100 text-green-800',
    REJECTED: 'bg-red-100 text-red-800',
    DRAFT: 'bg-gray-100 text-gray-700',
    SUBMITTED: 'bg-blue-100 text-blue-800',
    AUTO_CHECKED: 'bg-blue-100 text-blue-800',
    ESCALATED: 'bg-purple-100 text-purple-800',
  }

  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${
        styles[status] || 'bg-gray-100 text-gray-700'
      }`}
    >
      {status ? status.replaceAll('_', ' ') : 'Not available'}
    </span>
  )
}

// Reusable document review status badge.
function DocumentReviewBadge({ status }) {
  const styles = {
    PENDING: 'bg-blue-100 text-blue-800',
    UNDER_REVIEW: 'bg-amber-100 text-amber-800',
    APPROVED: 'bg-green-100 text-green-800',
    REJECTED: 'bg-red-100 text-red-800',
    REUPLOAD_REQUIRED: 'bg-amber-100 text-amber-800',
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        styles[status] || 'bg-gray-100 text-gray-700'
      }`}
    >
      {status ? status.replaceAll('_', ' ') : 'PENDING'}
    </span>
  )
}

function formatDateTime(value) {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const DOCUMENT_TYPE_LABELS = {
  IDENTITY_PROOF: 'Identity Proof',
  ADDRESS_PROOF: 'Address Proof',
  SKILL_CERTIFICATE: 'Skill Certificate',
  EXPERIENCE_PROOF: 'Experience Proof',
  OTHER: 'Supporting Document',
}

// Reusable dashboard card.
function DashboardCard({ title, children }) {
  return (
    <article className="flex flex-col gap-3 rounded-xl border border-[#E1E9E6] bg-white p-5">
      <h2 className="text-base font-semibold text-[#172B2A]">
        {title}
      </h2>

      {children}
    </article>
  )
}

function WorkerDashboard() {
  const navigate = useNavigate()

  // Worker information fetched from the backend.
  const [worker, setWorker] = useState(null)
  const [historyPage, setHistoryPage] = useState(1)
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [statusAlertsEnabled, setStatusAlertsEnabled] = useState(false)

  // Loading and error states.
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Fetch the authenticated worker's profile and dashboard summary.
  const loadWorkerProfile = useCallback(
    async (targetPage = historyPage) => {
      const token = sessionStorage.getItem(WORKER_ACCESS_TOKEN_KEY)

      // No worker access token means the user must authenticate.
      if (!token) {
        navigate('/worker/auth', { replace: true })
        return
      }

      try {
        setLoading(true)
        setError('')

        const [profileRes, notifRes] = await Promise.all([
          api.get('/workers/me', {
            params: {
              historyPage: targetPage,
              historyLimit: 5,
            },
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }),
          api
            .get('/workers/me/notifications', {
              params: { page: 1, limit: 10 },
              headers: {
                Authorization: `Bearer ${token}`,
              },
            })
            .catch(() => null),
        ])

        if (!profileRes.data?.data) {
          throw new Error(
            'Worker profile was not returned by the server.'
          )
        }

        setWorker(profileRes.data.data)

        if (notifRes?.data?.data) {
          setNotifications(notifRes.data.data.notifications || [])
          setUnreadCount(notifRes.data.data.unreadCount || 0)
          setStatusAlertsEnabled(Boolean(notifRes.data.data.statusAlertsEnabled))
        }
      } catch (requestError) {
        // Invalid or expired access token.
        if (requestError.response?.status === 401) {
          sessionStorage.removeItem(WORKER_ACCESS_TOKEN_KEY)
          navigate('/worker/auth', { replace: true })
          return
        }

        // Display other API or server errors.
        setError(
          requestError.response?.data?.message ||
            requestError.message ||
            'Unable to load your WORKCRED profile. Please try again.'
        )
      } finally {
        setLoading(false)
      }
    },
    [historyPage, navigate]
  )

  useEffect(() => {
    loadWorkerProfile(historyPage)
  }, [historyPage, loadWorkerProfile])

  async function handleMarkNotificationRead(notificationId) {
    try {
      await api.patch(`/workers/me/notifications/${notificationId}/read`)
      setNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, isRead: true } : n))
      )
      setUnreadCount((c) => Math.max(0, c - 1))
    } catch {
      // Non-blocking UI action
    }
  }

  async function handleMarkAllRead() {
    try {
      await api.patch('/workers/me/notifications/read-all')
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })))
      setUnreadCount(0)
    } catch {
      // Non-blocking UI action
    }
  }

  // Extract worker information from the API response.
  const fullName = worker?.fullName || 'Welcome to WORKCRED'
  const trade = worker?.primaryTrade || 'Trade not available'
  const locality = worker?.workingLocality || 'Location not available'
  const workAffiliationLabel =
    worker?.workAffiliation === 'AGENCY_LINKED'
      ? 'Agency-linked'
      : worker?.workAffiliation === 'INDEPENDENT'
        ? 'Independent'
        : null

  const applicationId = worker?.applicationId
  const applicationStatus = worker?.applicationStatus
  const applicationSubmittedAt = formatDateTime(worker?.applicationSubmittedAt)
  const verificationTier = worker?.verificationTier
  const passStatus = worker?.passStatus
  const passId = worker?.passId

  const documents = Array.isArray(worker?.documents) ? worker.documents : []
  const documentSummary = worker?.documentSummary || {
    total: documents.length,
    pending: 0,
    underReview: 0,
    approved: 0,
    rejected: 0,
    reuploadRequired: 0,
  }
  const profileCompletion = worker?.profileCompletion || null
  const correctionRequests = worker?.correctionRequests || {
    hasOutstanding: applicationStatus === 'ACTION_NEEDED',
    applicationReason: null,
    requestedAt: null,
    documentCorrections: [],
  }
  const timeline = Array.isArray(worker?.timeline?.items)
    ? worker.timeline.items
    : []
  const timelinePagination = worker?.timeline?.pagination || {
    currentPage: 1,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  }

  // Application status descriptions.
  const statusDescriptions = {
    DRAFT:
      'Your application is saved as a draft. Complete the required steps before submitting it.',

    SUBMITTED:
      'Your application has been submitted and is awaiting the next processing step.',

    AUTO_CHECKED:
      'Initial automated checks have been recorded. Further review may still be required.',

    IN_REVIEW:
      'Your application is currently being reviewed by the WORKCRED operations team.',

    ACTION_NEEDED:
      'Additional information or a correction is required. Please review the requested action.',

    APPROVED:
      'Your application has been approved. Check your Pass status separately.',

    REJECTED:
      'Your application was not approved. Review the available explanation or contact support.',

    ESCALATED:
      'Your application has been escalated for additional review.',
  }

  const applicationDescription =
    statusDescriptions[applicationStatus] ||
    'Your application information will appear here once your account is connected.'

  // Verification tier labels.
  const tierLabels = {
    TIER_0: 'Tier 0 — Registered Profile',
    TIER_1: 'Tier 1 — ID & Document Verified',
    TIER_2: 'Tier 2 — Verified Pro',
    TIER_3: 'Tier 3 — High-Trust Cleared',
  }

  // Pass status descriptions.
  const passDescriptions = {
    NOT_ISSUED: 'A WORKCRED Pass has not been issued.',

    ACTIVE:
      'Your Pass is active. Access and sharing depend on its current validity.',

    EXPIRED: 'Your previously issued Pass has expired.',

    SUSPENDED: 'Your Pass is currently suspended.',

    REVOKED: 'Your Pass has been revoked.',
  }

  // Loading screen.
  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F4F7F6] p-6">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#D5E6E1] border-t-[#176B63]" />

          <p className="mt-4 text-sm font-medium text-[#425653]">
            Loading your WORKCRED dashboard...
          </p>
        </div>
      </main>
    )
  }

  // Error screen.
  if (error) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F4F7F6] p-6">
        <div className="w-full max-w-md rounded-xl border border-[#E1E9E6] bg-white p-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
            <ShieldCheck size={25} />
          </div>

          <h1 className="mt-4 text-xl font-bold text-[#172B2A]">
            Unable to load dashboard
          </h1>

          <p className="mt-2 text-sm leading-6 text-[#687B77]">
            {error}
          </p>

          <button
            type="button"
            onClick={() => loadWorkerProfile(historyPage)}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#176B63] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#123B3A]"
          >
            <RefreshCw size={15} />
            Try Again
          </button>

          <button
            type="button"
            onClick={() => navigate('/worker/auth')}
            className="ml-2 mt-5 rounded-lg border border-[#D5E1DD] px-5 py-2.5 text-sm font-semibold text-[#425653] hover:bg-[#F4F7F6]"
          >
            Back to Login
          </button>
        </div>
      </main>
    )
  }

  // Dashboard UI.
  return (
    <div className="min-h-screen bg-[#F4F7F6] pb-24 font-sans text-[#172B2A] md:pb-8">

      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-[#E1E9E6] bg-white px-5 py-3">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">

          <Link to="/worker/dashboard" className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#123B3A] text-white">
              <ShieldCheck size={21} />
            </div>

            <span className="text-lg font-bold tracking-tight text-[#123B3A]">
              WORKCRED
            </span>
          </Link>

          {/* Desktop navigation */}
          <nav className="hidden items-center gap-2 md:flex">
            <Link
              to="/worker/dashboard"
              className="rounded-lg bg-[#E5F3F0] px-3 py-2 text-sm font-semibold text-[#123B3A]"
            >
              Home
            </Link>

            <Link
              to="/worker/account/profile"
              className="rounded-lg px-3 py-2 text-sm text-[#425653] hover:bg-[#F4F7F6]"
            >
              Profile
            </Link>

            <Link
              to="/worker/pass"
              className="rounded-lg px-3 py-2 text-sm text-[#425653] hover:bg-[#F4F7F6]"
            >
              Pass
            </Link>

            <Link
              to="/verify"
              className="rounded-lg px-3 py-2 text-sm text-[#425653] hover:bg-[#F4F7F6]"
            >
              Public Verify
            </Link>
          </nav>

          <span className="rounded-full bg-[#FFF4D6] px-3 py-1 text-xs font-semibold text-[#765B2D]">
            Account Dashboard
          </span>

        </div>
      </header>

      {/* Main content */}
      <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-5 py-8">

        {/* Greeting */}
        <section className="flex flex-col gap-2">

          <h1 className="text-2xl font-bold tracking-tight text-[#172B2A] md:text-3xl">
            Namaste, {fullName}
          </h1>

          <div className="flex flex-wrap items-center gap-3 text-sm text-[#687B77]">

            <span className="flex items-center gap-1.5">
              <BriefcaseBusiness size={15} />
              {trade}
            </span>

            <span className="flex items-center gap-1.5">
              <MapPin size={15} />
              {locality}
            </span>

            {workAffiliationLabel && (
              <span className="rounded-full bg-[#E5F3F0] px-2.5 py-0.5 text-xs font-semibold text-[#123B3A]">
                {workAffiliationLabel}
              </span>
            )}

            {typeof worker?.yearsOfExperience === 'number' && (
              <span className="text-xs font-medium text-[#425653]">
                {worker.yearsOfExperience} yrs experience
              </span>
            )}

          </div>

        </section>

        {/* Dashboard grid */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">

          {/* Left column */}
          <div className="flex flex-col gap-5 lg:col-span-7">
            
{/* Action Needed Alert */}
{(applicationStatus === 'ACTION_NEEDED' || correctionRequests.hasOutstanding) && (
  <section className="rounded-xl border border-[#F0D9A6] bg-[#FFF4D6] p-5">
    <div className="flex items-start gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-[#B7791F]">
        <AlertTriangle size={22} />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div>
          <h2 className="text-base font-bold text-[#765B2D]">
            Action Required
          </h2>

          <p className="mt-1 text-sm leading-6 text-[#425653]">
            {correctionRequests.applicationReason ||
              'Your application requires an additional document or correction. Please review the requested action.'}
          </p>

          {correctionRequests.documentCorrections?.length > 0 && (
            <ul className="mt-2 space-y-1 text-xs text-[#765B2D]">
              {correctionRequests.documentCorrections.map((item) => (
                <li key={item.documentId}>
                  • <span className="font-semibold">{DOCUMENT_TYPE_LABELS[item.documentType] || item.documentType}:</span>{' '}
                  {item.reason}
                </li>
              ))}
            </ul>
          )}
        </div>

        <Link
          to="/worker/action-needed"
          className="inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-lg bg-[#176B63] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#123B3A]"
        >
          View Correction Request
          <ArrowRight size={16} />
        </Link>
      </div>
    </div>
  </section>
)}

            {/* Application status */}
            <DashboardCard title="Application Overview">

              <div className="flex flex-wrap items-start justify-between gap-3">

                <div>
                  <p className="text-xs text-[#687B77]">
                    Application Reference
                  </p>

                  <p className="mt-1 font-semibold">
                    {applicationId || 'Not available'}
                  </p>

                  <p className="mt-1 text-xs text-[#687B77]">
                    {applicationSubmittedAt
                      ? `Submitted on ${applicationSubmittedAt}`
                      : 'Not yet submitted'}
                  </p>
                </div>

                <StatusBadge status={applicationStatus} />

              </div>

              <p className="text-sm leading-6 text-[#425653]">
                {applicationDescription}
              </p>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E1E9E6] pt-4">

                <span className="text-xs text-[#687B77]">
                  Profile completion and verification are separate.
                </span>

                <Link
                  to={applicationStatus === 'DRAFT' ? '/worker/review' : '/worker/account/profile'}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#176B63] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#123B3A]"
                >
                  {applicationStatus === 'DRAFT' ? 'Complete & submit' : 'View application'}
                  <ArrowRight size={16} />
                </Link>

              </div>

            </DashboardCard>

            {/* Document upload & review status */}
            <DashboardCard title="Documents & Review Status">

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#687B77]">
                <span>
                  {documentSummary.total} uploaded · {documentSummary.approved} approved ·{' '}
                  {documentSummary.pending + documentSummary.underReview} pending review
                </span>

                {(applicationStatus === 'DRAFT' || applicationStatus === 'ACTION_NEEDED') && (
                  <Link
                    to="/worker/documents"
                    className="inline-flex items-center gap-1 font-semibold text-[#176B63] hover:underline"
                  >
                    <UploadCloud size={14} />
                    Manage documents
                  </Link>
                )}
              </div>

              {documents.length > 0 ? (
                <ul className="flex flex-col gap-3">
                  {documents.map((doc) => (
                    <li
                      key={doc.id}
                      className="flex flex-col gap-1.5 rounded-lg border border-[#E1E9E6] bg-[#F8FAF9] p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <FileText size={16} className="shrink-0 text-[#176B63]" />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#172B2A]">
                              {DOCUMENT_TYPE_LABELS[doc.documentType] || doc.documentType}
                            </p>
                            <p className="truncate text-xs text-[#687B77]">
                              {doc.originalFileName}
                            </p>
                          </div>
                        </div>

                        <DocumentReviewBadge status={doc.reviewStatus} />
                      </div>

                      {doc.reviewNote && (
                        <p className="rounded bg-white px-2.5 py-1.5 text-xs text-[#425653]">
                          Reviewer note: {doc.reviewNote}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-[#C9D6D2] py-6 text-center">
                  <UploadCloud size={24} className="text-[#687B77]" />
                  <p className="text-sm font-medium text-[#172B2A]">
                    No documents uploaded yet
                  </p>
                  <p className="text-xs text-[#687B77]">
                    Upload your identity document to prepare your application for review.
                  </p>
                  <Link
                    to="/worker/documents"
                    className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-[#176B63] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#123B3A]"
                  >
                    Upload documents
                    <ArrowRight size={14} />
                  </Link>
                </div>
              )}

            </DashboardCard>

            {/* Timeline */}
            <DashboardCard title="Application & Verification Timeline">

              {timeline.length > 0 ? (

                <>
                  <ol className="flex flex-col gap-4">

                    {timeline.map((item, index) => (
                      <li
                        key={item.id || index}
                        className="flex gap-3"
                      >

                        <div className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-[#176B63]" />

                        <div className="min-w-0">

                          <p className="text-sm font-semibold text-[#172B2A]">
                            {item.title || (item.newStatus ? item.newStatus.replaceAll('_', ' ') : 'Status update')}
                          </p>

                          {(item.description || item.reason) && (
                            <p className="mt-1 text-sm leading-5 text-[#687B77]">
                              {item.description || item.reason}
                            </p>
                          )}

                          {item.changedAt && (
                            <p className="mt-1 text-xs text-[#687B77]">
                              {formatDateTime(item.changedAt)}
                            </p>
                          )}

                        </div>

                      </li>
                    ))}

                  </ol>

                  {timelinePagination.totalPages > 1 && (
                    <div className="flex items-center justify-between border-t border-[#E1E9E6] pt-3 text-xs">
                      <button
                        type="button"
                        disabled={!timelinePagination.hasPreviousPage}
                        onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                        className="inline-flex items-center gap-1 rounded-md border border-[#D5E1DD] px-2.5 py-1.5 font-semibold text-[#425653] disabled:opacity-40"
                      >
                        <ChevronLeft size={14} />
                        Previous
                      </button>

                      <span className="text-[#687B77]">
                        Page {timelinePagination.currentPage} of {timelinePagination.totalPages}
                      </span>

                      <button
                        type="button"
                        disabled={!timelinePagination.hasNextPage}
                        onClick={() => setHistoryPage((p) => p + 1)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#D5E1DD] px-2.5 py-1.5 font-semibold text-[#425653] disabled:opacity-40"
                      >
                        Next
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  )}
                </>

              ) : (

                <div className="flex flex-col items-center gap-2 py-6 text-center">

                  <Clock3 size={25} className="text-[#687B77]" />

                  <p className="text-sm font-medium">
                    No timeline events available
                  </p>

                  <p className="text-xs text-[#687B77]">
                    Application updates will appear here when recorded.
                  </p>

                </div>

              )}

            </DashboardCard>

          </div>

          {/* Right column */}
          <div className="flex flex-col gap-5 lg:col-span-5">

            {/* In-App Notifications */}
            <DashboardCard title="Notifications">
              <div className="flex items-center justify-between text-xs text-[#687B77]">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Bell size={14} className="text-[#176B63]" />
                  {unreadCount} unread in-app alert{unreadCount === 1 ? '' : 's'}
                </span>

                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="font-semibold text-[#176B63] hover:underline"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              {notifications.length > 0 ? (
                <ul className="flex flex-col gap-2.5">
                  {notifications.map((notif) => (
                    <li
                      key={notif.id}
                      className={`rounded-lg border p-3 text-xs ${
                        notif.isRead
                          ? 'border-[#E1E9E6] bg-[#F8FAF9]'
                          : 'border-[#B7DFD5] bg-[#E5F3F0]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold text-[#172B2A]">
                          {notif.title}
                        </p>
                        {!notif.isRead && (
                          <button
                            type="button"
                            onClick={() => handleMarkNotificationRead(notif.id)}
                            className="shrink-0 font-semibold text-[#176B63] hover:underline"
                          >
                            Mark read
                          </button>
                        )}
                      </div>
                      <p className="mt-1 leading-5 text-[#425653]">
                        {notif.message}
                      </p>
                      {notif.createdAt && (
                        <p className="mt-1 text-[11px] text-[#687B77]">
                          {formatDateTime(notif.createdAt)}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-3 text-xs text-[#687B77]">
                  {statusAlertsEnabled
                    ? 'No notifications recorded yet. Status updates will appear here.'
                    : 'Status alerts consent is currently off. In-app status notifications are not generated.'}
                </p>
              )}
            </DashboardCard>

            {/* Profile Completion */}
            {profileCompletion && (
              <DashboardCard title="Profile Completion">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-[#172B2A]">
                    {profileCompletion.completedSteps} of {profileCompletion.totalSteps} items complete
                  </span>
                  <span className="font-bold text-[#176B63]">
                    {profileCompletion.percentage}%
                  </span>
                </div>

                <div
                  className="h-2.5 w-full overflow-hidden rounded-full bg-[#E5F3F0]"
                  role="progressbar"
                  aria-valuenow={profileCompletion.percentage}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="h-full rounded-full bg-[#176B63] transition-all"
                    style={{ width: `${profileCompletion.percentage}%` }}
                  />
                </div>

                {profileCompletion.missingItems?.length > 0 ? (
                  <p className="text-xs leading-5 text-[#687B77]">
                    Remaining: {profileCompletion.missingItems.join(', ')}
                  </p>
                ) : (
                  <p className="flex items-center gap-1.5 text-xs font-medium text-[#176B63]">
                    <CheckCircle2 size={14} />
                    All required profile items are recorded.
                  </p>
                )}
              </DashboardCard>
            )}

            {/* Verification tier */}
            <DashboardCard title="Verification Tier">

              <div className="flex items-center gap-3">

                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#E5F3F0] text-[#176B63]">
                  <ShieldCheck size={22} />
                </div>

                <div>
                  <p className="text-sm font-semibold">
                    {tierLabels[verificationTier] || 'Not available'}
                  </p>

                  <p className="mt-1 text-xs text-[#687B77]">
                    Verification progress
                  </p>
                </div>

              </div>

              <p className="text-sm leading-6 text-[#425653]">
                Verification status reflects checks actually completed and recorded by authorised reviewers.
              </p>

            </DashboardCard>

            {/* WORKCRED Pass */}
            <DashboardCard title="WORKCRED Pass">

              <div className="flex items-center gap-3">

                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#E5F3F0] text-[#176B63]">
                  <BadgeCheck size={22} />
                </div>

                <div>
                  <p className="text-sm font-semibold">
                    {passStatus === 'ACTIVE' && passId
                      ? `ACTIVE · ${passId}`
                      : passStatus || 'Not available'}
                  </p>

                  <p className="mt-1 text-xs text-[#687B77]">
                    Pass issuance status
                  </p>
                </div>

              </div>

              <p className="text-sm leading-6 text-[#425653]">
                {passDescriptions[passStatus] ||
                  'Pass information will appear when the account data is loaded.'}
              </p>

              <Link
                to="/worker/pass"
                className="inline-flex items-center gap-2 self-start text-sm font-semibold text-[#176B63]"
              >
                View Pass details
                <ArrowRight size={16} />
              </Link>

            </DashboardCard>

            {/* Profile shortcut */}
            <DashboardCard title="Professional Profile">

              <div className="flex items-center gap-3">

                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#E5F3F0] text-[#176B63]">
                  <UserRound size={21} />
                </div>

                <div>
                  <p className="text-sm font-semibold">
                    Skills & experience
                  </p>

                  <p className="mt-1 text-xs text-[#687B77]">
                    Manage your professional information.
                  </p>
                </div>

              </div>

              <div className="flex flex-wrap items-center gap-4">
                <Link
                  to="/worker/account/profile"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#176B63]"
                >
                  View profile
                  <ArrowRight size={16} />
                </Link>

                <Link
                  to="/worker/portfolio"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-[#176B63]"
                >
                  Work portfolio
                  <ArrowRight size={16} />
                </Link>

                {applicationStatus === 'DRAFT' && (
                  <Link
                    to="/worker/profile"
                    className="inline-flex items-center gap-1 text-sm font-semibold text-[#425653] hover:text-[#176B63]"
                  >
                    Edit draft
                  </Link>
                )}
              </div>

            </DashboardCard>

          </div>

        </div>

      </main>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Worker navigation"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-[#E1E9E6] bg-white md:hidden"
      >

        <div className="mx-auto grid max-w-md grid-cols-4">

          <Link
            to="/worker/dashboard"
            className="flex flex-col items-center gap-1 py-3 text-[#176B63]"
          >
            <Home size={20} />
            <span className="text-xs font-semibold">Home</span>
          </Link>

          <Link
            to="/worker/account/profile"
            className="flex flex-col items-center gap-1 py-3 text-[#687B77]"
          >
            <UserRound size={20} />
            <span className="text-xs">Profile</span>
          </Link>

          <Link
            to="/worker/pass"
            className="flex flex-col items-center gap-1 py-3 text-[#687B77]"
          >
            <BadgeCheck size={20} />
            <span className="text-xs">Pass</span>
          </Link>

          <Link
            to="/verify"
            className="flex flex-col items-center gap-1 py-3 text-[#687B77]"
          >
            <ScanEye size={20} />
            <span className="text-xs">Verify</span>
          </Link>

        </div>

      </nav>

    </div>
  )
}

export default WorkerDashboard
