import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  AlertTriangle,
  UploadCloud,
  Send,
  FileText,
  X,
  CheckCircle2,
  RefreshCw,
  Save,
} from 'lucide-react'
import api from '../../lib/api'

const WORKER_ACCESS_TOKEN_KEY = 'workcred_access_token'
const MAX_FILE_SIZE = 5 * 1024 * 1024
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'application/pdf']

const DOCUMENT_TYPE_LABELS = {
  IDENTITY_PROOF: 'Identity Proof',
  ADDRESS_PROOF: 'Address Proof',
  SKILL_CERTIFICATE: 'Skill Certificate',
  EXPERIENCE_PROOF: 'Experience Proof',
  OTHER: 'Supporting Document',
}

function formatFileSize(bytes) {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function ActionNeeded() {
  const navigate = useNavigate()
  const fileInputRef = useRef(null)

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const [worker, setWorker] = useState(null)
  const [corrections, setCorrections] = useState([])
  const [documents, setDocuments] = useState([])
  const [taxonomy, setTaxonomy] = useState([])

  // Permitted profile edit fields
  const [profileForm, setProfileForm] = useState({
    fullName: '',
    workingLocality: '',
    yearsOfExperience: '',
    workSummary: '',
    email: '',
    primaryTrade: '',
    skills: [],
  })
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileMessage, setProfileMessage] = useState('')

  // Replacement document upload state
  const [documentType, setDocumentType] = useState('IDENTITY_PROOF')
  const [selectedFile, setSelectedFile] = useState(null)
  const [uploadingDoc, setUploadingDoc] = useState(false)
  const [docMessage, setDocMessage] = useState('')

  // Resubmission state
  const [workerNote, setWorkerNote] = useState('')
  const [resubmitting, setResubmitting] = useState(false)
  const [resubmitResult, setResubmitResult] = useState(null)
  const [error, setError] = useState('')

  const loadCorrections = useCallback(async () => {
    const token = sessionStorage.getItem(WORKER_ACCESS_TOKEN_KEY)
    if (!token) {
      navigate('/worker/auth', { replace: true })
      return
    }

    try {
      setLoading(true)
      setLoadError('')

      const [response, taxRes] = await Promise.all([
        api.get('/workers/me/corrections', {
          headers: { Authorization: `Bearer ${token}` },
        }),
        api.get('/taxonomy').catch(() => null),
      ])

      const data = response.data?.data
      if (!data?.worker) {
        throw new Error('Correction details were not returned by the server.')
      }

      if (taxRes?.data?.data?.trades) {
        setTaxonomy(taxRes.data.data.trades)
      }

      setWorker(data.worker)
      setCorrections(Array.isArray(data.corrections) ? data.corrections : [])
      setDocuments(Array.isArray(data.documents) ? data.documents : [])

      setProfileForm({
        fullName: data.worker.fullName || '',
        workingLocality: data.worker.workingLocality || '',
        yearsOfExperience:
          typeof data.worker.yearsOfExperience === 'number'
            ? String(data.worker.yearsOfExperience)
            : '',
        workSummary: data.worker.workSummary || '',
        email: data.worker.email || '',
        primaryTrade: data.worker.primaryTrade || '',
        skills: Array.isArray(data.worker.skills) ? data.worker.skills : [],
      })

      const docCorrection = (data.corrections || []).find(
        (c) => c.status === 'OPEN' && c.affectedDocumentType
      )
      if (docCorrection?.affectedDocumentType) {
        setDocumentType(docCorrection.affectedDocumentType)
      }
    } catch (err) {
      if (err.response?.status === 401) {
        sessionStorage.removeItem(WORKER_ACCESS_TOKEN_KEY)
        navigate('/worker/auth', { replace: true })
        return
      }

      setLoadError(
        err.response?.data?.message ||
          err.message ||
          'Unable to load your correction requests.'
      )
    } finally {
      setLoading(false)
    }
  }, [navigate])

  useEffect(() => {
    loadCorrections()
  }, [loadCorrections])

  const isActionNeeded = worker?.applicationStatus === 'ACTION_NEEDED'

  async function handleSaveProfileCorrection(event) {
    event.preventDefault()
    setError('')
    setProfileMessage('')

    const yearsNum = Number(profileForm.yearsOfExperience)
    if (!Number.isInteger(yearsNum) || yearsNum < 0 || yearsNum > 70) {
      setError('Enter a valid whole number of experience years (0–70).')
      return
    }

    try {
      setSavingProfile(true)
      await api.patch('/workers/me/corrections/profile', {
        fullName: profileForm.fullName.trim(),
        workingLocality: profileForm.workingLocality.trim(),
        yearsOfExperience: yearsNum,
        workSummary: profileForm.workSummary.trim(),
        email: profileForm.email.trim(),
        ...(profileForm.primaryTrade ? { primaryTrade: profileForm.primaryTrade } : {}),
        ...(profileForm.skills?.length > 0 ? { skills: profileForm.skills } : {}),
      })

      setProfileMessage('Profile corrections saved successfully.')
      await loadCorrections()
    } catch (err) {
      if (err.response?.status === 401) {
        sessionStorage.removeItem(WORKER_ACCESS_TOKEN_KEY)
        navigate('/worker/auth', { replace: true })
        return
      }
      setError(
        err.response?.data?.message ||
          'Unable to save profile corrections. Please try again.'
      )
    } finally {
      setSavingProfile(false)
    }
  }

  function handleFileChange(event) {
    const file = event.target.files?.[0]
    if (!file) return

    setError('')
    setDocMessage('')

    if (!ALLOWED_TYPES.includes(file.type)) {
      setSelectedFile(null)
      event.target.value = ''
      setError('Please select a PDF, JPG or PNG file.')
      return
    }

    if (file.size < 1 || file.size > MAX_FILE_SIZE) {
      setSelectedFile(null)
      event.target.value = ''
      setError('File size must be greater than 0 and must not exceed 5 MB.')
      return
    }

    setSelectedFile(file)
  }

  function removeFile() {
    setSelectedFile(null)
    setError('')
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  async function handleUploadReplacement() {
    if (!selectedFile) {
      setError('Please select a replacement document first.')
      return
    }

    setError('')
    setDocMessage('')

    try {
      setUploadingDoc(true)
      const formData = new FormData()
      formData.append('document', selectedFile)
      formData.append('documentType', documentType)

      await api.post('/workers/me/documents', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })

      setSelectedFile(null)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
      setDocMessage('Replacement document uploaded securely.')
      await loadCorrections()
    } catch (err) {
      if (err.response?.status === 401) {
        sessionStorage.removeItem(WORKER_ACCESS_TOKEN_KEY)
        navigate('/worker/auth', { replace: true })
        return
      }
      setError(
        err.response?.data?.message ||
          'Document upload failed. Please try again.'
      )
    } finally {
      setUploadingDoc(false)
    }
  }

  async function handleResubmit() {
    setError('')

    if (
      !window.confirm(
        'Are you sure you want to resubmit your application for review?'
      )
    ) {
      return
    }

    try {
      setResubmitting(true)
      const response = await api.post('/workers/me/resubmit', {
        ...(workerNote.trim() ? { workerResponseNote: workerNote.trim() } : {}),
      })

      setResubmitResult(response.data?.data || { applicationStatus: 'SUBMITTED' })
      await loadCorrections()
    } catch (err) {
      if (err.response?.status === 401) {
        sessionStorage.removeItem(WORKER_ACCESS_TOKEN_KEY)
        navigate('/worker/auth', { replace: true })
        return
      }
      setError(
        err.response?.data?.message ||
          'Unable to resubmit your application. Please complete all requested corrections.'
      )
    } finally {
      setResubmitting(false)
    }
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F4F7F6] p-6">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#D5E6E1] border-t-[#176B63]" />
          <p className="mt-4 text-sm font-medium text-[#425653]">
            Loading correction details...
          </p>
        </div>
      </main>
    )
  }

  if (loadError) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F4F7F6] p-6">
        <div className="w-full max-w-md rounded-xl border border-[#E1E9E6] bg-white p-6 text-center">
          <h1 className="text-lg font-bold text-[#172B2A]">
            Unable to load corrections
          </h1>
          <p className="mt-2 text-sm text-[#687B77]">{loadError}</p>
          <button
            type="button"
            onClick={loadCorrections}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#176B63] px-5 py-2.5 text-sm font-semibold text-white"
          >
            <RefreshCw size={15} />
            Try Again
          </button>
        </div>
      </main>
    )
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F7F6] text-[#172B2A]">
      <header className="sticky top-0 z-10 border-b border-[#E1E9E6] bg-white px-6 py-3.5">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              to="/worker/dashboard"
              aria-label="Back to Worker Home"
              className="-ml-2 rounded-lg p-2 text-[#172B2A] hover:bg-[#F4F7F6]"
            >
              <ArrowLeft size={20} />
            </Link>
            <span className="text-base font-semibold text-[#123B3A]">
              Corrections & Resubmission
            </span>
          </div>

          <span className="rounded-full bg-[#FFF4D6] px-3 py-1.5 text-xs font-semibold text-[#B7791F]">
            {worker?.applicationStatus?.replaceAll('_', ' ') || 'Status'}
          </span>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-4xl flex-1 grid-cols-1 items-start gap-8 px-6 py-8 lg:grid-cols-12">
        <section className="flex flex-col gap-6 rounded-xl border border-[#E1E9E6] bg-white p-6 md:p-8 lg:col-span-7">
          {resubmitResult && (
            <div className="rounded-xl border border-[#B7DFD5] bg-[#E5F3F0] p-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-[#176B63]" />
                <div>
                  <h2 className="text-sm font-bold text-[#123B3A]">
                    Application resubmitted ({resubmitResult.applicationStatus})
                  </h2>
                  <p className="mt-1 text-xs text-[#425653]">
                    Your updated application has been submitted for administrator review.
                  </p>
                  <Link
                    to="/worker/dashboard"
                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#176B63] px-4 py-2 text-xs font-semibold text-white"
                  >
                    Return to Dashboard
                  </Link>
                </div>
              </div>
            </div>
          )}

          {!isActionNeeded && !resubmitResult && (
            <div className="rounded-lg border border-[#C9D6D2] bg-[#F8FAF9] p-4 text-sm text-[#425653]">
              Your application is currently <strong>{worker?.applicationStatus}</strong>.
              Edits and resubmission are only permitted when the status is{' '}
              <strong>ACTION NEEDED</strong>.
            </div>
          )}

          {/* Requested Corrections List */}
          <div className="flex flex-col gap-3">
            <h1 className="text-base font-bold text-[#123B3A]">
              Requested Corrections ({corrections.length})
            </h1>

            {corrections.length > 0 ? (
              corrections.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start gap-3 rounded-lg border border-[#F0D9A6] bg-[#FFF4D6] p-4"
                >
                  <AlertTriangle size={20} className="mt-0.5 shrink-0 text-[#B7791F]" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#765B2D]">
                        {item.category.replaceAll('_', ' ')}
                        {item.affectedField ? ` · ${item.affectedField}` : ''}
                        {item.affectedDocumentType
                          ? ` · ${DOCUMENT_TYPE_LABELS[item.affectedDocumentType] || item.affectedDocumentType}`
                          : ''}
                      </span>
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-[#765B2D]">
                        {item.status}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm leading-6 text-[#172B2A]">
                      {item.instructions}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-[#687B77]">
                No specific correction requests recorded.
              </p>
            )}
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              {error}
            </p>
          )}

          {/* Permitted Profile Corrections */}
          {isActionNeeded && (
            <form onSubmit={handleSaveProfileCorrection} className="flex flex-col gap-4 border-t border-[#E1E9E6] pt-5">
              <h2 className="text-sm font-bold text-[#123B3A]">
                Update Permitted Profile Details
              </h2>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-xs font-medium text-[#425653]">
                  Full name
                  <input
                    type="text"
                    value={profileForm.fullName}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, fullName: e.target.value }))
                    }
                    className="rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm text-[#172B2A]"
                    required
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs font-medium text-[#425653]">
                  Working locality
                  <input
                    type="text"
                    value={profileForm.workingLocality}
                    onChange={(e) =>
                      setProfileForm((p) => ({
                        ...p,
                        workingLocality: e.target.value,
                      }))
                    }
                    className="rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm text-[#172B2A]"
                    required
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs font-medium text-[#425653]">
                  Years of experience
                  <input
                    type="number"
                    min={0}
                    max={70}
                    value={profileForm.yearsOfExperience}
                    onChange={(e) =>
                      setProfileForm((p) => ({
                        ...p,
                        yearsOfExperience: e.target.value,
                      }))
                    }
                    className="rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm text-[#172B2A]"
                    required
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs font-medium text-[#425653]">
                  Email (optional)
                  <input
                    type="email"
                    value={profileForm.email}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, email: e.target.value }))
                    }
                    className="rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm text-[#172B2A]"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1 text-xs font-medium text-[#425653]">
                Work summary
                <textarea
                  rows={2}
                  value={profileForm.workSummary}
                  onChange={(e) =>
                    setProfileForm((p) => ({ ...p, workSummary: e.target.value }))
                  }
                  className="rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm text-[#172B2A]"
                />
              </label>

              {taxonomy.length > 0 && (
                <div className="space-y-2 rounded-lg border border-[#E1E9E6] bg-[#F8FAF9] p-3">
                  <label className="flex flex-col gap-1 text-xs font-medium text-[#425653]">
                    Primary trade
                    <select
                      value={profileForm.primaryTrade}
                      onChange={(e) =>
                        setProfileForm((p) => ({
                          ...p,
                          primaryTrade: e.target.value,
                          skills: [],
                        }))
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
                    <p className="text-xs font-medium text-[#425653]">
                      Structured skills
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {(
                        taxonomy.find((t) => t.tradeId === profileForm.primaryTrade)
                          ?.skills || []
                      ).map((s) => {
                        const selected = profileForm.skills.includes(s.name)
                        return (
                          <button
                            key={s.skillId}
                            type="button"
                            onClick={() =>
                              setProfileForm((p) => ({
                                ...p,
                                skills: selected
                                  ? p.skills.filter((item) => item !== s.name)
                                  : [...p.skills, s.name],
                              }))
                            }
                            className={`rounded-full border px-2.5 py-1 text-xs font-medium ${
                              selected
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
                </div>
              )}

              {profileMessage && (
                <p className="text-xs font-semibold text-[#176B63]">
                  {profileMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-lg border border-[#176B63] bg-white px-4 py-2 text-sm font-semibold text-[#176B63] disabled:opacity-50"
              >
                <Save size={15} />
                {savingProfile ? 'Saving...' : 'Save Profile Correction'}
              </button>
            </form>
          )}

          {/* Replacement Document Upload */}
          {isActionNeeded && (
            <div className="flex flex-col gap-3 border-t border-[#E1E9E6] pt-5">
              <h2 className="text-sm font-bold text-[#123B3A]">
                Upload Replacement Document
              </h2>

              <label className="flex flex-col gap-1 text-xs font-medium text-[#425653]">
                Document category
                <select
                  value={documentType}
                  onChange={(e) => setDocumentType(e.target.value)}
                  className="rounded-lg border border-[#C9D6D2] bg-white px-3 py-2 text-sm text-[#172B2A]"
                >
                  {Object.entries(DOCUMENT_TYPE_LABELS).map(([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={handleFileChange}
                className="text-sm text-[#425653]"
              />

              {selectedFile && (
                <div className="flex items-center justify-between rounded-lg border border-[#E1E9E6] bg-[#F8FAF9] px-3 py-2 text-xs">
                  <span className="flex items-center gap-2 truncate font-medium">
                    <FileText size={15} className="text-[#176B63]" />
                    {selectedFile.name} ({formatFileSize(selectedFile.size)})
                  </span>
                  <button
                    type="button"
                    onClick={removeFile}
                    aria-label="Remove selected file"
                    className="p-1 text-[#687B77] hover:text-red-600"
                  >
                    <X size={15} />
                  </button>
                </div>
              )}

              {docMessage && (
                <p className="text-xs font-semibold text-[#176B63]">
                  {docMessage}
                </p>
              )}

              <button
                type="button"
                disabled={!selectedFile || uploadingDoc}
                onClick={handleUploadReplacement}
                className="inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-lg border border-[#176B63] bg-white px-4 py-2 text-sm font-semibold text-[#176B63] disabled:opacity-50"
              >
                <UploadCloud size={15} />
                {uploadingDoc ? 'Uploading...' : 'Upload Replacement Document'}
              </button>
            </div>
          )}

          {/* Resubmit Application */}
          {isActionNeeded && (
            <div className="flex flex-col gap-3 border-t border-[#E1E9E6] pt-5">
              <label className="flex flex-col gap-1 text-xs font-medium text-[#425653]">
                Note for reviewer (optional)
                <textarea
                  rows={2}
                  value={workerNote}
                  onChange={(e) => setWorkerNote(e.target.value)}
                  placeholder="Describe the updates you made..."
                  className="rounded-lg border border-[#C9D6D2] px-3 py-2 text-sm text-[#172B2A]"
                />
              </label>

              <button
                type="button"
                disabled={resubmitting}
                onClick={handleResubmit}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#176B63] px-6 text-sm font-bold text-white hover:bg-[#123B3A] disabled:opacity-50"
              >
                <Send size={16} />
                {resubmitting ? 'Resubmitting...' : 'Resubmit Application'}
              </button>
            </div>
          )}
        </section>

        {/* Right column: Current Documents */}
        <aside className="flex flex-col gap-4 rounded-xl border border-[#E1E9E6] bg-white p-6 lg:col-span-5">
          <h2 className="text-sm font-bold text-[#123B3A]">
            Uploaded Documents ({documents.length})
          </h2>

          {documents.length > 0 ? (
            <ul className="flex flex-col gap-3">
              {documents.map((doc) => (
                <li
                  key={doc.id}
                  className="rounded-lg border border-[#E1E9E6] bg-[#F8FAF9] p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#172B2A]">
                      {DOCUMENT_TYPE_LABELS[doc.documentType] || doc.documentType}
                    </span>
                    <span className="rounded-full bg-white px-2 py-0.5 font-semibold text-[#425653]">
                      {doc.reviewStatus}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-[#687B77]">
                    {doc.originalFileName}
                  </p>
                  {doc.reviewNote && (
                    <p className="mt-1.5 text-[#765B2D]">
                      Note: {doc.reviewNote}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-[#687B77]">No documents uploaded yet.</p>
          )}
        </aside>
      </main>
    </div>
  )
}

export default ActionNeeded
