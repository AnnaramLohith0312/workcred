import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  FileClock,
  LogOut,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react'
import api from '../../lib/api'
import BulkOnboardingPanel from '../../components/BulkOnboardingPanel'

const AGENCY_TOKEN_KEY = 'workcred_agency_token'

function AgencyPortal() {
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState('directory')
  const [profile, setProfile] = useState(null)
  const [links, setLinks] = useState([])
  const [workLogs, setWorkLogs] = useState([])
  const [teamUsers, setTeamUsers] = useState([])
  const [auditLogs, setAuditLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [searchQuery, setSearchQuery] = useState('')
  const [linkForm, setLinkForm] = useState({
    applicationId: '',
    relationshipType: 'CONTRACTED',
  })

  const [newUserForm, setNewUserForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'AGENCY_ATTESTOR',
  })

  const [profileForm, setProfileForm] = useState({
    displayName: '',
    city: '',
    state: '',
    contactEmail: '',
    contactPhone: '',
  })

  const [activeLog, setActiveLog] = useState(null)
  const [actionMode, setActionMode] = useState('ATTEST')
  const [evidenceReference, setEvidenceReference] = useState('')
  const [remarks, setRemarks] = useState('')
  const [reason, setReason] = useState('')
  const [actionError, setActionError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const authHeaders = () => ({
    Authorization: `Bearer ${sessionStorage.getItem(AGENCY_TOKEN_KEY)}`,
  })

  const loadAll = useCallback(async () => {
    const token = sessionStorage.getItem(AGENCY_TOKEN_KEY)
    if (!token) {
      navigate('/agency/login', { replace: true })
      return
    }
    setLoading(true)
    setError('')
    try {
      const meRes = await api.get('/agency/me', { headers: authHeaders() })
      const meData = meRes.data?.data
      setProfile(meData)
      setProfileForm({
        displayName: meData?.agency?.displayName || '',
        city: meData?.agency?.city || '',
        state: meData?.agency?.state || '',
        contactEmail: meData?.agency?.contactEmail || '',
        contactPhone: meData?.agency?.contactPhone || '',
      })

      const linksRes = await api.get('/agency/workers', { headers: authHeaders() })
      setLinks(linksRes.data?.data?.links || [])

      if (meData?.agency?.verificationStatus === 'VERIFIED') {
        const logsRes = await api.get('/agency/work-logs', { headers: authHeaders() })
        setWorkLogs(logsRes.data?.data?.workLogs || [])
      } else {
        setWorkLogs([])
      }

      if (meData?.user?.role === 'AGENCY_ADMIN') {
        const usersRes = await api.get('/agency/users', { headers: authHeaders() })
        setTeamUsers(usersRes.data?.data?.users || [])
      }

      if (['AGENCY_ADMIN', 'AGENCY_VIEWER'].includes(meData?.user?.role)) {
        const auditRes = await api.get('/agency/audit-logs', { headers: authHeaders() })
        setAuditLogs(auditRes.data?.data?.auditLogs || [])
      }
    } catch (err) {
      if (err.response?.status === 401) {
        sessionStorage.removeItem(AGENCY_TOKEN_KEY)
        navigate('/agency/login', { replace: true })
        return
      }
      setError(err.response?.data?.message || 'Unable to load agency workspace.')
    } finally {
      setLoading(false)
    }
  }, [navigate])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  async function handleLinkWorker(e) {
    e.preventDefault()
    setNotice('')
    setError('')
    try {
      await api.post('/agency/workers/link', linkForm, { headers: authHeaders() })
      setNotice('Worker invitation sent. The worker must confirm in their portfolio.')
      setLinkForm({ applicationId: '', relationshipType: 'CONTRACTED' })
      await loadAll()
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to invite worker.')
    }
  }

  async function handleEndLink(linkId) {
    setNotice('')
    setError('')
    try {
      await api.patch(
        `/agency/workers/links/${linkId}/end`,
        { reason: 'Association ended by agency administrator' },
        { headers: authHeaders() }
      )
      setNotice('Worker association ended.')
      await loadAll()
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to end worker association.')
    }
  }

  async function handleCreateUser(e) {
    e.preventDefault()
    setNotice('')
    setError('')
    try {
      await api.post('/agency/users', newUserForm, { headers: authHeaders() })
      setNotice('Team member added.')
      setNewUserForm({ name: '', email: '', password: '', role: 'AGENCY_ATTESTOR' })
      await loadAll()
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to create team member.')
    }
  }

  async function handleToggleUserStatus(targetUser) {
    setNotice('')
    setError('')
    const nextStatus = targetUser.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE'
    try {
      await api.patch(
        `/agency/users/${targetUser.id}/status`,
        {
          status: nextStatus,
          reason:
            nextStatus === 'SUSPENDED'
              ? 'Access revoked by agency administrator'
              : 'Access restored by agency administrator',
        },
        { headers: authHeaders() }
      )
      setNotice(`Updated ${targetUser.email} to ${nextStatus}.`)
      await loadAll()
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to update user access.')
    }
  }

  async function handleSaveProfile(e) {
    e.preventDefault()
    setNotice('')
    setError('')
    try {
      await api.patch('/agency/profile', profileForm, { headers: authHeaders() })
      setNotice('Agency profile updated.')
      await loadAll()
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to update agency profile.')
    }
  }

  function openAction(log, mode) {
    setActiveLog(log)
    setActionMode(mode)
    setEvidenceReference(log.agencyAttestation?.evidenceReference || '')
    setRemarks(log.agencyAttestation?.remarks || '')
    setReason('')
    setActionError('')
  }

  async function handleWorkLogAction(e) {
    e.preventDefault()
    if (!activeLog) return
    setActionError('')
    setSubmitting(true)
    try {
      if (actionMode === 'ATTEST') {
        await api.post(
          `/agency/work-logs/${activeLog.id}/attest`,
          {
            evidenceReference: evidenceReference.trim(),
            ...(remarks.trim() ? { remarks: remarks.trim() } : {}),
          },
          { headers: authHeaders() }
        )
      } else if (actionMode === 'CORRECT') {
        await api.patch(
          `/agency/work-logs/${activeLog.id}/correct`,
          {
            ...(evidenceReference.trim() ? { evidenceReference: evidenceReference.trim() } : {}),
            ...(remarks.trim() ? { remarks: remarks.trim() } : {}),
            reason: reason.trim(),
          },
          { headers: authHeaders() }
        )
      } else {
        await api.post(
          `/agency/work-logs/${activeLog.id}/revoke`,
          { reason: reason.trim() },
          { headers: authHeaders() }
        )
      }
      setActiveLog(null)
      await loadAll()
    } catch (err) {
      setActionError(err.response?.data?.message || 'Action failed.')
    } finally {
      setSubmitting(false)
    }
  }

  function logout() {
    sessionStorage.removeItem(AGENCY_TOKEN_KEY)
    navigate('/agency/login', { replace: true })
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7FAF9] p-10 text-center text-sm text-[#425653]">
        Loading agency workspace...
      </div>
    )
  }

  const agency = profile?.agency
  const user = profile?.user
  const isVerified = agency?.verificationStatus === 'VERIFIED'
  const isAdmin = user?.role === 'AGENCY_ADMIN'
  const canAttest = isVerified && ['AGENCY_ADMIN', 'AGENCY_ATTESTOR'].includes(user?.role)

  const filteredLinks = links.filter((l) => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return true
    return (
      l.workerName.toLowerCase().includes(q) ||
      l.applicationId.toLowerCase().includes(q) ||
      (l.primaryTrade || '').toLowerCase().includes(q)
    )
  })

  return (
    <div className="min-h-screen bg-[#F7FAF9] text-[#172B2A]">
      <header className="border-b border-[#E1E9E6] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#176B63] text-white">
              <Building2 size={18} />
            </div>
            <div>
              <p className="text-sm font-bold">
                {agency?.displayName} ({agency?.agencyCode})
              </p>
              <p className="text-xs text-[#687B77]">
                {user?.name} · {user?.role}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                isVerified
                  ? 'bg-green-100 text-green-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {agency?.verificationStatus}
            </span>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1 rounded-lg border border-[#C9D6D2] px-3 py-1.5 text-xs font-semibold text-[#425653]"
            >
              <LogOut size={13} />
              Sign Out
            </button>
          </div>
        </div>

        {/* Workspace Navigation Tabs */}
        <div className="mx-auto flex max-w-6xl flex-wrap gap-1 px-4 pb-2">
          {[
            { id: 'directory', label: `Worker Directory (${links.length})` },
            { id: 'worklogs', label: `Work-Logs & L3 (${workLogs.length})` },
            ...(isVerified && ['AGENCY_ADMIN', 'AGENCY_VIEWER'].includes(user?.role)
              ? [{ id: 'bulk', label: 'Bulk Onboarding' }]
              : []),
            ...(isAdmin ? [{ id: 'team', label: `Team & Access (${teamUsers.length})` }] : []),
            { id: 'profile', label: 'Agency Profile' },
            ...(['AGENCY_ADMIN', 'AGENCY_VIEWER'].includes(user?.role)
              ? [{ id: 'audit', label: 'Audit History' }]
              : []),
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                activeTab === tab.id
                  ? 'bg-[#E5F3F0] text-[#176B63]'
                  : 'text-[#687B77] hover:bg-[#F2F6F5]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
        {!isVerified && (
          <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <AlertTriangle size={18} className="mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold">Agency Verification Required</p>
              <p className="text-xs">
                Your agency status is {agency?.verificationStatus}. Only agencies verified by
                WORKCRED Compliance can invite workers or attest work records to L3.
              </p>
            </div>
          </div>
        )}

        {error && <p className="rounded-lg bg-red-50 p-3 text-xs text-red-700">{error}</p>}
        {notice && <p className="rounded-lg bg-green-50 p-3 text-xs text-green-800">{notice}</p>}

        {activeTab === 'directory' && (
          <section className="rounded-xl border border-[#E1E9E6] bg-white p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative min-w-[220px] flex-1 max-w-sm">
                <Search size={14} className="absolute left-3 top-2.5 text-[#687B77]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search name, application ID, trade"
                  className="w-full rounded-lg border border-[#C9D6D2] py-1.5 pl-8 pr-3 text-xs"
                />
              </div>

              {isVerified && isAdmin && (
                <form onSubmit={handleLinkWorker} className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    required
                    value={linkForm.applicationId}
                    onChange={(e) =>
                      setLinkForm((p) => ({ ...p, applicationId: e.target.value }))
                    }
                    placeholder="Worker Application ID (e.g. WC-2026-...)"
                    className="rounded-lg border border-[#C9D6D2] px-3 py-1.5 text-xs"
                  />
                  <select
                    value={linkForm.relationshipType}
                    onChange={(e) =>
                      setLinkForm((p) => ({ ...p, relationshipType: e.target.value }))
                    }
                    className="rounded-lg border border-[#C9D6D2] px-2.5 py-1.5 text-xs"
                  >
                    <option value="CONTRACTED">Contracted</option>
                    <option value="EMPLOYED">Employed</option>
                    <option value="DISPATCHED">Dispatched</option>
                  </select>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-lg bg-[#176B63] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    <UserPlus size={13} />
                    Invite Worker
                  </button>
                </form>
              )}
            </div>

            {filteredLinks.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E1E9E6] text-[#687B77]">
                      <th className="py-2">Worker</th>
                      <th className="py-2">Application ID</th>
                      <th className="py-2">Trade</th>
                      <th className="py-2">App Status</th>
                      <th className="py-2">Tier / Pass</th>
                      <th className="py-2">Association</th>
                      {isAdmin && <th className="py-2">Actions</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLinks.map((l) => (
                      <tr key={l.id} className="border-b border-[#F2F6F5]">
                        <td className="py-2.5 font-semibold">{l.workerName}</td>
                        <td className="py-2.5">{l.applicationId}</td>
                        <td className="py-2.5 capitalize">{l.primaryTrade || '-'}</td>
                        <td className="py-2.5">{l.applicationStatus || '-'}</td>
                        <td className="py-2.5">
                          {l.verificationTier} · {l.passStatus}
                        </td>
                        <td className="py-2.5">
                          {l.relationshipType} ({l.status})
                        </td>
                        {isAdmin && (
                          <td className="py-2.5">
                            {['PENDING_WORKER_CONFIRMATION', 'ACTIVE'].includes(l.status) && (
                              <button
                                type="button"
                                onClick={() => handleEndLink(l.id)}
                                className="text-red-700 hover:underline font-semibold"
                              >
                                Remove
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-[#687B77]">No associated workers match your filter.</p>
            )}
          </section>
        )}

        {activeTab === 'worklogs' && (
          <section className="rounded-xl border border-[#E1E9E6] bg-white p-6">
            <h2 className="text-base font-bold">
              Work Records for L3 Review ({workLogs.length})
            </h2>

            {workLogs.length > 0 ? (
              <div className="mt-4 space-y-3">
                {workLogs.map((log) => {
                  const issuedByThisAgency =
                    log.evidenceLevel === 'L3' &&
                    log.agencyAttestation?.agencyId === agency?.id

                  return (
                    <div key={log.id} className="rounded-xl border border-[#E1E9E6] p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold text-[#176B63]">
                            {log.workerName} · {log.applicationId}
                          </p>
                          <h3 className="text-sm font-bold">{log.workTitle}</h3>
                          <p className="mt-1 text-xs text-[#425653]">{log.workDescription}</p>
                          <p className="mt-1 text-xs text-[#687B77]">
                            {log.trade} · {log.locality}
                          </p>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            log.evidenceLevel === 'L3'
                              ? 'bg-green-100 text-green-800'
                              : 'bg-gray-100 text-gray-800'
                          }`}
                        >
                          {log.evidenceLevel}
                        </span>
                      </div>

                      {log.agencyAttestation && (
                        <div className="mt-3 rounded-lg bg-[#F7FAF9] p-2.5 text-xs text-[#425653]">
                          Ref:{' '}
                          <span className="font-semibold">
                            {log.agencyAttestation.evidenceReference}
                          </span>{' '}
                          · Signed by {log.agencyAttestation.signedByName} · Outcome:{' '}
                          <span className="font-semibold">{log.agencyAttestation.outcome}</span>
                        </div>
                      )}

                      <div className="mt-3 flex flex-wrap gap-3">
                        {canAttest && log.evidenceLevel !== 'L3' && (
                          <button
                            type="button"
                            onClick={() => openAction(log, 'ATTEST')}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#176B63] px-3 py-1.5 text-xs font-semibold text-white"
                          >
                            <ShieldCheck size={13} />
                            Attest to L3
                          </button>
                        )}
                        {canAttest && issuedByThisAgency && (
                          <button
                            type="button"
                            onClick={() => openAction(log, 'CORRECT')}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#C9D6D2] px-3 py-1.5 text-xs font-semibold text-[#172B2A]"
                          >
                            <CheckCircle2 size={13} />
                            Correct L3 Record
                          </button>
                        )}
                        {isAdmin && isVerified && issuedByThisAgency && (
                          <button
                            type="button"
                            onClick={() => openAction(log, 'REVOKE')}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700"
                          >
                            <XCircle size={13} />
                            Revoke L3
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <p className="mt-3 text-xs text-[#687B77]">
                No work logs available from active linked workers.
              </p>
            )}
          </section>
        )}

        {activeTab === 'bulk' && isVerified && (
          <BulkOnboardingPanel
            apiPrefix="/agency/bulk-onboarding"
            tokenKey="workcred_agency_token"
            canImport={isAdmin}
          />
        )}

        {activeTab === 'team' && isAdmin && (
          <section className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-xl border border-[#E1E9E6] bg-white p-6 lg:col-span-5">
              <h2 className="flex items-center gap-2 text-base font-bold">
                <Users size={16} />
                Add Agency User
              </h2>
              <form onSubmit={handleCreateUser} className="mt-4 space-y-3">
                <input
                  type="text"
                  required
                  placeholder="Full Name"
                  value={newUserForm.name}
                  onChange={(e) => setNewUserForm((p) => ({ ...p, name: e.target.value }))}
                  className="w-full rounded-lg border border-[#C9D6D2] px-3 py-2 text-xs"
                />
                <input
                  type="email"
                  required
                  placeholder="Email"
                  value={newUserForm.email}
                  onChange={(e) => setNewUserForm((p) => ({ ...p, email: e.target.value }))}
                  className="w-full rounded-lg border border-[#C9D6D2] px-3 py-2 text-xs"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  placeholder="Password (min 8 chars)"
                  value={newUserForm.password}
                  onChange={(e) => setNewUserForm((p) => ({ ...p, password: e.target.value }))}
                  className="w-full rounded-lg border border-[#C9D6D2] px-3 py-2 text-xs"
                />
                <select
                  value={newUserForm.role}
                  onChange={(e) => setNewUserForm((p) => ({ ...p, role: e.target.value }))}
                  className="w-full rounded-lg border border-[#C9D6D2] px-3 py-2 text-xs"
                >
                  <option value="AGENCY_ATTESTOR">AGENCY_ATTESTOR</option>
                  <option value="AGENCY_VIEWER">AGENCY_VIEWER</option>
                  <option value="AGENCY_ADMIN">AGENCY_ADMIN</option>
                </select>
                <button
                  type="submit"
                  className="w-full rounded-lg bg-[#176B63] py-2 text-xs font-semibold text-white"
                >
                  Create User
                </button>
              </form>
            </div>

            <div className="rounded-xl border border-[#E1E9E6] bg-white p-6 lg:col-span-7">
              <h2 className="text-base font-bold">Team Members ({teamUsers.length})</h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E1E9E6] text-[#687B77]">
                      <th className="py-2">Name</th>
                      <th className="py-2">Email</th>
                      <th className="py-2">Role</th>
                      <th className="py-2">Status</th>
                      <th className="py-2">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {teamUsers.map((u) => (
                      <tr key={u.id} className="border-b border-[#F2F6F5]">
                        <td className="py-2 font-semibold">{u.name}</td>
                        <td className="py-2">{u.email}</td>
                        <td className="py-2">{u.role}</td>
                        <td className="py-2">{u.status}</td>
                        <td className="py-2">
                          {u.id !== user?.id && (
                            <button
                              type="button"
                              onClick={() => handleToggleUserStatus(u)}
                              className="font-semibold text-[#176B63] hover:underline"
                            >
                              {u.status === 'ACTIVE' ? 'Revoke Access' : 'Restore'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {activeTab === 'profile' && (
          <section className="rounded-xl border border-[#E1E9E6] bg-white p-6">
            <h2 className="text-base font-bold">Agency Profile</h2>
            <p className="mt-1 text-xs text-[#687B77]">
              Legal Name: {agency?.legalName} · {agency?.registrationType}:{' '}
              {agency?.registrationNumber} · Code: {agency?.agencyCode}
            </p>
            <form onSubmit={handleSaveProfile} className="mt-4 grid gap-3 sm:grid-cols-2 max-w-2xl">
              <input
                type="text"
                disabled={!isAdmin}
                value={profileForm.displayName}
                onChange={(e) => setProfileForm((p) => ({ ...p, displayName: e.target.value }))}
                placeholder="Display Name"
                className="rounded-lg border border-[#C9D6D2] px-3 py-2 text-xs"
              />
              <input
                type="email"
                disabled={!isAdmin}
                value={profileForm.contactEmail}
                onChange={(e) => setProfileForm((p) => ({ ...p, contactEmail: e.target.value }))}
                placeholder="Contact Email"
                className="rounded-lg border border-[#C9D6D2] px-3 py-2 text-xs"
              />
              <input
                type="text"
                disabled={!isAdmin}
                value={profileForm.city}
                onChange={(e) => setProfileForm((p) => ({ ...p, city: e.target.value }))}
                placeholder="City"
                className="rounded-lg border border-[#C9D6D2] px-3 py-2 text-xs"
              />
              <input
                type="text"
                disabled={!isAdmin}
                value={profileForm.state}
                onChange={(e) => setProfileForm((p) => ({ ...p, state: e.target.value }))}
                placeholder="State"
                className="rounded-lg border border-[#C9D6D2] px-3 py-2 text-xs"
              />
              <input
                type="tel"
                disabled={!isAdmin}
                value={profileForm.contactPhone}
                onChange={(e) => setProfileForm((p) => ({ ...p, contactPhone: e.target.value }))}
                placeholder="Contact Phone"
                className="rounded-lg border border-[#C9D6D2] px-3 py-2 text-xs"
              />
              {isAdmin && (
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    className="rounded-lg bg-[#176B63] px-4 py-2 text-xs font-semibold text-white"
                  >
                    Save Agency Profile
                  </button>
                </div>
              )}
            </form>
          </section>
        )}

        {activeTab === 'audit' && (
          <section className="rounded-xl border border-[#E1E9E6] bg-white p-6">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <FileClock size={16} />
              Organisation Audit History ({auditLogs.length})
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E1E9E6] text-[#687B77]">
                    <th className="py-2">Action</th>
                    <th className="py-2">Actor</th>
                    <th className="py-2">Summary</th>
                    <th className="py-2">Outcome</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((a) => (
                    <tr key={a.id} className="border-b border-[#F2F6F5]">
                      <td className="py-2 font-semibold">{a.action}</td>
                      <td className="py-2">{a.actorName}</td>
                      <td className="py-2">{a.summary}</td>
                      <td className="py-2">{a.outcome}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>

      {activeLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E1E9E6] bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold">
              {actionMode === 'ATTEST'
                ? 'Issue L3 Agency Attestation'
                : actionMode === 'CORRECT'
                  ? 'Correct L3 Agency Record'
                  : 'Revoke L3 Agency Attestation'}
            </h3>
            <p className="mt-1 text-xs text-[#687B77]">{activeLog.workTitle}</p>

            <form onSubmit={handleWorkLogAction} className="mt-4 space-y-3">
              {actionMode !== 'REVOKE' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-[#425653]">
                      Agency Evidence Reference
                    </label>
                    <input
                      type="text"
                      required={actionMode === 'ATTEST'}
                      value={evidenceReference}
                      onChange={(e) => setEvidenceReference(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#425653]">
                      Attestation Remarks
                    </label>
                    <textarea
                      rows={2}
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
                    />
                  </div>
                </>
              )}

              {actionMode !== 'ATTEST' && (
                <div>
                  <label className="block text-xs font-semibold text-[#425653]">
                    Reason
                  </label>
                  <textarea
                    rows={2}
                    required
                    minLength={5}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
                  />
                </div>
              )}

              {actionError && (
                <p className="rounded-lg bg-red-50 p-2.5 text-xs text-red-700">{actionError}</p>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 rounded-lg bg-[#176B63] py-2 text-xs font-semibold text-white"
                >
                  {submitting ? 'Saving...' : 'Confirm'}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveLog(null)}
                  className="rounded-lg border border-[#C9D6D2] px-4 py-2 text-xs font-semibold text-[#425653]"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default AgencyPortal
