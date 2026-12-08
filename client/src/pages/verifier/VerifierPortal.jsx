import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CheckCircle2,
  FileClock,
  LogOut,
  QrCode,
  ShieldCheck,
  Users,
  XCircle,
} from 'lucide-react'
import api from '../../lib/api'

const VERIFIER_TOKEN_KEY = 'workcred_verifier_token'

const PASS_STATUS_STYLES = {
  ACTIVE: 'bg-green-100 text-green-800',
  EXPIRED: 'bg-amber-100 text-amber-800',
  SUSPENDED: 'bg-red-100 text-red-800',
  REVOKED: 'bg-red-100 text-red-800',
}

function VerifierPortal() {
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState('scan')
  const [profile, setProfile] = useState(null)
  const [users, setUsers] = useState([])
  const [auditLogs, setAuditLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  // Pass QR Scan state
  const [qrInput, setQrInput] = useState('')
  const [scanResult, setScanResult] = useState(null)
  const [scanError, setScanError] = useState('')
  const [scanning, setScanning] = useState(false)

  // L2 Work Attestation state
  const [challengeInput, setChallengeInput] = useState('')
  const [challengeData, setChallengeData] = useState(null)
  const [otp, setOtp] = useState('')
  const [outcome, setOutcome] = useState('ATTESTED')
  const [remarks, setRemarks] = useState('')
  const [attestMsg, setAttestMsg] = useState('')
  const [attestError, setAttestError] = useState('')

  // Team Account Creation
  const [newUserForm, setNewUserForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'GATE_GUARD',
  })

  const authHeaders = () => ({
    Authorization: `Bearer ${sessionStorage.getItem(VERIFIER_TOKEN_KEY)}`,
  })

  const loadAll = useCallback(async () => {
    const token = sessionStorage.getItem(VERIFIER_TOKEN_KEY)
    if (!token) {
      navigate('/verifier/login', { replace: true })
      return
    }
    setLoading(true)
    setError('')
    try {
      const meRes = await api.get('/verifier/me', { headers: authHeaders() })
      const meData = meRes.data?.data
      setProfile(meData)

      if (meData?.user?.role === 'VERIFIER_ADMIN') {
        const [usersRes, auditRes] = await Promise.all([
          api.get('/verifier/users', { headers: authHeaders() }),
          api.get('/verifier/audit-logs', { headers: authHeaders() }),
        ])
        setUsers(usersRes.data?.data?.users || [])
        setAuditLogs(auditRes.data?.data?.auditLogs || [])
      }
    } catch (err) {
      if (err.response?.status === 401) {
        sessionStorage.removeItem(VERIFIER_TOKEN_KEY)
        navigate('/verifier/login', { replace: true })
        return
      }
      setError(err.response?.data?.message || 'Unable to load verifier workspace.')
    } finally {
      setLoading(false)
    }
  }, [navigate])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  async function handleScanPass(e) {
    e.preventDefault()
    setScanError('')
    setScanResult(null)
    setScanning(true)
    try {
      const res = await api.post(
        '/verifier/passes/scan',
        { qrValue: qrInput.trim() },
        { headers: authHeaders() }
      )
      setScanResult(res.data?.data?.pass || null)
      if (profile?.user?.role === 'VERIFIER_ADMIN') {
        const auditRes = await api.get('/verifier/audit-logs', { headers: authHeaders() })
        setAuditLogs(auditRes.data?.data?.auditLogs || [])
      }
    } catch (err) {
      setScanError(err.response?.data?.message || 'Unable to verify WORKCRED Pass.')
    } finally {
      setScanning(false)
    }
  }

  function extractChallengeToken(raw) {
    const trimmed = String(raw || '').trim()
    const m = trimmed.match(/\/attest-work\/([0-9a-f]{48})/i)
    return m ? m[1] : trimmed
  }

  async function handleLookupAttestation(e) {
    e.preventDefault()
    setAttestError('')
    setAttestMsg('')
    setChallengeData(null)
    const token = extractChallengeToken(challengeInput)
    try {
      const res = await api.get(`/verifier/work-attestations/${token}`, {
        headers: authHeaders(),
      })
      setChallengeData({ token, ...res.data?.data?.challenge })
    } catch (err) {
      setAttestError(err.response?.data?.message || 'Attestation request not found.')
    }
  }

  async function handleVerifyAttestation(e) {
    e.preventDefault()
    if (!challengeData) return
    setAttestError('')
    setAttestMsg('')
    try {
      const res = await api.post(
        `/verifier/work-attestations/${challengeData.token}/verify`,
        {
          otp: otp.trim(),
          outcome,
          ...(remarks.trim() ? { remarks: remarks.trim() } : {}),
        },
        { headers: authHeaders() }
      )
      const att = res.data?.data?.attestation
      setAttestMsg(
        att?.outcome === 'ATTESTED'
          ? 'Work log confirmed and upgraded to L2.'
          : 'Work log dispute recorded.'
      )
      setChallengeData(null)
      setOtp('')
      await loadAll()
    } catch (err) {
      setAttestError(err.response?.data?.message || 'OTP verification failed.')
    }
  }

  async function handleCreateUser(e) {
    e.preventDefault()
    setNotice('')
    setError('')
    try {
      await api.post('/verifier/users', newUserForm, { headers: authHeaders() })
      setNotice('Verifier account created.')
      setNewUserForm({ name: '', email: '', password: '', role: 'GATE_GUARD' })
      await loadAll()
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to create verifier user.')
    }
  }

  async function handleToggleUser(u) {
    const nextStatus = u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE'
    try {
      await api.patch(
        `/verifier/users/${u.id}/status`,
        { status: nextStatus, reason: `Updated by admin (${nextStatus})` },
        { headers: authHeaders() }
      )
      setNotice(`Updated ${u.email} to ${nextStatus}.`)
      await loadAll()
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to update user status.')
    }
  }

  function logout() {
    sessionStorage.removeItem(VERIFIER_TOKEN_KEY)
    navigate('/verifier/login', { replace: true })
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7FAF9] p-10 text-center text-sm text-[#425653]">
        Loading verifier workspace...
      </div>
    )
  }

  const org = profile?.org
  const user = profile?.user
  const isAdmin = user?.role === 'VERIFIER_ADMIN'
  const canAttest = ['VERIFIER_ADMIN', 'RWA_ATTESTOR'].includes(user?.role)

  return (
    <div className="min-h-screen bg-[#F7FAF9] text-[#172B2A]">
      <header className="border-b border-[#E1E9E6] bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#176B63] text-white">
              <ShieldCheck size={18} />
            </div>
            <div>
              <p className="text-sm font-bold">
                {org?.orgName} ({org?.orgCode})
              </p>
              <p className="text-xs text-[#687B77]">
                {user?.name} · {user?.role} · {org?.orgType}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1 rounded-lg border border-[#C9D6D2] px-3 py-1.5 text-xs font-semibold text-[#425653]"
          >
            <LogOut size={13} />
            Sign Out
          </button>
        </div>

        <div className="mx-auto flex max-w-5xl flex-wrap gap-1 px-4 pb-2">
          <button
            type="button"
            onClick={() => setActiveTab('scan')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              activeTab === 'scan'
                ? 'bg-[#E5F3F0] text-[#176B63]'
                : 'text-[#687B77] hover:bg-[#F2F6F5]'
            }`}
          >
            QR & Pass Verification
          </button>
          {canAttest && (
            <button
              type="button"
              onClick={() => setActiveTab('attest')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                activeTab === 'attest'
                  ? 'bg-[#E5F3F0] text-[#176B63]'
                  : 'text-[#687B77] hover:bg-[#F2F6F5]'
              }`}
            >
              L2 OTP Attestation
            </button>
          )}
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => setActiveTab('team')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  activeTab === 'team'
                    ? 'bg-[#E5F3F0] text-[#176B63]'
                    : 'text-[#687B77] hover:bg-[#F2F6F5]'
                }`}
              >
                Verifier Accounts ({users.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('logs')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  activeTab === 'logs'
                    ? 'bg-[#E5F3F0] text-[#176B63]'
                    : 'text-[#687B77] hover:bg-[#F2F6F5]'
                }`}
              >
                Access & Audit Logs
              </button>
            </>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8">
        {error && <p className="rounded-lg bg-red-50 p-3 text-xs text-red-700">{error}</p>}
        {notice && <p className="rounded-lg bg-green-50 p-3 text-xs text-green-800">{notice}</p>}

        {activeTab === 'scan' && (
          <section className="rounded-xl border border-[#E1E9E6] bg-white p-6 space-y-4">
            <div className="flex items-center gap-2">
              <QrCode size={18} className="text-[#176B63]" />
              <h2 className="text-base font-bold">Scan or Lookup WORKCRED Pass</h2>
            </div>
            <p className="text-xs text-[#687B77]">
              Paste the scanned QR verification URL or enter the Pass ID (e.g. WCP-2026-...).
              Only publicly permitted credential details are shown.
            </p>

            <form onSubmit={handleScanPass} className="flex flex-wrap gap-2">
              <input
                type="text"
                required
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                placeholder="https://.../verify/WCP-2026-XXXXXXXXXXXX or WCP-2026-..."
                className="min-w-[260px] flex-1 rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={scanning}
                className="rounded-lg bg-[#176B63] px-5 py-2 text-sm font-semibold text-white"
              >
                {scanning ? 'Checking...' : 'Verify Pass'}
              </button>
            </form>

            {scanError && (
              <div className="flex items-center gap-2 rounded-lg bg-red-50 p-3 text-xs text-red-700">
                <XCircle size={16} />
                <span>{scanError}</span>
              </div>
            )}

            {scanResult && (
              <div className="rounded-xl border border-[#E1E9E6] bg-[#F7FAF9] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs text-[#687B77]">Pass ID: {scanResult.passId}</p>
                    {scanResult.profile && (
                      <h3 className="text-lg font-bold">{scanResult.profile.fullName}</h3>
                    )}
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      PASS_STATUS_STYLES[scanResult.status] || 'bg-gray-100 text-gray-800'
                    }`}
                  >
                    {scanResult.status}
                  </span>
                </div>

                {scanResult.profile ? (
                  <div className="text-xs text-[#425653] space-y-1">
                    <p>
                      <span className="font-semibold">Trade:</span>{' '}
                      <span className="capitalize">{scanResult.profile.primaryTrade}</span> ·{' '}
                      <span className="font-semibold">Tier:</span>{' '}
                      {scanResult.profile.verificationTier}
                    </p>
                    {scanResult.profile.skills?.length > 0 && (
                      <p>
                        <span className="font-semibold">Skills:</span>{' '}
                        {scanResult.profile.skills.join(', ')}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-red-700">
                    This credential is currently {scanResult.status}. Profile details are
                    withheld.
                  </p>
                )}
              </div>
            )}
          </section>
        )}

        {activeTab === 'attest' && canAttest && (
          <section className="rounded-xl border border-[#E1E9E6] bg-white p-6 space-y-4">
            <h2 className="text-base font-bold">L2 RWA Work-Log OTP Attestation</h2>
            <p className="text-xs text-[#687B77]">
              Paste the worker&apos;s attestation link or 48-character challenge token to review
              and confirm completed work with the 6-digit OTP.
            </p>

            <form onSubmit={handleLookupAttestation} className="flex flex-wrap gap-2">
              <input
                type="text"
                required
                value={challengeInput}
                onChange={(e) => setChallengeInput(e.target.value)}
                placeholder="https://.../attest-work/<token> or challenge token"
                className="min-w-[260px] flex-1 rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="rounded-lg bg-[#176B63] px-4 py-2 text-sm font-semibold text-white"
              >
                Load Challenge
              </button>
            </form>

            {attestMsg && (
              <div className="flex items-center gap-2 rounded-lg bg-green-50 p-3 text-xs text-green-800">
                <CheckCircle2 size={16} />
                <span>{attestMsg}</span>
              </div>
            )}
            {attestError && (
              <p className="rounded-lg bg-red-50 p-3 text-xs text-red-700">{attestError}</p>
            )}

            {challengeData && (
              <form onSubmit={handleVerifyAttestation} className="rounded-xl border border-[#E1E9E6] p-4 space-y-3">
                <p className="text-sm font-bold">{challengeData.workLog?.workTitle}</p>
                <p className="text-xs text-[#425653]">
                  {challengeData.workLog?.workDescription}
                </p>
                <p className="text-xs text-[#687B77]">
                  Worker: {challengeData.workerSummary?.firstName} · Locality:{' '}
                  {challengeData.workLog?.locality} · Mobile: {challengeData.maskedAttestorMobile}
                </p>

                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder="6-digit OTP"
                    className="rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
                  />
                  <select
                    value={outcome}
                    onChange={(e) => setOutcome(e.target.value)}
                    className="rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
                  >
                    <option value="ATTESTED">Confirm Work (Upgrade to L2)</option>
                    <option value="DISPUTED">Dispute Work</option>
                  </select>
                </div>
                <input
                  type="text"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Optional remarks"
                  className="w-full rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#176B63] px-4 py-2 text-xs font-semibold text-white"
                >
                  Verify OTP & Submit Attestation
                </button>
              </form>
            )}
          </section>
        )}

        {activeTab === 'team' && isAdmin && (
          <section className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-xl border border-[#E1E9E6] bg-white p-6 lg:col-span-5">
              <h2 className="flex items-center gap-2 text-base font-bold">
                <Users size={16} />
                Add Gate / RWA Verifier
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
                  <option value="GATE_GUARD">GATE_GUARD (QR Pass Lookup Only)</option>
                  <option value="RWA_ATTESTOR">RWA_ATTESTOR (QR + L2 OTP Attestation)</option>
                  <option value="VERIFIER_ADMIN">VERIFIER_ADMIN</option>
                </select>
                <button
                  type="submit"
                  className="w-full rounded-lg bg-[#176B63] py-2 text-xs font-semibold text-white"
                >
                  Add Account
                </button>
              </form>
            </div>

            <div className="rounded-xl border border-[#E1E9E6] bg-white p-6 lg:col-span-7">
              <h2 className="text-base font-bold">Verifier Accounts ({users.length})</h2>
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
                    {users.map((u) => (
                      <tr key={u.id} className="border-b border-[#F2F6F5]">
                        <td className="py-2 font-semibold">{u.name}</td>
                        <td className="py-2">{u.email}</td>
                        <td className="py-2">{u.role}</td>
                        <td className="py-2">{u.status}</td>
                        <td className="py-2">
                          {u.id !== user?.id && (
                            <button
                              type="button"
                              onClick={() => handleToggleUser(u)}
                              className="font-semibold text-[#176B63] hover:underline"
                            >
                              {u.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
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

        {activeTab === 'logs' && isAdmin && (
          <section className="rounded-xl border border-[#E1E9E6] bg-white p-6">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <FileClock size={16} />
              Access & Attestation Logs ({auditLogs.length})
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E1E9E6] text-[#687B77]">
                    <th className="py-2">Event</th>
                    <th className="py-2">Verifier</th>
                    <th className="py-2">Reference</th>
                    <th className="py-2">Summary</th>
                    <th className="py-2">Outcome</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((l) => (
                    <tr key={l.id} className="border-b border-[#F2F6F5]">
                      <td className="py-2 font-semibold">{l.action}</td>
                      <td className="py-2">{l.actorName}</td>
                      <td className="py-2">{l.targetReference || '-'}</td>
                      <td className="py-2">{l.summary}</td>
                      <td className="py-2">{l.outcome}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </div>
  )
}

export default VerifierPortal
