
import { useEffect, useState } from 'react'
import {
  Users,
  Clock3,
  AlertCircle,
  ShieldCheck,
  XCircle,
  Ban,
  RefreshCw,
  ArrowUpRight,
  BriefcaseBusiness,
  Activity,
  FileSearch,
} from 'lucide-react'
import api from '../../lib/api'

const initialStatistics = {
  totalProviders: 0,
  awaitingReview: 0,
  actionNeeded: 0,
  activePasses: 0,
  rejectedApplications: 0,
  revokedPasses: 0,
}

const statisticCards = [
  {
    key: 'totalProviders',
    label: 'Total Providers',
    description: 'All registered providers',
    icon: Users,
    iconStyle: 'bg-blue-50 text-blue-700',
  },
  {
    key: 'awaitingReview',
    label: 'Awaiting Review',
    description: 'Applications in the review pipeline',
    icon: Clock3,
    iconStyle: 'bg-amber-50 text-amber-700',
  },
  {
    key: 'actionNeeded',
    label: 'Action Needed',
    description: 'Providers requiring corrections',
    icon: AlertCircle,
    iconStyle: 'bg-orange-50 text-orange-700',
  },
  {
    key: 'activePasses',
    label: 'Active Passes',
    description: 'Currently active WORKCRED Passes',
    icon: ShieldCheck,
    iconStyle: 'bg-emerald-50 text-emerald-700',
  },
  {
    key: 'rejectedApplications',
    label: 'Rejected Applications',
    description: 'Applications marked rejected',
    icon: XCircle,
    iconStyle: 'bg-red-50 text-red-700',
  },
  {
    key: 'revokedPasses',
    label: 'Revoked Passes',
    description: 'Passes with revoked status',
    icon: Ban,
    iconStyle: 'bg-slate-100 text-slate-700',
  },
]

