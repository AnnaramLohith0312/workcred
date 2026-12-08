
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Search,
  RefreshCw,
  ClipboardList,
  Clock3,
  ShieldAlert,
  FileWarning,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  FileSearch,
  Filter,
  FileCheck2,
  UserCheck,
} from 'lucide-react'

import api from '../../lib/api'

const STATUS_OPTIONS = [
  { value: '', label: 'All Review Applications' },
  { value: 'SUBMITTED', label: 'Submitted' },
  { value: 'AUTO_CHECKED', label: 'Auto Checked' },
  { value: 'IN_REVIEW', label: 'In Review' },
  { value: 'ACTION_NEEDED', label: 'Awaiting Correction' },
  { value: 'ESCALATED', label: 'Escalated' },
]

const TIER_OPTIONS = [
  { value: '', label: 'All Tiers' },
  { value: 'TIER_0', label: 'Tier 0' },
  { value: 'TIER_1', label: 'Tier 1' },
  { value: 'TIER_2', label: 'Tier 2' },
  { value: 'TIER_3', label: 'Tier 3' },
]

const SORT_OPTIONS = [
  { value: 'submittedAt_asc', label: 'Oldest Submitted' },
  { value: 'submittedAt_desc', label: 'Newest Submitted' },
  { value: 'createdAt_desc', label: 'Newest Created' },
  { value: 'createdAt_asc', label: 'Oldest Created' },
]

const TRADE_OPTIONS = [
  { value: '', label: 'All Trades' },
  { value: 'electrician', label: 'Electrician' },
  { value: 'plumber', label: 'Plumber' },
  { value: 'ac', label: 'AC Technician' },
  { value: 'carpenter', label: 'Carpenter' },
  { value: 'painter', label: 'Painter' },
  { value: 'cleaning', label: 'Cleaning' },
  { value: 'beauty', label: 'Beauty' },
]

const STATUS_STYLES = {
  SUBMITTED: 'bg-blue-50 text-blue-700 border-blue-200',
  AUTO_CHECKED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  IN_REVIEW: 'bg-amber-50 text-amber-700 border-amber-200',
  ACTION_NEEDED: 'bg-orange-50 text-orange-700 border-orange-200',
  ESCALATED: 'bg-red-50 text-red-700 border-red-200',
}

const formatLabel = (value) => {
  if (!value) return 'Not available'

  return value
    .replaceAll('_', ' ')
    .toLowerCase()
    .replace(/\b\w/g, (character) => character.toUpperCase())
}

