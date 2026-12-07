
import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  AlertTriangle,
  UploadCloud,
  Send,
  FileText,
  X,
  CheckCircle2,
} from 'lucide-react'

// TEMPORARY DEVELOPMENT FIXTURE
// Replace this with the correction data returned by the backend API.
const correction = {
  section: 'Identity Documents',
  field: 'Driving Licence — Back Side',
  reasonCode: 'DOC_BLUR_BACK',
  workerMessage:
    'The back side of your driving licence is not clear enough to review. Please upload a new photograph in good lighting, ensuring all text is visible.',
  requestedAt: 'Demo correction request',
}

const MAX_FILE_SIZE = 5 * 1024 * 1024

const ALLOWED_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]

function formatFileSize(bytes) {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function ActionNeeded() {
  const fileInputRef = useRef(null)

  const [selectedFile, setSelectedFile] = useState(null)
  const [workerNote, setWorkerNote] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  function handleFileChange(event) {
    const file = event.target.files?.[0]

    if (!file) return

    setError('')
    setMessage('')

    if (!ALLOWED_TYPES.includes(file.type)) {
      setSelectedFile(null)
      event.target.value = ''
      setError('Please select a JPG, PNG, WEBP or PDF file.')
      return
    }

    if (file.size > MAX_FILE_SIZE) {
      setSelectedFile(null)
      event.target.value = ''
      setError('File size must not exceed 5 MB.')
      return
    }

    setSelectedFile(file)
  }

  function removeFile() {
    setSelectedFile(null)
    setError('')
    setMessage('')

    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  function handleResubmit() {
    if (!selectedFile) {
      setError('Please attach a replacement document first.')
      return
    }

    // Backend upload and correction-resubmission API
    // have not been implemented yet.
    setMessage(
      'File selected successfully. Secure upload and resubmission are not connected yet.'
    )
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F7F6] text-[#172B2A]">

      {/* HEADER */}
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
              Fix Requested Item
            </span>
          </div>

          <span className="rounded-full bg-[#FFF4D6] px-3 py-1.5 text-xs font-semibold text-[#B7791F]">
            Action Needed
          </span>

        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="mx-auto grid w-full max-w-4xl flex-1 grid-cols-1 items-start gap-8 px-6 py-8 lg:grid-cols-12">

        {/* CORRECTION FORM */}
        <section className="flex flex-col gap-5 rounded-xl border border-[#E1E9E6] bg-white p-6 md:p-8 lg:col-span-7">

          {/* DEVELOPMENT NOTICE */}
          <div className="rounded-lg border border-[#C9D6D2] bg-[#F4F7F6] p-3 text-xs leading-5 text-[#425653]">
            Development preview: correction details below are
            temporary demo data, not a live reviewer request.
          </div>

          {/* CORRECTION DETAILS */}
          <div className="flex items-start gap-3 rounded-lg border border-[#F0D9A6] bg-[#FFF4D6] p-4">

            <AlertTriangle
              size={21}
              className="mt-0.5 shrink-0 text-[#B7791F]"
            />

            <div className="flex flex-col gap-2">

              <h1 className="text-base font-semibold text-[#765B2D]">
                {correction.section} — {correction.field}
              </h1>

              <p className="text-sm leading-6 text-[#172B2A]">
                {correction.workerMessage}
              </p>

              <p className="text-xs text-[#687B77]">
                Reason code: {correction.reasonCode}
              </p>

              <p className="text-xs text-[#687B77]">
                {correction.requestedAt}
              </p>

            </div>
          </div>

          {/* FILE UPLOAD */}
          <div className="flex flex-col gap-2">

            <label className="text-sm font-semibold">
              Upload replacement file
            </label>

            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.pdf"
              onChange={handleFileChange}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-3 rounded-lg border-2 border-dashed border-[#176B63] bg-[#E5F3F0]/40 p-5 text-left transition hover:bg-[#E5F3F0]"
            >
              <UploadCloud
                size={28}
                className="shrink-0 text-[#176B63]"
              />

              <div>
                <p className="text-sm font-semibold">
                  Tap to attach clear replacement photo
                </p>

                <p className="mt-1 text-xs text-[#687B77]">
                  JPG, PNG, WEBP or PDF · Maximum 5 MB
                </p>
              </div>
            </button>

            {selectedFile && (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-[#D7E9E5] bg-[#E5F3F0] p-3">

                <div className="flex min-w-0 items-center gap-2">
                  <FileText
                    size={20}
                    className="shrink-0 text-[#176B63]"
                  />

                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">
                      {selectedFile.name}
                    </p>

                    <p className="text-xs text-[#687B77]">
                      {formatFileSize(selectedFile.size)}
                      {' · '}
                      Selected locally, not uploaded
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={removeFile}
                  aria-label="Remove selected file"
                  className="rounded-lg p-2 text-[#B42318] hover:bg-white"
                >
                  <X size={18} />
                </button>

              </div>
            )}

          </div>

          {/* REVIEWER NOTE */}
          <div className="flex flex-col gap-2">

            <label
              htmlFor="worker-note"
              className="text-sm font-semibold"
            >
              Note for reviewer (Optional)
            </label>

            <textarea
              id="worker-note"
              rows={3}
              maxLength={500}
              value={workerNote}
              onChange={(event) => {
                setWorkerNote(event.target.value)
                setMessage('')
              }}
              placeholder="e.g. Re-taken in daylight with all corners visible."
              className="w-full rounded-lg border border-[#C9D6D2] bg-white p-3 text-sm outline-none focus:border-[#176B63] focus:ring-2 focus:ring-[#E5F3F0]"
            />

            <p className="text-right text-xs text-[#687B77]">
              {workerNote.length}/500
            </p>

          </div>

          {/* ERROR MESSAGE */}
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {/* INFORMATION MESSAGE */}
          {message && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-lg border border-[#C9D6D2] bg-[#E5F3F0] p-3 text-sm text-[#123B3A]"
            >
              <CheckCircle2 size={19} className="shrink-0" />
              {message}
            </div>
          )}

          {/* ACTION BUTTONS */}
          <div className="flex flex-col-reverse justify-between gap-3 border-t border-[#E1E9E6] pt-5 sm:flex-row">

            <Link
              to="/worker/dashboard"
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[#E1E9E6] px-5 text-sm font-semibold hover:bg-[#F4F7F6]"
            >
              Back to Home
            </Link>

            <button
              type="button"
              disabled={!selectedFile}
              onClick={handleResubmit}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#176B63] px-6 text-sm font-bold text-white transition hover:bg-[#123B3A] disabled:cursor-not-allowed disabled:bg-[#E1E9E6] disabled:text-[#687B77]"
            >
              Resubmit for Review
              <Send size={16} />
            </button>

          </div>

        </section>

        {/* APPROVAL TIPS */}
        <aside className="flex flex-col gap-4 rounded-xl border border-[#E1E9E6] bg-white p-6 lg:col-span-5">

          <h2 className="text-base font-semibold text-[#172B2A]">
            Tips for fast approval
          </h2>

          <ul className="flex flex-col gap-3 text-sm leading-6 text-[#425653]">

            <li>
              • Place the ID card on a flat, dark surface in bright daylight.
            </li>

            <li>
              • Avoid flash glare over the laminated text or QR code.
            </li>

            <li>
              • Only the requested section needs to be updated.
            </li>

          </ul>

        </aside>

      </main>

      {/* FOOTER */}
      <footer className="border-t border-[#E1E9E6] bg-white px-6 py-4">
        <p className="text-center text-xs text-[#687B77]">
          WORKCRED · Portable Service Provider Identity
        </p>
      </footer>

    </div>
  )
}

export default ActionNeeded
