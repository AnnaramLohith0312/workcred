import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  BriefcaseBusiness,
  CalendarDays,
  Copy,
  Edit3,
  MapPin,
  Plus,
  Send,
  ShieldCheck,
} from 'lucide-react'
import api from '../../lib/api'

const ACCESS_TOKEN_KEY = 'workcred_access_token'

const LEVEL_STYLES = {
  L1: 'bg-gray-100 text-gray-800',
  L2: 'bg-blue-100 text-blue-800',
  L3: 'bg-green-100 text-green-800',
}

const LEVEL_LABELS = {
  L1: 'L1 · Self-Recorded',
  L2: 'L2 · Client / RWA Attested',
  L3: 'L3 · Agency Verified',
}

function formatDate(value) {
  if (!value) return 'Not available'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Not available'
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function WorkPortfolio() {
  const navigate = useNavigate()

  const [workLogs, setWorkLogs] = useState([])
  const [summary, setSummary] = useState({ total: 0, l1Count: 0, l2Count: 0, l3Count: 0 })
  const [taxonomy, setTaxonomy] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [attestModalLog, setAttestModalLog] = useState(null)
  const [attestForm, setAttestForm] = useState({
    attestorType: 'CLIENT',
    attestorName: '',
    attestorOrg: '',
    attestorMobile: '',
  })
  const [attestSubmitting, setAttestSubmitting] = useState(false)
  const [attestError, setAttestError] = useState('')
  const [attestResult, setAttestResult] = useState(null)
  const [copiedLink, setCopiedLink] = useState(false)
  const [agencyLinks, setAgencyLinks] = useState([])

  const [form, setForm] = useState({
    workTitle: '',
    workDescription: '',
    trade: 'electrician',
    skills: [],
    completionDate: '',
    locality: '',
  })

  const loadData = useCallback(async () => {
    const token = sessionStorage.getItem(ACCESS_TOKEN_KEY)
    if (!token) {
      navigate('/worker/auth', { replace: true })
      return
    }

    try {
      setLoading(true)
      setError('')
      const [logsRes, taxRes, linksRes] = await Promise.all([
        api.get('/workers/me/work-logs', {
          headers: { Authorization: `Bearer ${token}` },
        }),
        api.get('/taxonomy').catch(() => null),
        api.get('/workers/me/agency-links', {
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => null),
      ])

      const logData = logsRes.data?.data
      setWorkLogs(logData?.workLogs || [])
      setSummary(logData?.summary || { total: 0, l1Count: 0, l2Count: 0, l3Count: 0 })
      setAgencyLinks(linksRes?.data?.data?.links || [])

      const trades = taxRes?.data?.data?.trades || []
      setTaxonomy(trades)
      if (trades.length > 0 && !trades.some((t) => t.tradeId === form.trade)) {
        setForm((prev) => ({ ...prev, trade: trades[0].tradeId }))
      }
    } catch (err) {
      if (err.response?.status === 401) {
        sessionStorage.removeItem(ACCESS_TOKEN_KEY)
        navigate('/worker/auth', { replace: true })
        return
      }
      setError(err.response?.data?.message || 'Unable to load your work portfolio.')
    } finally {
      setLoading(false)
    }
  }, [navigate])

  useEffect(() => {
    loadData()
  }, [loadData])

  const activeTradeObj = taxonomy.find((t) => t.tradeId === form.trade)
  const availableSkills = activeTradeObj?.skills || []

  function startEdit(log) {
    setEditingId(log.id)
    setFormError('')
    setForm({
      workTitle: log.workTitle,
      workDescription: log.workDescription,
      trade: log.trade,
      skills: log.skills || [],
      completionDate: log.completionDate ? log.completionDate.slice(0, 10) : '',
      locality: log.locality,
    })
  }

  function cancelEdit() {
    setEditingId(null)
    setFormError('')
    setForm({
      workTitle: '',
      workDescription: '',
      trade: taxonomy[0]?.tradeId || 'electrician',
      skills: [],
      completionDate: '',
      locality: '',
    })
  }

  function openAttestationModal(log) {
    setAttestModalLog(log)
    setAttestError('')
    setAttestResult(null)
    setCopiedLink(false)
    setAttestForm({
      attestorType: 'CLIENT',
      attestorName: '',
      attestorOrg: '',
      attestorMobile: '',
    })
  }

  async function handleRequestAttestation(e) {
    e.preventDefault()
    if (!attestModalLog) return
    setAttestError('')
    setAttestSubmitting(true)
    try {
      const res = await api.post(
        `/workers/me/work-logs/${attestModalLog.id}/attestation/request`,
        {
          attestorType: attestForm.attestorType,
          attestorName: attestForm.attestorName.trim(),
          ...(attestForm.attestorOrg.trim()
            ? { attestorOrg: attestForm.attestorOrg.trim() }
            : {}),
          attestorMobile: attestForm.attestorMobile.trim(),
        }
      )
      setAttestResult(res.data?.data?.attestationRequest || null)
      await loadData()
    } catch (err) {
      setAttestError(
        err.response?.data?.message || 'Unable to send attestation OTP request.'
      )
    } finally {
      setAttestSubmitting(false)
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setFormError('')

    if (form.skills.length === 0) {
      setFormError('Select at least one skill from the taxonomy.')
      return
    }

    try {
      setSubmitting(true)
      if (editingId) {
        await api.patch(`/workers/me/work-logs/${editingId}`, {
          workTitle: form.workTitle.trim(),
          workDescription: form.workDescription.trim(),
          trade: form.trade,
          skills: form.skills,
          completionDate: form.completionDate,
          locality: form.locality.trim(),
        })
      } else {
        await api.post('/workers/me/work-logs', {
          workTitle: form.workTitle.trim(),
          workDescription: form.workDescription.trim(),
          trade: form.trade,
          skills: form.skills,
          completionDate: form.completionDate,
          locality: form.locality.trim(),
        })
      }
      cancelEdit()
      await loadData()
    } catch (err) {
      setFormError(err.response?.data?.message || 'Unable to save work log.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    async function handleAgencyLinkDecision(linkId, decision) {
    const token = sessionStorage.getItem(ACCESS_TOKEN_KEY)
    try {
      await api.post(
        `/workers/me/agency-links/${linkId}/respond`,
        { decision },
        { headers: { Authorization: `Bearer ${token}` } }
      )
      await loadData()
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to update agency link.')
    }
  }

  return (
      <main className="flex min-h-screen items-center justify-center bg-[#F4F7F6] p-6">
        <p className="text-sm text-[#425653]">Loading your work portfolio…</p>
      </main>
    )
  }

  async function handleAgencyLinkDecision(linkId, decision) {
    const token = sessionStorage.getItem(ACCESS_TOKEN_KEY)
    try {
      await api.post(
        `/workers/me/agency-links/${linkId}/respond`,
        { decision },
        { headers: { Authorization: `Bearer ${token}` } }
      )
      await loadData()
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to update agency link.')
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F7F6] text-[#172B2A]">
      <header className="sticky top-0 z-10 border-b border-[#E1E9E6] bg-white px-5 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              to="/worker/dashboard"
              className="rounded-lg p-2 text-[#172B2A] hover:bg-[#F4F7F6]"
              aria-label="Back to Dashboard"
            >
              <ArrowLeft size={20} />
            </Link>
            <div className="flex items-center gap-2">
              <ShieldCheck size={20} className="text-[#176B63]" />
              <span className="text-base font-bold text-[#123B3A]">
                Professional Work Portfolio
              </span>
            </div>
          </div>

          <span className="rounded-full bg-[#E5F3F0] px-3 py-1 text-xs font-semibold text-[#176B63]">
            {summary.total} Work Log{summary.total === 1 ? '' : 's'}
          </span>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-6 px-5 py-8 lg:grid-cols-12">
        {/* Left: Add / Edit Work Log */}
        <section className="rounded-xl border border-[#E1E9E6] bg-white p-6 lg:col-span-5">
          <h1 className="text-lg font-bold text-[#123B3A]">
            {editingId ? 'Edit Work Log (L1)' : 'Add Self-Recorded Work Log'}
          </h1>
          <p className="mt-1 text-xs leading-5 text-[#687B77]">
            New work logs begin at L1 (Self-Recorded). Independent attestation (L2/L3) requires separate authorised confirmation.
          </p>

          {formError && (
            <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-xs text-red-700">
              {formError}
            </p>
          )}

          <form onSubmit={handleSubmit} className="mt-4 space-y-3 text-xs">
            <label className="flex flex-col gap-1 font-medium text-[#425653]">
              Work title
              <input
                type="text"
                required
                minLength={3}
                value={form.workTitle}
                onChange={(e) => setForm((p) => ({ ...p, workTitle: e.target.value }))}
                placeholder="e.g. 3-Phase DB Panel Maintenance"
                className="rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm text-[#172B2A]"
              />
            </label>

            <label className="flex flex-col gap-1 font-medium text-[#425653]">
              Description
              <textarea
                rows={3}
                required
                minLength={10}
                value={form.workDescription}
                onChange={(e) => setForm((p) => ({ ...p, workDescription: e.target.value }))}
                placeholder="Describe the work performed..."
                className="rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm text-[#172B2A]"
              />
            </label>

            <label className="flex flex-col gap-1 font-medium text-[#425653]">
              Trade
              <select
                value={form.trade}
                onChange={(e) =>
                  setForm((p) => ({ ...p, trade: e.target.value, skills: [] }))
                }
                className="rounded-lg border border-[#C9D6D2] bg-white px-3 py-2 text-sm text-[#172B2A]"
              >
                {taxonomy.map((t) => (
                  <option key={t.tradeId} value={t.tradeId}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>

            <div>
              <p className="font-medium text-[#425653]">Skills used</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {availableSkills.map((s) => {
                  const active = form.skills.includes(s.name)
                  async function handleAgencyLinkDecision(linkId, decision) {
    const token = sessionStorage.getItem(ACCESS_TOKEN_KEY)
    try {
      await api.post(
        `/workers/me/agency-links/${linkId}/respond`,
        { decision },
        { headers: { Authorization: `Bearer ${token}` } }
      )
      await loadData()
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to update agency link.')
    }
  }

  return (
                    <button
                      key={s.skillId}
                      type="button"
                      onClick={() =>
                        setForm((p) => ({
                          ...p,
                          skills: active
                            ? p.skills.filter((item) => item !== s.name)
                            : [...p.skills, s.name],
                        }))
                      }
                      className={`rounded-full border px-2.5 py-1 text-xs font-medium ${
                        active
                          ? 'border-[#176B63] bg-[#E5F3F0] text-[#123B3A]'
                          : 'border-[#C9D6D2] bg-white text-[#425653]'
                      }`}
                    >
                      {s.name}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 font-medium text-[#425653]">
                Completion date
                <input
                  type="date"
                  required
                  value={form.completionDate}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, completionDate: e.target.value }))
                  }
                  className="rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm text-[#172B2A]"
                />
              </label>

              <label className="flex flex-col gap-1 font-medium text-[#425653]">
                Locality (area only)
                <input
                  type="text"
                  required
                  value={form.locality}
                  onChange={(e) => setForm((p) => ({ ...p, locality: e.target.value }))}
                  placeholder="e.g. Madhapur, Hyderabad"
                  className="rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm text-[#172B2A]"
                />
              </label>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#176B63] px-4 text-sm font-semibold text-white disabled:opacity-50"
              >
                <Plus size={16} />
                {submitting
                  ? 'Saving…'
                  : editingId
                    ? 'Save Changes'
                    : 'Add Work Log (L1)'}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={cancelEdit}
                  className="rounded-lg border border-[#C9D6D2] px-4 text-sm font-semibold text-[#425653]"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>

        {/* Right: Work Log List */}
        <section className="space-y-4 lg:col-span-7">
          {agencyLinks.some((l) => l.status === 'PENDING_WORKER_CONFIRMATION') && (
            <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 space-y-2">
              <p className="text-xs font-bold text-blue-900">
                Pending Agency Relationship Requests
              </p>
              {agencyLinks
                .filter((l) => l.status === 'PENDING_WORKER_CONFIRMATION')
                .map((l) => (
                  <div
                    key={l.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#172B2A]">
                        {l.agencyName} ({l.agencyCode})
                      </p>
                      <p className="text-[#687B77]">
                        {l.relationshipType} · {l.location}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleAgencyLinkDecision(l.id, 'ACCEPT')}
                        className="rounded bg-[#176B63] px-3 py-1 font-semibold text-white"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAgencyLinkDecision(l.id, 'DECLINE')}
                        className="rounded border border-[#C9D6D2] px-3 py-1 font-semibold text-[#425653]"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          )}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-[#E1E9E6] bg-white p-4">
              <p className="text-xs text-[#687B77]">L1 Self-Recorded</p>
              <p className="mt-1 text-2xl font-bold">{summary.l1Count}</p>
            </div>
            <div className="rounded-xl border border-[#E1E9E6] bg-white p-4">
              <p className="text-xs text-[#687B77]">L2 OTP-Attested</p>
              <p className="mt-1 text-2xl font-bold">{summary.l2Count}</p>
            </div>
            <div className="rounded-xl border border-[#E1E9E6] bg-white p-4">
              <p className="text-xs text-[#687B77]">L3 Agency-Verified</p>
              <p className="mt-1 text-2xl font-bold">{summary.l3Count}</p>
            </div>
          </div>

          {error && (
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
          )}

          {workLogs.length > 0 ? (
            <ul className="space-y-3">
              {workLogs.map((log) => (
                <li
                  key={log.id}
                  className="rounded-xl border border-[#E1E9E6] bg-white p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-[#172B2A]">
                        {log.workTitle}
                      </h2>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#687B77]">
                        <span className="inline-flex items-center gap-1 capitalize">
                          <BriefcaseBusiness size={13} />
                          {log.trade}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={13} />
                          {log.locality}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays size={13} />
                          {formatDate(log.completionDate)}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                        LEVEL_STYLES[log.evidenceLevel] || LEVEL_STYLES.L1
                      }`}
                    >
                      {LEVEL_LABELS[log.evidenceLevel] || log.evidenceLevel}
                    </span>
                  </div>

                  <p className="mt-3 text-sm leading-6 text-[#425653]">
                    {log.workDescription}
                  </p>

                  {log.skills?.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {log.skills.map((s) => (
                        <span
                          key={s}
                          className="rounded-full bg-[#E5F3F0] px-2.5 py-0.5 text-xs font-medium text-[#123B3A]"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  )}

                  {log.attestation && (
                    <div className="mt-3 rounded-lg bg-[#F7FAF9] px-3 py-2 text-xs text-[#425653]">
                      <span className="font-semibold">
                        {log.attestation.attestorType === 'RWA' ? 'RWA' : 'Client'}:
                      </span>{' '}
                      {log.attestation.attestorName} ({log.attestation.maskedAttestorMobile}) ·{' '}
                      <span className="font-semibold">{log.attestation.outcome}</span>
                    </div>
                  )}

                  {log.evidenceLevel === 'L1' && (
                    <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-[#E1E9E6] pt-3">
                      <button
                        type="button"
                        onClick={() => startEdit(log)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#176B63] hover:underline"
                      >
                        <Edit3 size={13} />
                        Edit self-recorded work log
                      </button>
                      <button
                        type="button"
                        onClick={() => openAttestationModal(log)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
                      >
                        <Send size={13} />
                        Request L2 Client/RWA Attestation
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-xl border border-dashed border-[#C9D6D2] bg-white p-10 text-center">
              <p className="text-sm font-semibold text-[#172B2A]">
                No work logs recorded yet
              </p>
              <p className="mt-1 text-xs text-[#687B77]">
                Use the form to add your completed projects and build your portable work history.
              </p>
            </div>
          )}
        </section>
      </main>

      {attestModalLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E1E9E6] bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-[#172B2A]">
              Request L2 Client / RWA Attestation
            </h3>
            <p className="mt-1 text-xs text-[#687B77]">
              Work log: <span className="font-semibold">{attestModalLog.workTitle}</span>
            </p>

            {attestResult ? (
              <div className="mt-4 space-y-3">
                <p className="rounded-lg bg-green-50 p-3 text-xs text-green-800">
                  OTP sent to {attestResult.maskedAttestorMobile}. Share this verification link
                  with your {attestResult.attestorType === 'RWA' ? 'RWA representative' : 'client'} to
                  confirm L2 attestation:
                </p>
                <div className="flex items-center gap-2 rounded-lg border border-[#C9D6D2] bg-[#F7FAF9] p-2">
                  <code className="flex-1 truncate text-xs text-[#172B2A]">
                    {`${window.location.origin}/attest-work/${attestResult.challengeToken}`}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(
                        `${window.location.origin}/attest-work/${attestResult.challengeToken}`
                      )
                      setCopiedLink(true)
                    }}
                    className="inline-flex items-center gap-1 rounded bg-[#176B63] px-2.5 py-1 text-xs font-semibold text-white"
                  >
                    <Copy size={12} />
                    {copiedLink ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setAttestModalLog(null)}
                  className="w-full rounded-lg border border-[#C9D6D2] py-2 text-xs font-semibold text-[#425653]"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleRequestAttestation} className="mt-4 space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#425653]">
                    Attestor Type
                  </label>
                  <select
                    value={attestForm.attestorType}
                    onChange={(e) =>
                      setAttestForm((p) => ({ ...p, attestorType: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
                  >
                    <option value="CLIENT">Client / Homeowner</option>
                    <option value="RWA">RWA / Society Representative</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#425653]">
                    Attestor Name
                  </label>
                  <input
                    type="text"
                    required
                    value={attestForm.attestorName}
                    onChange={(e) =>
                      setAttestForm((p) => ({ ...p, attestorName: e.target.value }))
                    }
                    placeholder="e.g. Suresh Nair"
                    className="mt-1 w-full rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
                  />
                </div>
                {attestForm.attestorType === 'RWA' && (
                  <div>
                    <label className="block text-xs font-semibold text-[#425653]">
                      RWA / Society Name
                    </label>
                    <input
                      type="text"
                      value={attestForm.attestorOrg}
                      onChange={(e) =>
                        setAttestForm((p) => ({ ...p, attestorOrg: e.target.value }))
                      }
                      placeholder="e.g. Greenview Apartments RWA"
                      className="mt-1 w-full rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold text-[#425653]">
                    Attestor Mobile Number (Cannot be your own)
                  </label>
                  <input
                    type="tel"
                    required
                    value={attestForm.attestorMobile}
                    onChange={(e) =>
                      setAttestForm((p) => ({ ...p, attestorMobile: e.target.value }))
                    }
                    placeholder="+919876543210"
                    className="mt-1 w-full rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
                  />
                </div>

                {attestError && (
                  <p className="rounded-lg bg-red-50 p-2.5 text-xs text-red-700">
                    {attestError}
                  </p>
                )}

                <div className="flex gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={attestSubmitting}
                    className="flex-1 rounded-lg bg-[#176B63] py-2 text-xs font-semibold text-white hover:bg-[#12554E] disabled:opacity-60"
                  >
                    {attestSubmitting ? 'Sending OTP...' : 'Send Attestation OTP'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAttestModalLog(null)}
                    className="rounded-lg border border-[#C9D6D2] px-4 py-2 text-xs font-semibold text-[#425653]"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default WorkPortfolio
