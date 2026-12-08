
import { useEffect, useState } from 'react'
import {
  ScrollText,
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  AlertCircle,
  Clock3,
  UserRound,
} from 'lucide-react'
import api from '../../lib/api'

const ACTIONS = [
  'ADMIN_LOGIN_SUCCESS',
  'PROVIDER_DETAILS_VIEWED',
  'APPLICATION_STATUS_CHANGED',
  'CORRECTION_REQUESTED',
  'APPLICATION_ESCALATED',
  'WORKCRED_PASS_STATUS_CHANGED',
  'ADMIN_ACCOUNT_CHANGED',
]

const formatLabel = (value) => {
  if (!value) return '—'

  return String(value)
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

const formatDate = (value) => {
  if (!value) return '—'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return '—'

  return date.toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

function AuditLogs() {
  const [logs, setLogs] = useState([])
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 0,
    totalRecords: 0,
    hasNextPage: false,
    hasPreviousPage: false,
  })

  const [search, setSearch] = useState('')
  const [action, setAction] = useState('')
  const [outcome, setOutcome] = useState('')
  const [page, setPage] = useState(1)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshCount, setRefreshCount] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    const fetchAuditLogs = async () => {
      try {
        setLoading(true)
        setError('')

        const response = await api.get('/admin/audit-logs', {
          params: {
            page,
            limit: 10,
            search: search.trim() || undefined,
            action: action || undefined,
            outcome: outcome || undefined,
          },
          signal: controller.signal,
        })

        const result = response.data?.data

        setLogs(result?.logs || [])
        setPagination(result?.pagination || {
          currentPage: 1,
          totalPages: 0,
          totalRecords: 0,
          hasNextPage: false,
          hasPreviousPage: false,
        })
      } catch (err) {
        if (controller.signal.aborted) return

        setLogs([])
        setError(
          err.response?.data?.message ||
          'Unable to retrieve audit logs.'
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    fetchAuditLogs()

    return () => controller.abort()
  }, [page, search, action, outcome, refreshCount])

  const handleFilterChange = (setter, value) => {
    setter(value)
    setPage(1)
  }

  const handleRefresh = () => {
    setRefreshCount((count) => count + 1)
  }

  return (
    <div className="space-y-6">

      {/* PAGE HEADER */}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">

        <div>
          <div className="flex items-center gap-2 text-[#21877B] mb-2">
            <ScrollText size={17} />
            <span className="text-xs font-bold uppercase tracking-wider">
              Security & Compliance
            </span>
          </div>

          <h1 className="text-2xl font-bold text-[#172B2A]">
            Audit Logs
          </h1>

          <p className="text-sm text-[#687B77] mt-1">
            Monitor administrative activities and system events.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#C9D6D2] bg-white px-4 py-2.5 text-sm font-medium text-[#176B63] hover:bg-[#E5F3F0] disabled:opacity-50"
        >
          <RefreshCw size={16} />
          Refresh
        </button>

      </div>

      {/* SUMMARY */}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

        <div className="rounded-xl border border-[#E1E9E6] bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-[#687B77]">
              Total Matching Events
            </p>
            <ScrollText size={19} className="text-[#21877B]" />
          </div>

          <p className="text-2xl font-bold text-[#172B2A] mt-3">
            {pagination.totalRecords}
          </p>
        </div>

        <div className="rounded-xl border border-[#E1E9E6] bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-[#687B77]">
              Current Page
            </p>
            <Clock3 size={19} className="text-[#21877B]" />
          </div>

          <p className="text-2xl font-bold text-[#172B2A] mt-3">
            {pagination.totalRecords ? pagination.currentPage : 0}
          </p>
        </div>

        <div className="rounded-xl border border-[#E1E9E6] bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-[#687B77]">
              Total Pages
            </p>
            <ShieldCheck size={19} className="text-[#21877B]" />
          </div>

          <p className="text-2xl font-bold text-[#172B2A] mt-3">
            {pagination.totalPages}
          </p>
        </div>

      </div>

      {/* FILTERS */}

      <section className="rounded-xl border border-[#E1E9E6] bg-white p-5">

        <h2 className="font-semibold text-[#172B2A] mb-4">
          Search and Filters
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

          <div className="relative md:col-span-1">
            <Search
              size={18}
              className="absolute left-3 top-3 text-[#91A19C]"
            />

            <input
              type="search"
              value={search}
              onChange={(event) =>
                handleFilterChange(setSearch, event.target.value)
              }
              placeholder="Search admin, event or reference..."
              className="w-full rounded-lg border border-[#E1E9E6] py-2.5 pl-10 pr-3 text-sm outline-none focus:border-[#21877B]"
            />
          </div>

          <select
            value={action}
            onChange={(event) =>
              handleFilterChange(setAction, event.target.value)
            }
            className="w-full rounded-lg border border-[#E1E9E6] px-3 py-2.5 text-sm text-[#425653] outline-none focus:border-[#21877B]"
          >
            <option value="">All Activities</option>

            {ACTIONS.map((item) => (
              <option key={item} value={item}>
                {formatLabel(item)}
              </option>
            ))}
          </select>

          <select
            value={outcome}
            onChange={(event) =>
              handleFilterChange(setOutcome, event.target.value)
            }
            className="w-full rounded-lg border border-[#E1E9E6] px-3 py-2.5 text-sm text-[#425653] outline-none focus:border-[#21877B]"
          >
            <option value="">All Outcomes</option>
            <option value="SUCCESS">Success</option>
            <option value="FAILURE">Failure</option>
          </select>

        </div>
      </section>

      {/* AUDIT TABLE */}

      <section className="overflow-hidden rounded-xl border border-[#E1E9E6] bg-white">

        <div className="border-b border-[#E1E9E6] p-5">
          <h2 className="font-semibold text-[#172B2A]">
            Activity History
          </h2>

          <p className="text-xs text-[#687B77] mt-1">
            Events are displayed in reverse chronological order.
          </p>
        </div>

        {loading ? (
          <div className="py-16 text-center">
            <RefreshCw
              size={25}
              className="mx-auto animate-spin text-[#176B63]"
            />

            <p className="text-sm text-[#687B77] mt-3">
              Loading audit records...
            </p>
          </div>
        ) : error ? (
          <div className="p-8 text-center">
            <AlertCircle
              size={30}
              className="mx-auto text-[#B42318]"
            />

            <p className="text-sm text-[#B42318] mt-3">
              {error}
            </p>

            <button
              type="button"
              onClick={handleRefresh}
              className="mt-4 rounded-lg bg-[#176B63] px-4 py-2 text-sm text-white"
            >
              Try Again
            </button>
          </div>
        ) : logs.length === 0 ? (
          <div className="py-16 text-center">
            <ScrollText
              size={34}
              className="mx-auto text-[#91A19C]"
            />

            <h3 className="font-semibold text-[#172B2A] mt-3">
              No audit records found
            </h3>

            <p className="text-sm text-[#687B77] mt-1">
              Administrative events will appear here when recorded.
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left">

                <thead className="bg-[#F4F7F6]">
                  <tr className="text-xs text-[#687B77]">
                    <th className="px-5 py-3 font-semibold">Activity</th>
                    <th className="px-5 py-3 font-semibold">Administrator</th>
                    <th className="px-5 py-3 font-semibold">Target</th>
                    <th className="px-5 py-3 font-semibold">Outcome</th>
                    <th className="px-5 py-3 font-semibold">Timestamp</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#E1E9E6]">

                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-[#F9FBFA]">

                      <td className="px-5 py-4 min-w-56">
                        <p className="text-sm font-semibold text-[#172B2A]">
                          {formatLabel(log.action)}
                        </p>

                        <p className="text-xs text-[#687B77] mt-1">
                          {log.summary}
                        </p>
                      </td>

                      <td className="px-5 py-4 min-w-44">
                        <div className="flex items-center gap-2">
                          <UserRound
                            size={17}
                            className="text-[#687B77]"
                          />

                          <div>
                            <p className="text-sm font-medium text-[#172B2A]">
                              {log.actor?.name || 'Unknown'}
                            </p>

                            <p className="text-xs text-[#687B77]">
                              {formatLabel(log.actor?.role)}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4 min-w-36">
                        <p className="text-sm text-[#425653]">
                          {formatLabel(log.targetType)}
                        </p>

                        <p className="text-xs text-[#687B77] mt-1">
                          {log.targetReference || '—'}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
                            log.outcome === 'SUCCESS'
                              ? 'bg-[#E5F3F0] text-[#176B63]'
                              : 'bg-red-50 text-red-700'
                          }`}
                        >
                          {formatLabel(log.outcome)}
                        </span>
                      </td>

                      <td className="px-5 py-4 min-w-44 text-xs text-[#687B77]">
                        {formatDate(log.createdAt)}
                      </td>

                    </tr>
                  ))}

                </tbody>
              </table>
            </div>

            {/* PAGINATION */}

            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-[#E1E9E6] p-4">

              <p className="text-xs text-[#687B77]">
                Showing {logs.length} of {pagination.totalRecords} records
              </p>

              <div className="flex items-center gap-3">

                <button
                  type="button"
                  disabled={!pagination.hasPreviousPage}
                  onClick={() => setPage((current) => current - 1)}
                  className="flex items-center gap-1 rounded-lg border border-[#E1E9E6] px-3 py-2 text-sm disabled:opacity-40"
                >
                  <ChevronLeft size={16} />
                  Previous
                </button>

                <span className="text-xs text-[#425653]">
                  Page {pagination.currentPage} of {pagination.totalPages}
                </span>

                <button
                  type="button"
                  disabled={!pagination.hasNextPage}
                  onClick={() => setPage((current) => current + 1)}
                  className="flex items-center gap-1 rounded-lg border border-[#E1E9E6] px-3 py-2 text-sm disabled:opacity-40"
                >
                  Next
                  <ChevronRight size={16} />
                </button>

              </div>
            </div>
          </>
        )}

      </section>

      {/* SECURITY NOTE */}

      <div className="flex items-start gap-3 rounded-lg border border-[#E1E9E6] bg-white p-4">
        <ShieldCheck
          size={19}
          className="text-[#176B63] shrink-0"
        />

        <p className="text-xs leading-5 text-[#687B77]">
          Audit history is retrieved from the protected WORKCRED
          backend. This screen does not provide controls to modify
          or delete historical audit records.
        </p>
      </div>

    </div>
  )
}

export default AuditLogs
