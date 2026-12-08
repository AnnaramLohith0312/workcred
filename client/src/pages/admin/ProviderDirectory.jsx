
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Search,
  RefreshCw,
  Users,
  ChevronLeft,
  ChevronRight,
  Filter,
  X,
  MapPin,
  BriefcaseBusiness,
  ShieldCheck,
  AlertCircle,
  FileSearch,
  ArrowUpDown,
} from 'lucide-react'
import api from '../../lib/api'

const PAGE_SIZE = 10

const applicationStatuses = [
  'DRAFT',
  'SUBMITTED',
  'AUTO_CHECKED',
  'IN_REVIEW',
  'ACTION_NEEDED',
  'APPROVED',
  'REJECTED',
  'ESCALATED',
]

const trades = [
  'electrician',
  'plumber',
  'ac',
  'carpenter',
  'painter',
  'cleaning',
  'beauty',
]

const verificationTiers = [
  'TIER_0',
  'TIER_1',
  'TIER_2',
  'TIER_3',
]

const passStatuses = [
  'NOT_ISSUED',
  'ACTIVE',
  'EXPIRED',
  'SUSPENDED',
  'REVOKED',
]

const initialPagination = {
  currentPage: 1,
  pageSize: PAGE_SIZE,
  totalRecords: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPreviousPage: false,
}