const formatDate = (value) => {
  if (!value) return 'Not submitted'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return 'Not available'

  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

const SummaryCard = ({ title, count, icon: Icon, description }) => (
  <div className="rounded-xl border border-[var(--line)] bg-white p-5">
    <div className="flex items-center justify-between">
      <p className="text-sm font-medium text-[var(--ink-500)]">{title}</p>
      <Icon size={20} className="text-[var(--brand-700)]" />
    </div>

    <p className="mt-4 text-3xl font-semibold text-[var(--ink-950)]">
      {count ?? 0}
    </p>

    <p className="mt-1 text-xs text-[var(--ink-500)]">{description}</p>
  </div>
)

const ReviewQueue = () => {
  const navigate = useNavigate()

  const [providers, setProviders] = useState([])
  const [statusCounts, setStatusCounts] = useState({
    SUBMITTED: 0,
    AUTO_CHECKED: 0,
    IN_REVIEW: 0,
    ACTION_NEEDED: 0,
    ESCALATED: 0,
  })
  const [workload, setWorkload] = useState({
    pendingDocumentReviews: 0,
    myRecordedActions: 0,
  })

  const [pagination, setPagination] = useState({
    currentPage: 1,
    pageSize: 10,
    totalRecords: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPreviousPage: false,
  })

  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [applicationStatus, setApplicationStatus] = useState('')
  const [primaryTrade, setPrimaryTrade] = useState('')
  const [verificationTier, setVerificationTier] = useState('')
  const [submittedFrom, setSubmittedFrom] = useState('')
  const [submittedTo, setSubmittedTo] = useState('')
  const [pendingDocumentsOnly, setPendingDocumentsOnly] = useState(false)
  const [sortBy, setSortBy] = useState('submittedAt_asc')

  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim())
    }, 400)

    return () => clearTimeout(timer)
  }, [searchInput])

  const fetchReviewQueue = useCallback(async (page = 1, isRefresh = false) => {
    try {
      setError('')

      if (isRefresh) {
        setRefreshing(true)
      } else {
        setLoading(true)
      }

      const response = await api.get('/admin/review-queue', {
        params: {
          page,
          limit: 10,
          sortBy,
          ...(search && { search }),
          ...(applicationStatus && { applicationStatus }),
          ...(primaryTrade && { primaryTrade }),
          ...(verificationTier && { verificationTier }),
          ...(submittedFrom && { submittedFrom }),
          ...(submittedTo && { submittedTo }),
          ...(pendingDocumentsOnly && { pendingDocumentsOnly: 'true' }),
        },
      })

      const data = response.data.data

      setProviders(data.providers || [])
      setStatusCounts(data.statusCounts || {})
      setWorkload(data.workload || { pendingDocumentReviews: 0, myRecordedActions: 0 })
      setPagination(data.pagination || {})
    } catch (err) {
      if (err.response?.status === 401 || err.response?.status === 403) {
        sessionStorage.removeItem('workcred_admin_access_token')
        sessionStorage.removeItem('workcred_admin_profile')
        navigate('/admin/login', { replace: true })
        return
      }

      setError(
        err.response?.data?.message ||
        'Unable to retrieve the review queue. Please try again.'
      )
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [
    search,
    applicationStatus,
    primaryTrade,
    verificationTier,
    submittedFrom,
    submittedTo,
    pendingDocumentsOnly,
    sortBy,
    navigate,
  ])

  useEffect(() => {
    fetchReviewQueue(1)
  }, [fetchReviewQueue])

  const changePage = (page) => {
    fetchReviewQueue(page)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const openProvider = (providerId) => {
    navigate(`/admin/providers/${providerId}`)
  }

  return (
    <div className="min-h-screen space-y-6 bg-[var(--canvas)] p-4 sm:p-6 lg:p-8">

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--brand-700)]">
            Administration
          </p>

          <h1 className="mt-2 text-2xl font-semibold text-[var(--ink-950)]">
            Application Review Queue
          </h1>

          <p className="mt-2 text-sm text-[var(--ink-500)]">
            Review and process submitted professional applications.
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchReviewQueue(pagination.currentPage || 1, true)}
          disabled={loading || refreshing}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--line-strong)] bg-white px-4 py-2.5 text-sm font-medium text-[var(--ink-700)] hover:bg-[var(--brand-100)] disabled:opacity-50"
        >
          <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <SummaryCard
          title="Pending"
          count={(statusCounts.SUBMITTED || 0) + (statusCounts.AUTO_CHECKED || 0)}
          icon={ClipboardList}
          description="Submitted & auto checked"
        />

        <SummaryCard
          title="In Review"
          count={statusCounts.IN_REVIEW}
          icon={Clock3}
          description="Currently under review"
        />

        <SummaryCard
          title="Corrections"
          count={statusCounts.ACTION_NEEDED}
          icon={FileWarning}
          description="Awaiting worker update"
        />

        <SummaryCard
          title="Escalated"
          count={statusCounts.ESCALATED}
          icon={ShieldAlert}
          description="Compliance Lead queue"
        />

        <SummaryCard
          title="Pending Docs"
          count={workload.pendingDocumentReviews}
          icon={FileCheck2}
          description="Documents awaiting review"
        />

        <SummaryCard
          title="My Decisions"
          count={workload.myRecordedActions}
          icon={UserCheck}
          description="Your recorded review actions"
        />
      </div>

      <div className="rounded-xl border border-[var(--line)] bg-white p-4 sm:p-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Filter size={17} className="text-[var(--brand-700)]" />
            <h2 className="text-sm font-semibold text-[var(--ink-950)]">
              Search and Filters
            </h2>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--ink-700)]">
            <input
              type="checkbox"
              checked={pendingDocumentsOnly}
              onChange={(event) => setPendingDocumentsOnly(event.target.checked)}
              className="rounded border-[var(--line-strong)]"
            />
            Pending documents only
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 lg:grid-cols-6">
          <div className="relative md:col-span-2">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-500)]"
            />

            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search name, locality, or application ID"
              className="w-full rounded-lg border border-[var(--line-strong)] py-2.5 pl-10 pr-3 text-sm outline-none focus:border-[var(--brand-600)]"
            />
          </div>

          <select
            value={applicationStatus}
            onChange={(event) => setApplicationStatus(event.target.value)}
            className="rounded-lg border border-[var(--line-strong)] bg-white px-3 py-2.5 text-sm outline-none focus:border-[var(--brand-600)]"
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <select
            value={primaryTrade}
            onChange={(event) => setPrimaryTrade(event.target.value)}
            className="rounded-lg border border-[var(--line-strong)] bg-white px-3 py-2.5 text-sm outline-none focus:border-[var(--brand-600)]"
          >
            {TRADE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <select
            value={verificationTier}
            onChange={(event) => setVerificationTier(event.target.value)}
            className="rounded-lg border border-[var(--line-strong)] bg-white px-3 py-2.5 text-sm outline-none focus:border-[var(--brand-600)]"
          >
            {TIER_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(event) => setSortBy(event.target.value)}
            className="rounded-lg border border-[var(--line-strong)] bg-white px-3 py-2.5 text-sm outline-none focus:border-[var(--brand-600)]"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="flex flex-col gap-1 text-xs text-[var(--ink-500)]">
            Submitted from
            <input
              type="date"
              value={submittedFrom}
              onChange={(event) => setSubmittedFrom(event.target.value)}
              className="rounded-lg border border-[var(--line-strong)] px-3 py-2 text-sm text-[var(--ink-950)] outline-none focus:border-[var(--brand-600)]"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs text-[var(--ink-500)]">
            Submitted to
            <input
              type="date"
              value={submittedTo}
              onChange={(event) => setSubmittedTo(event.target.value)}
              className="rounded-lg border border-[var(--line-strong)] px-3 py-2 text-sm text-[var(--ink-950)] outline-none focus:border-[var(--brand-600)]"
            />
          </label>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[var(--line)] bg-white">
        <div className="flex flex-col justify-between gap-2 border-b border-[var(--line)] px-5 py-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-semibold text-[var(--ink-950)]">
              Applications
            </h2>

            <p className="mt-1 text-xs text-[var(--ink-500)]">
              {pagination.totalRecords || 0} matching applications
            </p>
          </div>

          <span className="text-xs text-[var(--ink-500)]">
            Oldest submissions appear first
          </span>
        </div>

        {error && (
          <div className="m-5 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4">
            <AlertCircle size={19} className="mt-0.5 text-red-600" />

            <div className="flex-1">
              <p className="text-sm font-medium text-red-800">{error}</p>

              <button
                type="button"
                onClick={() => fetchReviewQueue(1)}
                className="mt-2 text-xs font-semibold text-red-700 underline"
              >
                Try again
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <div className="p-12 text-center text-sm text-[var(--ink-500)]">
            Loading applications...
          </div>
        ) : providers.length === 0 && !error ? (
          <div className="px-5 py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[var(--brand-100)]">
              <FileSearch size={25} className="text-[var(--brand-700)]" />
            </div>

            <h3 className="mt-4 font-semibold text-[var(--ink-950)]">
              No applications awaiting review
            </h3>

            <p className="mx-auto mt-2 max-w-md text-sm text-[var(--ink-500)]">
              There are currently no applications matching these filters.
              New applications will appear here after workers submit them.
            </p>
          </div>
        ) : !error ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left">
                <thead className="bg-[var(--canvas)] text-xs uppercase tracking-wide text-[var(--ink-500)]">
                  <tr>
                    <th className="px-5 py-4 font-medium">Provider</th>
                    <th className="px-5 py-4 font-medium">Application ID</th>
                    <th className="px-5 py-4 font-medium">Trade & Tier</th>
                    <th className="px-5 py-4 font-medium">Submitted</th>
                    <th className="px-5 py-4 font-medium">Pending Docs</th>
                    <th className="px-5 py-4 font-medium">Status</th>
                    <th className="px-5 py-4 font-medium">Action</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[var(--line)]">
                  {providers.map((provider) => (
                    <tr key={provider.id} className="hover:bg-[var(--canvas)]">
                      <td className="px-5 py-4">
                        <p className="text-sm font-semibold text-[var(--ink-950)]">
                          {provider.fullName}
                        </p>

                        <p className="mt-1 text-xs text-[var(--ink-500)]">
                          {provider.workingLocality || 'Locality unavailable'}
                        </p>
                      </td>

                      <td className="px-5 py-4 text-sm text-[var(--ink-700)]">
                        {provider.applicationId || 'Not available'}
                      </td>

                      <td className="px-5 py-4 text-sm text-[var(--ink-700)]">
                        <p>{formatLabel(provider.primaryTrade)}</p>
                        <p className="mt-0.5 text-xs text-[var(--ink-500)]">
                          {provider.verificationTier?.replace('_', ' ') || 'TIER 0'}
                        </p>
                      </td>

                      <td className="px-5 py-4 text-sm text-[var(--ink-700)]">
                        {formatDate(provider.applicationSubmittedAt)}
                      </td>

                      <td className="px-5 py-4 text-sm text-[var(--ink-700)]">
                        {provider.pendingDocumentsCount > 0 ? (
                          <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                            {provider.pendingDocumentsCount} pending
                          </span>
                        ) : (
                          <span className="text-xs text-[var(--ink-500)]">0</span>
                        )}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${
                            STATUS_STYLES[provider.applicationStatus] ||
                            'border-gray-200 bg-gray-50 text-gray-700'
                          }`}
                        >
                          {formatLabel(provider.applicationStatus)}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <button
                          type="button"
                          onClick={() => openProvider(provider.id)}
                          className="rounded-lg border border-[var(--line-strong)] px-3 py-2 text-xs font-semibold text-[var(--brand-700)] hover:bg-[var(--brand-100)]"
                        >
                          {provider.canResolve
                            ? 'Review Application'
                            : provider.applicationStatus === 'ESCALATED'
                              ? 'View (Compliance Lead)'
                              : 'View Details'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col justify-between gap-3 border-t border-[var(--line)] px-5 py-4 sm:flex-row sm:items-center">
              <p className="text-xs text-[var(--ink-500)]">
                Page {pagination.currentPage} of {pagination.totalPages}
              </p>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={!pagination.hasPreviousPage}
                  onClick={() => changePage(pagination.currentPage - 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--line-strong)] px-3 py-2 text-xs disabled:opacity-40"
                >
                  <ChevronLeft size={15} />
                  Previous
                </button>

                <button
                  type="button"
                  disabled={!pagination.hasNextPage}
                  onClick={() => changePage(pagination.currentPage + 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--line-strong)] px-3 py-2 text-xs disabled:opacity-40"
                >
                  Next
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  )
}

export default ReviewQueue
