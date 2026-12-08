import { useCallback, useEffect, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
} from 'lucide-react'
import api from '../lib/api'

const ROW_STATUS_BADGE = {
  ACCEPTED: 'bg-green-100 text-green-800',
  REJECTED: 'bg-red-100 text-red-800',
  DUPLICATE_IN_FILE: 'bg-amber-100 text-amber-800',
  EXISTING_WORKER: 'bg-blue-100 text-blue-800',
}

function BulkOnboardingPanel({ apiPrefix, tokenKey, canImport = true }) {
  const [batches, setBatches] = useState([])
  const [previewBatch, setPreviewBatch] = useState(null)
  const [fileName, setFileName] = useState('bulk-onboarding.csv')
  const [csvContent, setCsvContent] = useState('')
  const [confirmedCheck, setConfirmedCheck] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const authHeaders = useCallback(
    () => ({
      Authorization: `Bearer ${sessionStorage.getItem(tokenKey)}`,
    }),
    [tokenKey]
  )

  const loadBatches = useCallback(async () => {
    try {
      const res = await api.get(`${apiPrefix}/batches`, { headers: authHeaders() })
      setBatches(res.data?.data?.batches || [])
    } catch {
      // Ignore initial list failure if unverified
    }
  }, [apiPrefix, authHeaders])

  useEffect(() => {
    loadBatches()
  }, [loadBatches])

  async function handleDownloadTemplate() {
    setError('')
    try {
      const res = await api.get(`${apiPrefix}/template`, {
        headers: authHeaders(),
        responseType: 'blob',
      })
      const url = window.URL.createObjectURL(new Blob([res.data]))
      const a = document.createElement('a')
      a.href = url
      a.download = 'workcred-bulk-onboarding-template.csv'
      a.click()
      window.URL.revokeObjectURL(url)
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to download CSV template.')
    }
  }

  function handleFileChange(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setFileName(file.name)
    const reader = new FileReader()
    reader.onload = () => {
      setCsvContent(String(reader.result || ''))
    }
    reader.readAsText(file)
  }

  async function handlePreview(e) {
    e.preventDefault()
    setError('')
    setNotice('')
    setConfirmedCheck(false)
    setLoading(true)
    try {
      const res = await api.post(
        `${apiPrefix}/preview`,
        { fileName, csvContent },
        { headers: authHeaders() }
      )
      setPreviewBatch(res.data?.data?.batch || null)
      await loadBatches()
    } catch (err) {
      setError(err.response?.data?.message || 'CSV preview validation failed.')
    } finally {
      setLoading(false)
    }
  }

  async function handleConfirm() {
    if (!previewBatch || !confirmedCheck) return
    setError('')
    setNotice('')
    setLoading(true)
    try {
      const res = await api.post(
        `${apiPrefix}/${previewBatch.batchId}/confirm`,
        { confirm: true },
        { headers: authHeaders() }
      )
      const confirmed = res.data?.data?.batch
      setPreviewBatch(confirmed)
      setNotice(
        `Batch ${confirmed?.batchId} confirmed (${confirmed?.acceptedCount} invites created). Workers must still complete OTP verification, consent, and document upload.`
      )
      await loadBatches()
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to confirm bulk import batch.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-[#E1E9E6] bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-[#172B2A]">
              <FileSpreadsheet size={18} className="text-[#176B63]" />
              Controlled Bulk Onboarding (Max 100 Rows / Batch)
            </h2>
            <p className="mt-1 text-xs text-[#687B77]">
              Bulk import stages onboarding invites only. It never bypasses OTP verification,
              consent policies, document upload, or manual review, and never auto-approves.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#C9D6D2] px-3 py-2 text-xs font-semibold text-[#172B2A] hover:bg-[#F2F6F5]"
          >
            <Download size={14} />
            Download CSV Template
          </button>
        </div>

        {error && <p className="rounded-lg bg-red-50 p-3 text-xs text-red-700">{error}</p>}
        {notice && (
          <div className="flex items-start gap-2 rounded-lg bg-green-50 p-3 text-xs text-green-800">
            <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {canImport && (
          <form onSubmit={handlePreview} className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-[#176B63] bg-[#F7FAF9] px-4 py-2 text-xs font-semibold text-[#176B63]">
                <Upload size={14} />
                Choose CSV File
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
              <span className="text-xs text-[#687B77]">{fileName}</span>
            </div>

            <textarea
              rows={5}
              required
              value={csvContent}
              onChange={(e) => setCsvContent(e.target.value)}
              placeholder="fullName,mobileNumber,primaryTrade,skills,yearsOfExperience,city,state,preferredLanguage"
              className="w-full rounded-lg border border-[#C9D6D2] p-3 font-mono text-xs"
            />

            <button
              type="submit"
              disabled={loading || !csvContent.trim()}
              className="rounded-lg bg-[#176B63] px-5 py-2 text-xs font-semibold text-white hover:bg-[#12554E] disabled:opacity-60"
            >
              {loading ? 'Validating...' : 'Preview & Validate CSV'}
            </button>
          </form>
        )}
      </div>

      {/* Preview & Row-Level Error Report */}
      {previewBatch && (
        <div className="rounded-xl border border-[#E1E9E6] bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#172B2A]">
              Batch {previewBatch.batchId} · {previewBatch.status}
            </h3>
            <span className="text-xs text-[#687B77]">
              Total Rows: {previewBatch.totalRows}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg bg-green-50 p-3">
              <p className="text-xs text-green-700">Accepted</p>
              <p className="text-xl font-bold text-green-900">
                {previewBatch.acceptedCount}
              </p>
            </div>
            <div className="rounded-lg bg-red-50 p-3">
              <p className="text-xs text-red-700">Rejected</p>
              <p className="text-xl font-bold text-red-900">
                {previewBatch.rejectedCount}
              </p>
            </div>
            <div className="rounded-lg bg-amber-50 p-3">
              <p className="text-xs text-amber-700">Duplicates in CSV</p>
              <p className="text-xl font-bold text-amber-900">
                {previewBatch.duplicateCount}
              </p>
            </div>
            <div className="rounded-lg bg-blue-50 p-3">
              <p className="text-xs text-blue-700">Existing Workers</p>
              <p className="text-xl font-bold text-blue-900">
                {previewBatch.existingWorkerCount}
              </p>
            </div>
          </div>

          <div className="max-h-72 overflow-auto rounded-lg border border-[#E1E9E6]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F7FAF9] text-[#687B77]">
                <tr>
                  <th className="px-3 py-2">Row</th>
                  <th className="px-3 py-2">Name</th>
                  <th className="px-3 py-2">Mobile</th>
                  <th className="px-3 py-2">Trade</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Details</th>
                </tr>
              </thead>
              <tbody>
                {previewBatch.rowResults?.map((r) => (
                  <tr key={r.rowNumber} className="border-t border-[#F2F6F5]">
                    <td className="px-3 py-2">{r.rowNumber}</td>
                    <td className="px-3 py-2 font-semibold">{r.fullName || '-'}</td>
                    <td className="px-3 py-2">{r.maskedMobile || '-'}</td>
                    <td className="px-3 py-2 capitalize">{r.primaryTrade || '-'}</td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          ROW_STATUS_BADGE[r.status] || 'bg-gray-100'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-[#425653]">
                      {r.errors?.length ? r.errors.join('; ') : 'Valid for invite'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {previewBatch.status === 'PREVIEWED' && previewBatch.acceptedCount > 0 && canImport && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 space-y-3">
              <label className="flex items-start gap-2 text-xs text-amber-950 cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmedCheck}
                  onChange={(e) => setConfirmedCheck(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  I confirm importing {previewBatch.acceptedCount} validated row(s) as staged
                  onboarding invites. Each worker must still verify their mobile via OTP,
                  accept consent policies, and upload identity documents.
                </span>
              </label>
              <button
                type="button"
                disabled={!confirmedCheck || loading}
                onClick={handleConfirm}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#176B63] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                <AlertTriangle size={14} />
                Confirm & Stage Import Batch
              </button>
            </div>
          )}
        </div>
      )}

      {/* Batch History */}
      <div className="rounded-xl border border-[#E1E9E6] bg-white p-6">
        <h3 className="text-sm font-bold text-[#172B2A]">
          Import Batch History ({batches.length})
        </h3>
        {batches.length > 0 ? (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E1E9E6] text-[#687B77]">
                  <th className="py-2">Batch ID</th>
                  <th className="py-2">File</th>
                  <th className="py-2">Status</th>
                  <th className="py-2">Accepted</th>
                  <th className="py-2">Rejected / Dup / Existing</th>
                  <th className="py-2">Inspect</th>
                </tr>
              </thead>
              <tbody>
                {batches.map((b) => (
                  <tr key={b.batchId} className="border-b border-[#F2F6F5]">
                    <td className="py-2 font-semibold">{b.batchId}</td>
                    <td className="py-2">{b.fileName}</td>
                    <td className="py-2">{b.status}</td>
                    <td className="py-2">{b.acceptedCount}</td>
                    <td className="py-2">
                      {b.rejectedCount} / {b.duplicateCount} / {b.existingWorkerCount}
                    </td>
                    <td className="py-2">
                      <button
                        type="button"
                        onClick={() => setPreviewBatch(b)}
                        className="font-semibold text-[#176B63] hover:underline"
                      >
                        View Report
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-2 text-xs text-[#687B77]">No bulk onboarding batches yet.</p>
        )}
      </div>
    </div>
  )
}

export default BulkOnboardingPanel