function formatDate(value) {
  if (!value) return 'Not available'

  return new Date(value).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

function LoadingCard() {
  return (
    <div className="animate-pulse rounded-2xl border border-[#E1E9E6] bg-white p-5">
      <div className="mb-5 h-10 w-10 rounded-xl bg-gray-100" />
      <div className="mb-3 h-8 w-20 rounded bg-gray-100" />
      <div className="h-4 w-32 rounded bg-gray-100" />
    </div>
  )
}

function AdminOverview() {
  const [overview, setOverview] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchOverview = async () => {
    try {
      setLoading(true)
      setError('')

      const response = await api.get('/admin/overview')

      if (!response.data?.success || !response.data?.data) {
        throw new Error('The server returned an unexpected response.')
      }

      setOverview(response.data.data)
    } catch (err) {
      const status = err.response?.status

      if (status === 401 || status === 403) {
        sessionStorage.removeItem('workcred_admin_access_token')
        sessionStorage.removeItem('workcred_admin_profile')
        window.location.replace('/admin/login')
        return
      }

      setError(
        err.response?.data?.message ||
          err.message ||
          'Unable to load the operations overview.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchOverview()
  }, [])

  const statistics = {
    ...initialStatistics,
    ...(overview?.statistics || {}),
  }

  const tradeData = overview?.applicationsByTrade || []

  const maximumTradeCount = Math.max(
    1,
    ...tradeData.map((item) => item.count || 0)
  )

  return (
    <div className="space-y-8">
      {/* Page Heading */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#21877B]">
            <Activity size={15} />
            Administration
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-[#123B3A] sm:text-3xl">
            Operations Overview
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#687B77]">
            Monitor provider onboarding, verification workload and
            WORKCRED Pass activity across your operations.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchOverview}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-[#C9D6D2] bg-white px-4 py-2.5 text-sm font-semibold text-[#176B63] transition hover:bg-[#E5F3F0] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw
            size={16}
            className={loading ? 'animate-spin' : ''}
          />
          Refresh Data
        </button>
      </section>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertCircle
              size={20}
              className="mt-0.5 shrink-0 text-red-600"
            />
            <div>
              <p className="text-sm font-semibold text-red-800">
                Unable to load dashboard data
              </p>
              <p className="mt-1 text-sm text-red-700">{error}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={fetchOverview}
            className="self-start rounded-lg bg-white px-3 py-2 text-sm font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-100"
          >
            Try Again
          </button>
        </div>
      )}

      {/* Statistics */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[#123B3A]">
              Verification Workload
            </h2>
            <p className="mt-1 text-xs text-[#687B77]">
              Current application and Pass statistics
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {loading
            ? statisticCards.map((card) => (
                <LoadingCard key={card.key} />
              ))
            : statisticCards.map((card) => {
                const Icon = card.icon

                return (
                  <article
                    key={card.key}
                    className="rounded-2xl border border-[#E1E9E6] bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <div className="flex items-start justify-between">
                      <div
                        className={`flex h-11 w-11 items-center justify-center rounded-xl ${card.iconStyle}`}
                      >
                        <Icon size={21} />
                      </div>

                      <ArrowUpRight
                        size={17}
                        className="text-[#A0ADA9]"
                      />
                    </div>

                    <p className="mt-5 text-3xl font-bold tracking-tight text-[#123B3A]">
                      {statistics[card.key].toLocaleString('en-IN')}
                    </p>

                    <h3 className="mt-1 text-sm font-semibold text-[#425653]">
                      {card.label}
                    </h3>

                    <p className="mt-1 text-xs text-[#91A19C]">
                      {card.description}
                    </p>
                  </article>
                )
              })}
        </div>
      </section>

      {/* Analytics Panels */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {/* Applications by Trade */}
        <div className="rounded-2xl border border-[#E1E9E6] bg-white p-5 sm:p-6">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E5F3F0] text-[#176B63]">
              <BriefcaseBusiness size={20} />
            </div>

            <div>
              <h2 className="font-bold text-[#123B3A]">
                Applications by Trade Category
              </h2>
              <p className="mt-1 text-xs text-[#687B77]">
                Provider distribution by primary trade
              </p>
            </div>
          </div>

          {loading ? (
            <div className="space-y-5 animate-pulse">
              {[1, 2, 3, 4].map((item) => (
                <div key={item}>
                  <div className="mb-2 h-3 w-28 rounded bg-gray-100" />
                  <div className="h-2 rounded-full bg-gray-100" />
                </div>
              ))}
            </div>
          ) : tradeData.length === 0 ? (
            <div className="flex min-h-48 flex-col items-center justify-center text-center">
              <BriefcaseBusiness
                size={30}
                className="mb-3 text-[#A0ADA9]"
              />
              <p className="text-sm font-semibold text-[#425653]">
                No trade data available
              </p>
              <p className="mt-1 text-xs text-[#91A19C]">
                Trade statistics will appear when provider profiles contain
                trade information.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {tradeData.map((item) => (
                <div key={item.trade}>
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <span className="text-sm font-medium capitalize text-[#425653]">
                      {item.trade}
                    </span>
                    <span className="text-sm font-bold text-[#123B3A]">
                      {item.count}
                    </span>
                  </div>

                  <div className="h-2.5 overflow-hidden rounded-full bg-[#EDF2F0]">
                    <div
                      className="h-full rounded-full bg-[#21877B] transition-all duration-500"
                      style={{
                        width: `${Math.min(
                          100,
                          (item.count / maximumTradeCount) * 100
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Activity */}
        <div className="rounded-2xl border border-[#E1E9E6] bg-white p-5 sm:p-6">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E5F3F0] text-[#176B63]">
              <FileSearch size={20} />
            </div>

            <div>
              <h2 className="font-bold text-[#123B3A]">
                Recent Audit Events
              </h2>
              <p className="mt-1 text-xs text-[#687B77]">
                Administrative activity and review history
              </p>
            </div>
          </div>

          <div className="flex min-h-48 flex-col items-center justify-center text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#F4F7F6]">
              <ScrollTextIcon />
            </div>

            <p className="text-sm font-semibold text-[#425653]">
              Audit activity is not connected yet
            </p>

            <p className="mt-1 max-w-xs text-xs leading-5 text-[#91A19C]">
              This panel will display reviewer actions, application
              decisions and Pass-related events once the audit log
              backend is implemented.
            </p>
          </div>
        </div>
      </section>

      {/* Data Timestamp */}
      {!loading && overview?.generatedAt && (
        <p className="text-right text-xs text-[#91A19C]">
          Last updated: {formatDate(overview.generatedAt)}
        </p>
      )}
    </div>
  )
}

function ScrollTextIcon() {
  return <Activity size={22} className="text-[#91A19C]" />
}

export default AdminOverview