const formatLabel = (value) => {
  if (!value) return 'Not available'

  return value
    .replaceAll('_', ' ')
    .replaceAll('-', ' ')
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

const formatDate = (value) => {
  if (!value) return '—'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return '—'

  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

const getStatusStyle = (status) => {
  const styles = {
    DRAFT: 'bg-slate-100 text-slate-700',
    SUBMITTED: 'bg-blue-50 text-blue-700',
    AUTO_CHECKED: 'bg-indigo-50 text-indigo-700',
    IN_REVIEW: 'bg-amber-50 text-amber-700',
    ACTION_NEEDED: 'bg-orange-50 text-orange-700',
    APPROVED: 'bg-emerald-50 text-emerald-700',
    REJECTED: 'bg-red-50 text-red-700',
    ESCALATED: 'bg-purple-50 text-purple-700',
    TIER_0: 'bg-slate-100 text-slate-700',
    TIER_1: 'bg-blue-50 text-blue-700',
    TIER_2: 'bg-emerald-50 text-emerald-700',
    TIER_3: 'bg-purple-50 text-purple-700',
    ACTIVE: 'bg-emerald-50 text-emerald-700',
    EXPIRED: 'bg-amber-50 text-amber-700',
    SUSPENDED: 'bg-orange-50 text-orange-700',
    REVOKED: 'bg-red-50 text-red-700',
    NOT_ISSUED: 'bg-slate-100 text-slate-600',
  }

  return styles[status] || 'bg-slate-100 text-slate-700'
}

function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${getStatusStyle(status)}`}
    >
      {formatLabel(status)}
    </span>
  )
}

function SelectFilter({ label, value, onChange, options }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5">
      <span className="text-[11px] font-semibold text-[#687B77]">
        {label}
      </span>

      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 w-full rounded-lg border border-[#E1E9E6] bg-white px-3 text-xs font-medium text-[#425653] outline-none transition focus:border-[#21877B] focus:ring-2 focus:ring-[#21877B]/10"
      >
        <option value="">All {label}</option>

        {options.map((option) => (
          <option key={option} value={option}>
            {formatLabel(option)}
          </option>
        ))}
      </select>
    </label>
  )
}

function LoadingRows() {
  return (
    <>
      {Array.from({ length: 5 }).map((_, index) => (
        <tr key={index} className="animate-pulse border-b border-[#EDF2F0]">
          {Array.from({ length: 7 }).map((__, cellIndex) => (
            <td key={cellIndex} className="px-5 py-5">
              <div className="h-4 w-24 rounded bg-gray-100" />
            </td>
          ))}
        </tr>
      ))}
    </>
  )
}

function ProviderDirectory() {
  const navigate = useNavigate()

  const [providers, setProviders] = useState([])
  const [pagination, setPagination] = useState(initialPagination)

  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')

  const [filters, setFilters] = useState({
    applicationStatus: '',
    primaryTrade: '',
    verificationTier: '',
    passStatus: '',
  })

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Debounce search input before calling the API.
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim())
    }, 400)

    return () => clearTimeout(timer)
  }, [searchInput])

  const fetchProviders = useCallback(async () => {
    try {
      setLoading(true)
      setError('')

      const params = {
        page: pagination.currentPage,
        limit: PAGE_SIZE,
      }

      if (search) params.search = search

      Object.entries(filters).forEach(([key, value]) => {
        if (value) params[key] = value
      })

      const response = await api.get('/admin/providers', { params })

      if (!response.data?.success || !response.data?.data) {
        throw new Error('Unexpected response received from the server.')
      }

      setProviders(response.data.data.providers || [])
      setPagination(
        response.data.data.pagination || initialPagination
      )
    } catch (err) {
      const status = err.response?.status

      if (status === 401 || status === 403) {
        sessionStorage.removeItem('workcred_admin_access_token')
        sessionStorage.removeItem('workcred_admin_profile')
        window.location.replace('/admin/login')
        return
      }

      setProviders([])
      setError(
        err.response?.data?.message ||
          err.message ||
          'Unable to load provider records.'
      )
    } finally {
      setLoading(false)
    }
  }, [pagination.currentPage, search, filters])

  useEffect(() => {
    fetchProviders()
  }, [fetchProviders])

  // Reset pagination whenever the search or filters change.
  useEffect(() => {
    setPagination((current) => {
      if (current.currentPage === 1) return current

      return {
        ...current,
        currentPage: 1,
      }
    })
  }, [search, filters])

  const updateFilter = (key, value) => {
    setFilters((current) => ({
      ...current,
      [key]: value,
    }))
  }

  const clearFilters = () => {
    setSearchInput('')
    setSearch('')
    setFilters({
      applicationStatus: '',
      primaryTrade: '',
      verificationTier: '',
      passStatus: '',
    })
    setPagination(initialPagination)
  }

  const hasActiveFilters =
    Boolean(search) ||
    Object.values(filters).some(Boolean)

  const goToPage = (page) => {
    setPagination((current) => ({
      ...current,
      currentPage: page,
    }))
  }

  const handleProviderClick = (provider) => {
    // Provider detail route will be implemented in A05.
    navigate(
      `/admin/providers/${encodeURIComponent(provider.id)}`
    )
  }

  return (
    <div className="space-y-7">
      {/* Page Heading */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#21877B]">
            <Users size={15} />
            Provider Management
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-[#123B3A] sm:text-3xl">
            Provider Directory
          </h1>

          <p className="mt-2 text-sm text-[#687B77]">
            Search, filter and manage registered service professionals.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchProviders}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-[#C9D6D2] bg-white px-4 py-2.5 text-sm font-semibold text-[#176B63] transition hover:bg-[#E5F3F0] disabled:opacity-60"
        >
          <RefreshCw
            size={16}
            className={loading ? 'animate-spin' : ''}
          />
          Refresh
        </button>
      </section>

      {/* Summary */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#E1E9E6] bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-[#687B77]">
              Matching Providers
            </p>
            <Users size={19} className="text-[#21877B]" />
          </div>

          <p className="mt-3 text-3xl font-bold text-[#123B3A]">
            {loading ? '—' : pagination.totalRecords.toLocaleString('en-IN')}
          </p>

          <p className="mt-1 text-xs text-[#91A19C]">
            Based on current search and filters
          </p>
        </div>

        <div className="rounded-2xl border border-[#E1E9E6] bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-[#687B77]">
              Current Page
            </p>
            <ArrowUpDown size={19} className="text-[#21877B]" />
          </div>

          <p className="mt-3 text-3xl font-bold text-[#123B3A]">
            {loading ? '—' : pagination.currentPage}
          </p>

          <p className="mt-1 text-xs text-[#91A19C]">
            Of {pagination.totalPages} pages
          </p>
        </div>

        <div className="rounded-2xl border border-[#E1E9E6] bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-[#687B77]">
              Records Per Page
            </p>
            <BriefcaseBusiness size={19} className="text-[#21877B]" />
          </div>

          <p className="mt-3 text-3xl font-bold text-[#123B3A]">
            {PAGE_SIZE}
          </p>

          <p className="mt-1 text-xs text-[#91A19C]">
            Server-side pagination
          </p>
        </div>
      </section>

      {/* Search and Filters */}
      <section className="rounded-2xl border border-[#E1E9E6] bg-white p-5 sm:p-6">
        <div className="mb-5 flex items-center gap-2">
          <Filter size={18} className="text-[#176B63]" />
          <h2 className="text-sm font-bold text-[#123B3A]">
            Search and Filters
          </h2>
        </div>

        <div className="relative mb-5">
          <Search
            size={19}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-[#91A19C]"
          />

          <input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search by provider name, application ID or mobile number..."
            className="h-12 w-full rounded-xl border border-[#E1E9E6] bg-[#FAFCFB] pl-11 pr-11 text-sm text-[#172B2A] outline-none transition placeholder:text-[#A0ADA9] focus:border-[#21877B] focus:ring-2 focus:ring-[#21877B]/10"
          />

          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-[#91A19C] hover:text-[#123B3A]"
              aria-label="Clear search"
            >
              <X size={18} />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SelectFilter
            label="Application Status"
            value={filters.applicationStatus}
            onChange={(value) => updateFilter('applicationStatus', value)}
            options={applicationStatuses}
          />

          <SelectFilter
            label="Trade Category"
            value={filters.primaryTrade}
            onChange={(value) => updateFilter('primaryTrade', value)}
            options={trades}
          />

          <SelectFilter
            label="Verification Tier"
            value={filters.verificationTier}
            onChange={(value) => updateFilter('verificationTier', value)}
            options={verificationTiers}
          />

          <SelectFilter
            label="Pass Status"
            value={filters.passStatus}
            onChange={(value) => updateFilter('passStatus', value)}
            options={passStatuses}
          />
        </div>

        {hasActiveFilters && (
          <div className="mt-4 flex justify-end">
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-2 text-xs font-semibold text-[#176B63] hover:text-[#123B3A]"
            >
              <X size={14} />
              Clear all filters
            </button>
          </div>
        )}
      </section>

      {/* API Error */}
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
                Provider directory could not be loaded
              </p>
              <p className="mt-1 text-sm text-red-700">{error}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={fetchProviders}
            className="self-start rounded-lg bg-white px-3 py-2 text-sm font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-100"
          >
            Retry
          </button>
        </div>
      )}

      {/* Provider Table */}
      <section className="overflow-hidden rounded-2xl border border-[#E1E9E6] bg-white">
        <div className="flex flex-col justify-between gap-2 border-b border-[#E1E9E6] px-5 py-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-bold text-[#123B3A]">
              Registered Providers
            </h2>
            <p className="mt-1 text-xs text-[#687B77]">
              Provider records retrieved from the WORKCRED database
            </p>
          </div>

          <span className="text-xs font-medium text-[#687B77]">
            {loading
              ? 'Loading records...'
              : `${providers.length} records on this page`}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1050px] text-left">
            <thead className="bg-[#F7FAF9]">
              <tr className="border-b border-[#E1E9E6]">
                {[
                  'Provider',
                  'Application ID',
                  'Trade & Location',
                  'Application Status',
                  'Verification',
                  'Pass Status',
                  'Registered',
                ].map((heading) => (
                  <th
                    key={heading}
                    className="px-5 py-4 text-[10px] font-bold uppercase tracking-wider text-[#687B77]"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <LoadingRows />
              ) : providers.length > 0 ? (
                providers.map((provider) => (
                  <tr
                    key={provider.id}
                    onClick={() => handleProviderClick(provider)}
                    className="cursor-pointer border-b border-[#EDF2F0] transition last:border-0 hover:bg-[#F8FBFA]"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E5F3F0] text-sm font-bold text-[#176B63]">
                          {provider.fullName?.charAt(0)?.toUpperCase() || 'P'}
                        </div>

                        <div>
                          <p className="text-sm font-semibold text-[#172B2A]">
                            {provider.fullName}
                          </p>

                          <p className="mt-1 text-xs text-[#91A19C]">
                            {provider.mobileNumberMasked || 'Phone unavailable'}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <span className="font-mono text-xs font-semibold text-[#425653]">
                        {provider.applicationId || 'Not assigned'}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <p className="text-xs font-semibold capitalize text-[#425653]">
                        {formatLabel(provider.primaryTrade)}
                      </p>

                      <p className="mt-1 flex items-center gap-1 text-xs text-[#91A19C]">
                        <MapPin size={12} />
                        {provider.workingLocality || 'Location unavailable'}
                      </p>
                    </td>

                    <td className="px-5 py-4">
                      <StatusBadge status={provider.applicationStatus} />
                    </td>

                    <td className="px-5 py-4">
                      <StatusBadge status={provider.verificationTier} />
                    </td>

                    <td className="px-5 py-4">
                      <StatusBadge status={provider.passStatus} />
                    </td>

                    <td className="px-5 py-4">
                      <span className="text-xs text-[#687B77]">
                        {formatDate(provider.createdAt)}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="px-5 py-16">
                    <div className="flex flex-col items-center justify-center text-center">
                      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#F4F7F6]">
                        <FileSearch
                          size={27}
                          className="text-[#91A19C]"
                        />
                      </div>

                      <h3 className="text-sm font-bold text-[#425653]">
                        No providers found
                      </h3>

                      <p className="mt-2 max-w-sm text-xs leading-5 text-[#91A19C]">
                        No provider records match your current search or
                        filters. Try changing your search criteria.
                      </p>

                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={clearFilters}
                          className="mt-4 rounded-lg bg-[#E5F3F0] px-4 py-2 text-xs font-semibold text-[#176B63] hover:bg-[#D7EBE5]"
                        >
                          Clear Filters
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-col justify-between gap-4 border-t border-[#E1E9E6] px-5 py-4 sm:flex-row sm:items-center">
          <p className="text-xs text-[#687B77]">
            Showing{' '}
            <span className="font-semibold text-[#425653]">
              {providers.length > 0
                ? (pagination.currentPage - 1) * PAGE_SIZE + 1
                : 0}
              {' - '}
              {(pagination.currentPage - 1) * PAGE_SIZE + providers.length}
            </span>{' '}
            of{' '}
            <span className="font-semibold text-[#425653]">
              {pagination.totalRecords}
            </span>{' '}
            providers
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={
                loading ||
                !pagination.hasPreviousPage
              }
              onClick={() => goToPage(pagination.currentPage - 1)}
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#E1E9E6] px-3 text-xs font-semibold text-[#425653] transition hover:bg-[#F4F7F6] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={15} />
              Previous
            </button>

            <span className="px-2 text-xs font-semibold text-[#425653]">
              {pagination.currentPage} / {pagination.totalPages || 1}
            </span>

            <button
              type="button"
              disabled={
                loading ||
                !pagination.hasNextPage
              }
              onClick={() => goToPage(pagination.currentPage + 1)}
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#E1E9E6] px-3 text-xs font-semibold text-[#425653] transition hover:bg-[#F4F7F6] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <p className="text-right text-xs text-[#A0ADA9]">
        WORKCRED Operations Console · Provider Directory
      </p>
    </div>
  )
}

export default ProviderDirectory
