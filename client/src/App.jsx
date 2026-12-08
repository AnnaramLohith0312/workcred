import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import api from './lib/api'
import {
  ArrowLeft, ArrowRight, CheckCircle2, Circle, CircleHelp,
  Droplets, Hammer, Lock, PaintRoller, Scissors, Shield,
  ShieldCheck, Sparkles, Volume2, Wind, Zap,Upload,
FileText,
Save,
} from 'lucide-react'
import {
  BrowserRouter, Link, Navigate, Route, Routes,
  useNavigate, useSearchParams,
} from 'react-router-dom'
const Dashboard = lazy(() => import('./pages/worker/Dashboard'))
const ProfessionalProfile = lazy(() => import('./pages/worker/ProfessionalProfile'))
const ActionNeeded = lazy(() => import('./pages/worker/ActionNeeded'))
const WorkcredPass = lazy(() => import('./pages/worker/WorkcredPass'))
const WorkPortfolio = lazy(() => import('./pages/worker/WorkPortfolio'))
const PublicVerify = lazy(() => import('./pages/public/PublicVerify'))
const WorkAttestation = lazy(() => import('./pages/public/WorkAttestation'))
const AgencyLogin = lazy(() => import('./pages/agency/AgencyLogin'))
const AgencyPortal = lazy(() => import('./pages/agency/AgencyPortal'))
const VerifierLogin = lazy(() => import('./pages/verifier/VerifierLogin'))
const VerifierPortal = lazy(() => import('./pages/verifier/VerifierPortal'))
const AdminLogin = lazy(() => import('./pages/admin/AdminLogin'))
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'))
const AdminOverview = lazy(() => import('./pages/admin/AdminOverview'))
const AdminProtectedRoute = lazy(() => import('./pages/admin/AdminProtectedRoute'))
const ProviderDirectory = lazy(() => import('./pages/admin/ProviderDirectory'))
const ProviderDetails = lazy(() => import('./pages/admin/ProviderDetails'))
const AuditLogs = lazy(() => import('./pages/admin/AuditLogs'))
const ReviewQueue = lazy(() => import('./pages/admin/ReviewQueue'))
const AdminBulkOnboarding = lazy(() => import('./pages/admin/AdminBulkOnboarding'))

// ============================================
// CONFIGURATION & LOCAL STORAGE
// ============================================

const LANGUAGE_KEY = 'workcred_language_preference'
const CONSENT_KEY = 'workcred_consent_record_v1'
const PROFILE_KEY = 'workcred_basic_profile_v1'
const TRADE_KEY = 'workcred_trade_skills_v1'
const EXPERIENCE_KEY = 'workcred_experience_v1'
const LOCATION_KEY = 'workcred_working_location_v1'
const REGISTRATION_TOKEN_KEY = 'workcred_registration_token'
const WORKER_ACCESS_TOKEN_KEY = 'workcred_access_token'

// Temporary in-memory document storage.
// File objects are never written to localStorage or sessionStorage.
const pendingWorkerDocuments = {
  identityFile: null,
  certificateFile: null,

  identityDocument: null,
  certificate: null,

  uploaded: {
    identityDocument: null,
    certificate: null,
  },
}



const translations = {
  en: {
    language: 'English',
    title: 'Your work deserves to be recognised.',
    subtitle: 'Create your professional profile and build a verified record of your skills and experience.',
    audio: 'Listen in English',
    transcript: 'WORKCRED helps electricians, plumbers, technicians, and other service professionals verify their identity and skills once, then share their WORKCRED Pass across agencies and residential societies.',
    cta: 'Get Started',
    login: 'Already registered? Log in',
  },
  te: {
    language: 'తెలుగు',
    title: 'మీ పనికి తగిన గుర్తింపు లభించాలి.',
    subtitle: 'మీ వృత్తిపరమైన ప్రొఫైల్‌ను రూపొందించి, మీ నైపుణ్యాలు మరియు అనుభవాన్ని ధృవీకరించుకోండి.',
    audio: 'తెలుగులో వినండి',
    transcript: 'WORKCRED ఎలక్ట్రీషియన్లు, ప్లంబర్లు మరియు ఇతర సాంకేతిక నిపుణులు తమ గుర్తింపు మరియు నైపుణ్యాలను ధృవీకరించుకుని WORKCRED Pass ను పంచుకోవడానికి సహాయపడుతుంది.',
    cta: 'ప్రారంభించండి',
    login: 'ఇప్పటికే నమోదు చేసుకున్నారా? లాగిన్ అవ్వండి',
  },
  hi: {
    language: 'हिन्दी',
    title: 'आपके काम को सही पहचान मिलनी चाहिए।',
    subtitle: 'अपना प्रोफेशनल प्रोफ़ाइल बनाएं और अपने कौशल व अनुभव का सत्यापित रिकॉर्ड तैयार करें।',
    audio: 'हिन्दी में सुनें',
    transcript: 'WORKCRED इलेक्ट्रीशियन, प्लंबर और तकनीशियनों को अपनी पहचान और कौशल सत्यापित करके WORKCRED Pass साझा करने में मदद करता है।',
    cta: 'शुरू करें',
    login: 'पहले से पंजीकृत हैं? लॉग इन करें',
  },
}

const TRADES = [
  {
    id: 'electrician',
    label: 'Electrician',
    summary: 'Wiring, MCB/DB panels, earthing, UPS',
    skills: [
      'House wiring', 'Fault tracing', 'MCB / DB panel maintenance',
      'Earthing', 'Inverter & UPS setup', 'Electrical PPE protocols',
    ],
  },
  {
    id: 'plumber',
    label: 'Plumber',
    summary: 'CPVC piping, sanitaryware, pump repair',
    skills: [
      'CPVC piping', 'Leak diagnostics', 'Sanitaryware installation',
      'Booster pump repair', 'Overhead tank maintenance',
    ],
  },
  {
    id: 'ac',
    label: 'AC & Appliance Technician',
    summary: 'Split/window AC, fridge, RO, geyser',
    skills: [
      'Split / window AC servicing', 'Gas charging', 'PCB diagnostics',
      'Refrigerator repair', 'Washing-machine repair',
      'RO & geyser maintenance',
    ],
  },
  {
    id: 'carpenter',
    label: 'Carpenter',
    summary: 'Modular kitchen, doors, locks, hardware',
    skills: [
      'Modular kitchen assembly', 'Wardrobe & cabinet fitting',
      'Door & window framing', 'Lock & hardware fitting',
      'Laminate finishing',
    ],
  },
  {
    id: 'painter',
    label: 'Painter',
    summary: 'Emulsion, putty, waterproofing, polish',
    skills: [
      'Interior & exterior emulsion', 'Putty & surface preparation',
      'Waterproofing coats', 'Wood varnishing & polish',
      'Safe scaffolding',
    ],
  },
  {
    id: 'cleaning',
    label: 'Cleaning & Housekeeping',
    summary: 'Deep cleaning, sanitisation, facility upkeep',
    skills: [
      'Deep residential cleaning', 'Washroom sanitisation',
      'Appliance-assisted housekeeping', 'Multi-trade facility upkeep',
      'Safe chemical handling',
    ],
  },
  {
    id: 'beauty',
    label: 'Beauty & Personal Care',
    summary: 'Skin care, hair styling, sanitised kit',
    skills: [
      'Facial & skin treatments', 'Waxing & threading hygiene',
      'Bridal makeup', 'Hair cutting & styling',
      'Sanitised kit practices',
    ],
  },
]

const TRADE_ICONS = {
  electrician: Zap,
  plumber: Droplets,
  ac: Wind,
  carpenter: Hammer,
  painter: PaintRoller,
  cleaning: Sparkles,
  beauty: Scissors,
}

function getLanguage() {
  try {
    const value = localStorage.getItem(LANGUAGE_KEY)
    return translations[value] ? value : 'en'
  } catch {
    return 'en'
  }
}

function readRecord(key) {
  try {
    const value = localStorage.getItem(key)
    return value ? JSON.parse(value) : null
  } catch {
    return null
  }
}

function Brand() {
  return (
    <Link to="/" className="inline-flex items-center gap-2.5" aria-label="WORKCRED home">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#123B3A] text-white">
        <ShieldCheck size={21} />
      </span>
      <span className="text-lg font-bold tracking-tight text-[#123B3A]">
        WORKCRED
      </span>
    </Link>
  )
}

function PageFooter() {
  return (
    <footer className="border-t border-[#E1E9E6] bg-white px-6 py-4">
      <p className="mx-auto max-w-5xl text-center text-xs text-[#687B77]">
        WORKCRED · Portable Service Provider Identity
      </p>
    </footer>
  )
}

// ============================================
// W01 — WELCOME & LANGUAGE
// ============================================

function WelcomePage() {
  const navigate = useNavigate()
  const [language, setLanguage] = useState(getLanguage)
  const [transcript, setTranscript] = useState(false)
  const [help, setHelp] = useState(false)
  const content = translations[language]

  function changeLanguage(value) {
    setLanguage(value)
    try {
      localStorage.setItem(LANGUAGE_KEY, value)
    } catch {
      // Session-only fallback.
    }
  }

  function login() {
    navigate('/worker/auth?mode=login')
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F7F6] text-[#172B2A]">
      <header className="border-b border-[#E1E9E6] bg-white px-6 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <Brand />
          <div className="flex items-center gap-4">
            <button onClick={login} className="text-sm font-semibold text-[#176B63]">
              Log in
            </button>
            <button
              onClick={() => setHelp(!help)}
              className="inline-flex items-center gap-2 rounded-full border border-[#E1E9E6] px-4 py-2 text-sm"
              aria-expanded={help}
            >
              <CircleHelp size={17} /> Help
            </button>
          </div>
        </div>
      </header>

      {help && (
        <div className="border-b border-[#E1E9E6] bg-white px-6 py-4">
          <p className="mx-auto max-w-5xl text-sm text-[#425653]">
            WORKCRED helps service professionals create a professional identity and skills record.
          </p>
        </div>
      )}

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center gap-12 px-6 py-12">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <section className="flex flex-col gap-5 lg:col-span-7">
            <span className="text-xs font-bold uppercase tracking-widest text-[#176B63]">
              Service Provider Onboarding
            </span>
            <h1 className="text-4xl font-bold leading-tight sm:text-5xl">
              {content.title}
            </h1>
            <p className="text-base leading-relaxed text-[#425653]">
              {content.subtitle}
            </p>
            <div>
              <button
                onClick={() => setTranscript(!transcript)}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#C9D6D2] bg-[#E5F3F0] px-4 py-2 text-sm font-semibold text-[#123B3A]"
              >
                <Volume2 size={18} /> {content.audio}
              </button>
              {transcript && (
                <p className="mt-3 rounded-lg border border-[#E1E9E6] bg-white p-4 text-sm text-[#425653]">
                  {content.transcript}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-5">
              <button
                onClick={() => navigate('/worker/auth')}
                className="inline-flex min-h-12 items-center gap-3 rounded-lg bg-[#176B63] px-6 py-3 text-sm font-bold text-white hover:bg-[#123B3A]"
              >
                {content.cta} <ArrowRight size={18} />
              </button>
              <button onClick={login} className="text-sm font-semibold text-[#176B63]">
                {content.login}
              </button>
            </div>
          </section>

          <section className="flex flex-col gap-4 rounded-xl border border-[#E1E9E6] bg-white p-6">
            <h2 className="text-xl font-semibold">Choose your language</h2>
            <div role="radiogroup" aria-label="Preferred language" className="flex flex-col gap-3">
              {[
                { id: 'en', title: 'English', subtitle: 'Continue in English' },
                { id: 'te', title: 'తెలుగు — Telugu', subtitle: 'తెలుగులో కొనసాగండి' },
                { id: 'hi', title: 'हिन्दी / Hyderabadi — Hindi', subtitle: 'हिन्दी में आगे बढ़ें' },
              ].map((item) => {
                const active = language === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => changeLanguage(item.id)}
                    className={`flex w-full items-center justify-between rounded-lg border p-4 text-left ${
                      active ? 'border-[#176B63] bg-[#E5F3F0]' : 'border-[#E1E9E6] bg-white'
                    }`}
                  >
                    <span>
                      <span className="block font-semibold">{item.title}</span>
                      <span className="text-sm text-[#687B77]">{item.subtitle}</span>
                    </span>
                    {active
                      ? <CheckCircle2 className="text-[#176B63]" />
                      : <Circle className="text-[#C9D6D2]" />}
                  </button>
                )
              })}
            </div>
          </section>
        </div>

        <div className="flex flex-wrap justify-between gap-4 border-t border-[#E1E9E6] pt-6 text-sm text-[#687B77]">
          <span>WORKCRED · Portable Service Provider Identity</span>
          <div className="flex gap-4">
            <a href="#privacy">Privacy</a>
            <a href="#terms">Terms</a>
            <a href="#support">Support</a>
          </div>
        </div>
      </main>
    </div>
  )
}

// ============================================
// W02 — MOBILE OTP (DEVELOPMENT SIMULATION)
// ============================================

function MobileOtpPage() {
  const [params] = useSearchParams()
  const mode = params.get('mode') === 'login' ? 'login' : 'register'
  const [phone, setPhone] = useState('')
  const [stage, setStage] = useState('phone')
  const [otp, setOtp] = useState(['', '', '', '', '', ''])
  const [seconds, setSeconds] = useState(0)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [verifiedAccountType, setVerifiedAccountType] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [isVerifying, setIsVerifying] = useState(false)
  const otpRefs = useRef([])

  useEffect(() => {
    if (stage !== 'otp' || seconds <= 0) return undefined

    const timer = window.setTimeout(() => {
      setSeconds((value) => Math.max(0, value - 1))
    }, 1000)

    return () => window.clearTimeout(timer)
  }, [stage, seconds])

  const getApiErrorMessage = (requestError, fallback) => {
    return (
      requestError.response?.data?.message ||
      requestError.message ||
      fallback
    )
  }

  async function requestOtpCode() {
    setIsSending(true)
    setError('')
    setSuccess(false)

    try {
      const mobileNumber = `+91${phone}`

      // A new OTP request invalidates the previous registration token.
      sessionStorage.removeItem(REGISTRATION_TOKEN_KEY)

      const response = await api.post('/auth/send-otp', {
        mobileNumber,
      })

      const expiresInSeconds =
        response.data?.data?.expiresInSeconds || 300

      setOtp(['', '', '', '', '', ''])
      setSeconds(expiresInSeconds)
      setStage('otp')

      window.setTimeout(() => otpRefs.current[0]?.focus(), 0)
    } catch (requestError) {
      setError(
        getApiErrorMessage(
          requestError,
          'Unable to send the verification code. Please try again.'
        )
      )
    } finally {
      setIsSending(false)
    }
  }

  function sendOtp(event) {
    event.preventDefault()

    if (!/^[6-9]\d{9}$/.test(phone)) {
      setError('Please enter a valid 10-digit Indian mobile number starting with 6–9.')
      return
    }

    requestOtpCode()
  }

  function changeOtp(index, value) {
    const digit = value.replace(/\D/g, '').slice(-1)

    setOtp((current) => {
      const updated = [...current]
      updated[index] = digit
      return updated
    })

    setError('')
    setSuccess(false)

    if (digit && index < 5) {
      otpRefs.current[index + 1]?.focus()
    }
  }

  function pasteOtp(event) {
    const value = event.clipboardData
      .getData('text')
      .replace(/\D/g, '')
      .slice(0, 6)

    if (!value) return

    event.preventDefault()

    const digits = value.split('')
    setOtp([...digits, ...Array(6 - digits.length).fill('')])
    setError('')
    setSuccess(false)
    otpRefs.current[Math.min(digits.length, 5)]?.focus()
  }

  
async function verifyOtp(event) {
  event.preventDefault()

  const code = otp.join('')

  if (code.length !== 6) {
    setError('Please enter all 6 digits of the verification code.')
    return
  }

  setIsVerifying(true)
  setError('')
  setSuccess(false)
  setVerifiedAccountType('')

  try {
    const mobileNumber = `+91${phone}`

    const response = await api.post('/auth/verify-otp', {
      mobileNumber,
      otp: code,
    })

    const data = response.data?.data
    const token = data?.token
    const accountExists = data?.accountExists
    const tokenType = data?.tokenType

    if (!token) {
      throw new Error('OTP verification succeeded, but no authentication token was returned.')
    }

    if (mode === 'login' && accountExists === false) {
      throw new Error('No WORKCRED account was found for this mobile number. Please register first.')
    }

    if (accountExists === true && tokenType === 'WORKER_ACCESS') {
      sessionStorage.removeItem(REGISTRATION_TOKEN_KEY)
      sessionStorage.setItem(WORKER_ACCESS_TOKEN_KEY, token)

      setVerifiedAccountType('existing')
      setSuccess(true)
      return
    }

    if (accountExists === false && tokenType === 'REGISTRATION') {
      sessionStorage.removeItem(WORKER_ACCESS_TOKEN_KEY)
      sessionStorage.setItem(REGISTRATION_TOKEN_KEY, token)

      setVerifiedAccountType('new')
      setSuccess(true)
      return
    }

    throw new Error('Unexpected account or token type returned by the server.')
  } catch (requestError) {
    setError(
      getApiErrorMessage(
        requestError,
        'Unable to verify the code. Please request a new code and try again.'
      )
    )
  } finally {
    setIsVerifying(false)
  }
}


  async function resendOtp() {
    if (seconds > 0 || isSending) return

    await requestOtpCode()
  }

  function changeNumber() {
  sessionStorage.removeItem(REGISTRATION_TOKEN_KEY)
  sessionStorage.removeItem(WORKER_ACCESS_TOKEN_KEY)

  setStage('phone')
  setOtp(['', '', '', '', '', ''])
  setError('')
  setSuccess(false)
  setVerifiedAccountType('')
  setSeconds(0)
}

  const maskedPhone = `+91 ••••• •${phone.slice(-4)}`

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F7F6] text-[#172B2A]">
      <header className="border-b border-[#E1E9E6] bg-white px-6 py-4">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <Brand />
          <span className="rounded-full border border-[#E1E9E6] bg-[#F4F7F6] px-3 py-1.5 text-xs">
            {translations[getLanguage()].language}
          </span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-6 py-10">
        <div className="flex flex-wrap justify-between gap-3">
          <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold text-[#176B63]">
            <ArrowLeft size={16} /> Change language
          </Link>
          <span className="rounded-full border border-[#F0DDAF] bg-[#FFF4D6] px-3 py-1.5 text-xs font-semibold text-[#79520E]">
            Development · OTP delivered to server terminal
          </span>
        </div>

        {stage === 'phone' ? (
          <section className="flex flex-col gap-6 rounded-xl border border-[#E1E9E6] bg-white p-6">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-[#176B63]">
                Mobile Verification
              </span>
              <h1 className="mt-2 text-2xl font-semibold">
                {mode === 'login' ? 'Sign in to WORKCRED' : 'Verify your mobile number'}
              </h1>
              <p className="mt-2 text-sm text-[#425653]">
                Enter your 10-digit Indian mobile number to receive a one-time verification code.
              </p>
            </div>

            <form onSubmit={sendOtp} className="flex flex-col gap-3">
              <label htmlFor="phone-input" className="text-sm font-semibold">
                Mobile number (Required)
              </label>

              <div className="flex min-h-12 items-center rounded-lg border border-[#C9D6D2]">
                <span className="ml-4 border-r border-[#E1E9E6] pr-3 text-sm font-semibold">
                  +91
                </span>
                <input
                  id="phone-input"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  maxLength={10}
                  placeholder="Enter 10-digit mobile number"
                  value={phone}
                  onChange={(event) => {
                    setPhone(event.target.value.replace(/\D/g, '').slice(0, 10))
                    setError('')
                  }}
                  className="h-12 w-full bg-transparent px-3 text-sm outline-none"
                />
              </div>

              <p className="text-xs text-[#687B77]">
                Development mode: the OTP is printed in the backend server terminal. SMS delivery is not connected yet.
              </p>

              {error && (
                <p role="alert" className="text-sm text-red-600">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isSending}
                className="mt-3 inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#176B63] px-5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSending ? 'Requesting OTP…' : 'Send 6-digit OTP'}
                {!isSending && <ArrowRight size={17} />}
              </button>
            </form>
          </section>
        ) : (
          <section className="flex flex-col gap-6 rounded-xl border border-[#E1E9E6] bg-white p-6">
            <div className="flex justify-between gap-3">
              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-[#176B63]">
                  Mobile Verification
                </span>
                <h1 className="mt-2 text-xl font-semibold">
                  Enter verification code
                </h1>
                <p className="mt-2 text-sm text-[#425653]">
                  Requested for <strong>{maskedPhone}</strong>
                </p>
              </div>

              <button
                type="button"
                onClick={changeNumber}
                className="text-xs font-semibold text-[#176B63]"
              >
                Change number
              </button>
            </div>

            <div className="rounded-lg border border-[#D7E9E5] bg-[#E5F3F0] p-4 text-xs text-[#123B3A]">
              <strong className="mb-1 block text-sm">Development OTP instructions</strong>
              <p>
                Check the terminal where your WORKCRED backend server is running.
                The generated OTP is printed there and expires after five minutes.
              </p>
              <p className="mt-1">
                Do not use a previously generated code. Request a fresh OTP for each test.
              </p>
            </div>

            <form onSubmit={verifyOtp} className="flex flex-col gap-4">
              <label className="text-sm font-semibold">
                6-digit OTP (Required)
              </label>

              <div className="grid grid-cols-6 gap-2">
                {otp.map((digit, index) => (
                  <input
                    key={index}
                    ref={(element) => { otpRefs.current[index] = element }}
                    type="text"
                    inputMode="numeric"
                    autoComplete={index === 0 ? 'one-time-code' : 'off'}
                    maxLength={1}
                    value={digit}
                    aria-label={`OTP digit ${index + 1}`}
                    onChange={(event) => changeOtp(index, event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Backspace' && !otp[index] && index > 0) {
                        otpRefs.current[index - 1]?.focus()
                      }
                      if (event.key === 'ArrowLeft' && index > 0) {
                        otpRefs.current[index - 1]?.focus()
                      }
                      if (event.key === 'ArrowRight' && index < 5) {
                        otpRefs.current[index + 1]?.focus()
                      }
                    }}
                    onPaste={pasteOtp}
                    className="h-12 min-w-0 rounded-lg border border-[#C9D6D2] text-center text-xl font-semibold outline-none focus:border-[#176B63] focus:ring-2 focus:ring-[#E5F3F0]"
                  />
                ))}
              </div>

              <div className="flex justify-between gap-3">
                <span className="text-xs text-[#687B77]">
                  {seconds > 0
                    ? `Resend available in ${Math.floor(seconds / 60)
                        .toString()
                        .padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
                    : 'You can request another code now'}
                </span>

                <button
                  type="button"
                  disabled={seconds > 0 || isSending || isVerifying}
                  onClick={resendOtp}
                  className="text-xs font-semibold text-[#176B63] disabled:opacity-50"
                >
                  {isSending ? 'Requesting…' : 'Resend OTP'}
                </button>
              </div>

              {error && (
                <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </div>
              )}

             
{success && (
  <div
    role="status"
    className="flex items-start gap-3 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800"
  >
    <CheckCircle2 size={20} />

    <div>
      {verifiedAccountType === 'existing' ? (
        <>
          <strong>Welcome back! Your mobile number is verified.</strong>
          <p className="mt-1 text-xs">
            Your existing WORKCRED account has been authenticated successfully.
          </p>
          <Link
            to="/worker/dashboard"
            className="mt-3 inline-flex items-center gap-2 font-bold underline"
          >
            Continue to Dashboard <ArrowRight size={15} />
          </Link>
        </>
      ) : (
        <>
          <strong>Mobile number verified successfully.</strong>
          <p className="mt-1 text-xs">
            Your registration session is ready. Continue with onboarding.
          </p>
          <Link
            to="/worker/consent"
            className="mt-3 inline-flex items-center gap-2 font-bold underline"
          >
            Continue to Consent <ArrowRight size={15} />
          </Link>
        </>
      )}
    </div>
  </div>
)}


              <button
                type="submit"
                disabled={success || isVerifying}
                className="mt-2 inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#176B63] px-5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isVerifying ? 'Verifying…' : 'Verify & continue'}
                {!isVerifying && <ArrowRight size={17} />}
              </button>
            </form>
          </section>
        )}

        <p className="text-center text-xs text-[#687B77]">
          Your mobile number is used for account access and verification-related communication.
        </p>
      </main>
    </div>
  )
}

// ============================================
// W03 — CONSENT & DATA PRIVACY
// ============================================

function ConsentPlaceholder() {
  const navigate = useNavigate()
  const [identityConsent, setIdentityConsent] = useState(false)
  const [passConsent, setPassConsent] = useState(false)
  const [alertsConsent, setAlertsConsent] = useState(false)
  const [error, setError] = useState('')
  const canContinue = identityConsent

  function handleContinue() {
    if (!identityConsent) {
      setError('Identity and document review consent is required to continue.')
      return
    }

    const record = {
      identityDocumentReview: identityConsent,
      selectiveDisclosurePass: passConsent,
      statusAlerts: alertsConsent,
      language: getLanguage(),
      recordedAt: new Date().toISOString(),
      recordType: 'LOCAL_DEVELOPMENT_DEMO',
    }

    try {
      localStorage.setItem(CONSENT_KEY, JSON.stringify(record))
    } catch {
      setError('Unable to save your consent preferences in this browser.')
      return
    }

    setError('')
    navigate('/worker/identity')
  }

  const consentClass = 'flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition'

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F7F6] text-[#172B2A]">
      <header className="border-b border-[#E1E9E6] bg-white px-6 py-4">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/worker/auth" aria-label="Back to mobile verification" className="rounded-lg p-2">
              <ArrowLeft size={20} />
            </Link>
            <Brand />
          </div>
          <span className="hidden text-xs text-[#687B77] sm:block">Step 1 of 7 · Consent</span>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-5xl flex-1 grid-cols-1 items-start gap-8 px-5 py-8 lg:grid-cols-12">
        <section className="flex flex-col gap-6 rounded-xl border border-[#E1E9E6] bg-white p-6 md:p-8 lg:col-span-7">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#176B63]">Your privacy matters</span>
            <h1 className="mt-2 text-2xl font-bold">Consent &amp; Data Privacy</h1>
            <p className="mt-2 text-sm text-[#425653]">
              Review how WORKCRED uses your information. Each consent below has a specific purpose.
            </p>
          </div>

          <label className={`${consentClass} ${identityConsent ? 'border-[#176B63] bg-[#E5F3F0]' : 'border-[#E1E9E6]'}`}>
            <input type="checkbox" checked={identityConsent} onChange={(e) => { setIdentityConsent(e.target.checked); setError('') }} className="mt-1 accent-[#176B63]" />
            <span>
              <strong className="block text-sm">Identity &amp; document review consent *</strong>
              <span className="mt-2 block text-sm text-[#425653]">
                I consent to WORKCRED reviewing my uploaded government identity document, live selfie and trade certificates solely for onboarding verification purposes.
              </span>
              <span className="mt-2 block text-xs text-[#687B77]">Mandatory consent</span>
            </span>
          </label>

          <label className={`${consentClass} ${passConsent ? 'border-[#176B63] bg-[#E5F3F0]' : 'border-[#E1E9E6]'}`}>
            <input type="checkbox" checked={passConsent} onChange={(e) => { setPassConsent(e.target.checked); setError('') }} className="mt-1 accent-[#176B63]" />
            <span>
              <strong className="block text-sm">Optional: Selective-disclosure WORKCRED Pass consent</strong>
              <span className="mt-2 block text-sm text-[#425653]">
                If approved, I authorise WORKCRED to display my name, trade, service locality, verification tier and Pass validity on my shareable verification page.
              </span>
              <span className="mt-2 block text-xs text-[#687B77]">Optional consent — you can change this preference later.</span>
            </span>
          </label>

          <label className={`${consentClass} ${alertsConsent ? 'border-[#176B63] bg-[#E5F3F0]' : 'border-[#E1E9E6] bg-[#F4F7F6]/50'}`}>
            <input type="checkbox" checked={alertsConsent} onChange={(e) => setAlertsConsent(e.target.checked)} className="mt-1 accent-[#176B63]" />
            <span>
              <strong className="block text-sm">Optional: SMS &amp; WhatsApp status alerts</strong>
              <span className="mt-2 block text-sm text-[#425653]">
                Receive application updates and correction reminders in your preferred language.
              </span>
              <span className="mt-2 block text-xs text-[#687B77]">Optional consent</span>
            </span>
          </label>

          {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

          <div className="flex flex-col-reverse justify-between gap-3 border-t border-[#E1E9E6] pt-5 sm:flex-row">
            <Link to="/worker/auth" className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[#E1E9E6] px-5 text-sm font-semibold">
              Back
            </Link>
            <button
              type="button"
              disabled={!canContinue}
              onClick={handleContinue}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#176B63] px-6 text-sm font-bold text-white disabled:bg-[#E1E9E6] disabled:text-[#687B77]"
            >
              Agree &amp; Continue <ArrowRight size={17} />
            </button>
          </div>
          <p className="text-xs text-[#687B77]">
            Identity and document review consent is required to continue. Public Pass disclosure and status alerts are optional and do not affect your ability to apply.
          </p>
        </section>

        <aside className="flex flex-col gap-5 rounded-xl border border-[#E1E9E6] bg-white p-6 lg:col-span-5">
          <div className="flex items-center gap-3">
            <Lock size={20} className="text-[#176B63]" />
            <h2 className="text-lg font-semibold text-[#123B3A]">What is never shown publicly</h2>
          </div>
          <p className="text-sm text-[#687B77]">Your WORKCRED Pass is designed to share only selected professional information.</p>
          <ul className="flex flex-col gap-4">
            {[
              'Your mobile phone number',
              'Your Aadhaar, Driving Licence or ID numbers',
              'Your permanent home address',
              'Uploaded document photographs',
              'Your private selfie files',
            ].map((item) => (
              <li key={item} className="flex items-start gap-3 text-sm text-[#425653]">
                <Shield size={17} className="mt-0.5 text-[#18794E]" />
                {item}
              </li>
            ))}
          </ul>
          <div className="rounded-lg border border-[#D7E9E5] bg-[#E5F3F0] p-4">
            <strong className="flex items-center gap-2 text-sm text-[#123B3A]">
              <ShieldCheck size={18} /> Privacy by design
            </strong>
            <p className="mt-2 text-xs text-[#425653]">
              Private identity information and uploaded documents are not intended for public display.
            </p>
          </div>
        </aside>
      </main>
      <PageFooter />
    </div>
  )
}

// ============================================
// W04 — IDENTITY & SELFIE PREVIEW
// ============================================

function IdentityPlaceholder() {
  const consent = readRecord(CONSENT_KEY)
  const navigate = useNavigate()

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F4F7F6] px-5 py-10">
      <section className="w-full max-w-xl rounded-xl border border-[#E1E9E6] bg-white p-8">
        <Brand />
        <div className="my-8 flex h-16 w-16 items-center justify-center rounded-full bg-[#E5F3F0] text-[#176B63]">
          <ShieldCheck size={32} />
        </div>
        <span className="text-xs font-bold uppercase tracking-widest text-[#176B63]">W04 · Identity &amp; Selfie</span>
        <h1 className="mt-3 text-2xl font-bold">Identity information</h1>
        <p className="mt-3 text-sm text-[#425653]">
          The next step is to provide your identity information and selfie for the applicable onboarding review.
        </p>

        {consent ? (
          <div className="mt-6 rounded-lg border border-[#D7E9E5] bg-[#E5F3F0] p-4">
            <strong className="flex items-center gap-2 text-sm text-[#123B3A]">
              <CheckCircle2 size={18} /> Development consent record found
            </strong>
            <div className="mt-3 space-y-2 text-xs text-[#425653]">
              <p>Identity review: {consent.identityDocumentReview ? 'Accepted' : 'Not accepted'}</p>
              <p>Public Pass disclosure: {consent.selectiveDisclosurePass ? 'Accepted' : 'Not accepted'}</p>
              <p>Status alerts: {consent.statusAlerts ? 'Opted in' : 'Not opted in'}</p>
              <p>Recorded: {consent.recordedAt ? new Date(consent.recordedAt).toLocaleString() : 'Timestamp unavailable'}</p>
            </div>
          </div>
        ) : (
          <div className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            No development consent record was found.
          </div>
        )}

        <div className="mt-6 rounded-lg border border-[#E1E9E6] bg-[#F4F7F6] p-4">
          <strong className="text-sm">Development preview</strong>
          <p className="mt-2 text-xs text-[#425653]">
            No identity document or selfie has been collected or verified on this preview screen.
          </p>
        </div>

        <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center">
          <Link to="/worker/consent" className="inline-flex items-center gap-2 text-sm font-semibold text-[#176B63]">
            <ArrowLeft size={16} /> Review consent preferences
          </Link>
          <button
            onClick={() => navigate('/worker/profile')}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#176B63] px-5 text-sm font-bold text-white"
          >
            Continue to Basic Profile <ArrowRight size={17} />
          </button>
        </div>
      </section>
    </main>
  )
}

// ============================================
// W05 — BASIC PROFILE
// ============================================

function BasicProfilePage() {
  const navigate = useNavigate()
  const saved = readRecord(PROFILE_KEY)
  const [fullName, setFullName] = useState(saved?.fullName || '')
  const [birthYear, setBirthYear] = useState(saved?.birthYear || '')
  const [preferredLanguage, setPreferredLanguage] = useState(saved?.preferredLanguage || getLanguage())
  const [affiliation, setAffiliation] = useState(saved?.affiliation || 'Independent')
  const [error, setError] = useState('')

  const inputClass = 'h-11 w-full rounded-lg border border-[#C9D6D2] bg-white px-3 text-sm text-[#172B2A] outline-none focus:border-[#176B63] focus:ring-2 focus:ring-[#E5F3F0]'
  const labelClass = 'text-sm font-semibold text-[#172B2A]'

  function handleSave() {
    const name = fullName.trim()
    if (!name) {
      setError('Please enter your full name.')
      return
    }
    if (!/^[\p{L}\p{M}][\p{L}\p{M}\s.'-]*$/u.test(name)) {
      setError('Please enter a valid name using letters.')
      return
    }

    const year = new Date().getFullYear()
    if (birthYear && (!/^\d{4}$/.test(birthYear) || Number(birthYear) < 1900 || Number(birthYear) > year)) {
      setError('Please enter a valid four-digit year of birth.')
      return
    }

    const record = {
      fullName: name,
      birthYear,
      preferredLanguage,
      affiliation,
      updatedAt: new Date().toISOString(),
      recordType: 'LOCAL_DEVELOPMENT_DRAFT',
    }

    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(record))
      localStorage.setItem(LANGUAGE_KEY, preferredLanguage)
    } catch {
      setError('Unable to save your profile in this browser. Please try again.')
      return
    }

    setError('')
    navigate('/worker/trade-skills')
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F7F6] text-[#172B2A]">
      <header className="sticky top-0 z-10 border-b border-[#E1E9E6] bg-white px-5 py-4">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/worker/identity" aria-label="Back to identity" className="rounded-lg p-2">
              <ArrowLeft size={20} />
            </Link>
            <Brand />
          </div>
          <span className="hidden text-xs text-[#687B77] sm:block">Step 3 of 7 · Basic Profile</span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-5 py-8">
        <section className="mx-auto flex w-full max-w-2xl flex-col gap-6 rounded-xl border border-[#E1E9E6] bg-white p-6 md:p-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#176B63]">W05 · Basic Profile</span>
            <h1 className="mt-3 text-2xl font-semibold">Your basic details</h1>
            <p className="mt-2 text-sm text-[#425653]">
              Enter your name exactly as it appears on your identity document.
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="full-name" className={labelClass}>Full name <span className="text-red-600">*</span></label>
            <input
              id="full-name"
              type="text"
              autoComplete="name"
              placeholder="Enter your full name"
              value={fullName}
              maxLength={100}
              onChange={(e) => { setFullName(e.target.value); setError('') }}
              className={inputClass}
            />
            <p className="text-xs text-[#687B77]">Use the name shown on your government-issued identity document.</p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <label htmlFor="birth-year" className={labelClass}>
  Year of birth *
</label>
              <input
                id="birth-year"
                type="text"
                inputMode="numeric"
                autoComplete="bday-year"
                placeholder="e.g. 1992"
                maxLength={4}
                value={birthYear}
                onChange={(e) => { setBirthYear(e.target.value.replace(/\D/g, '').slice(0, 4)); setError('') }}
                className={inputClass}
              />
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="preferred-language" className={labelClass}>Preferred language</label>
              <select id="preferred-language" value={preferredLanguage} onChange={(e) => setPreferredLanguage(e.target.value)} className={inputClass}>
                <option value="en">English</option>
                <option value="te">తెలుగు (Telugu)</option>
                <option value="hi">हिन्दी (Hindi)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="affiliation" className={labelClass}>Work affiliation</label>
            <select id="affiliation" value={affiliation} onChange={(e) => setAffiliation(e.target.value)} className={inputClass}>
              <option value="Independent">Independent service professional</option>
              <option value="Agency-linked">Agency-linked technician</option>
            </select>
            <p className="text-xs text-[#687B77]">Select whether you work independently or are associated with a service agency.</p>
          </div>

          <div className="rounded-lg border border-[#D7E9E5] bg-[#E5F3F0] p-4">
            <div className="flex items-start gap-3">
              <ShieldCheck size={19} className="mt-0.5 text-[#176B63]" />
              <div>
                <p className="text-sm font-semibold text-[#123B3A]">Your information stays private</p>
                <p className="mt-1 text-xs text-[#425653]">
                  Your basic profile details are saved as a local development draft. They are not yet submitted to a WORKCRED server.
                </p>
              </div>
            </div>
          </div>

          {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

          <div className="flex flex-col-reverse justify-between gap-3 border-t border-[#E1E9E6] pt-5 sm:flex-row">
            <Link to="/worker/identity" className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[#E1E9E6] px-5 text-sm font-semibold">
              Back
            </Link>
            <button onClick={handleSave} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#176B63] px-6 text-sm font-bold text-white">
              Save &amp; Continue <ArrowRight size={17} />
            </button>
          </div>
        </section>
      </main>
      <PageFooter />
    </div>
  )
}

// ============================================
// W06 — TRADE & SKILLS
// ============================================

function TradeSkillsPage() {
  const navigate = useNavigate()
  const saved = readRecord(TRADE_KEY)
  const [taxonomyTrades, setTaxonomyTrades] = useState(TRADES)
  const [activeTrade, setActiveTrade] = useState(saved?.primaryTrade || '')
  const [skillsByTrade, setSkillsByTrade] = useState(saved?.skillsByTrade || {})
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api
      .get('/taxonomy')
      .then((res) => {
        if (!active) return
        const serverTrades = res.data?.data?.trades
        if (Array.isArray(serverTrades) && serverTrades.length > 0) {
          setTaxonomyTrades(
            serverTrades.map((t) => ({
              id: t.tradeId || t.id,
              label: t.label,
              summary: t.summary || '',
              skills: (t.skills || []).map((s) => s.name),
              skillObjects: t.skills || [],
            }))
          )
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const selectedTrade = taxonomyTrades.find((trade) => trade.id === activeTrade)
  const selectedSkills = skillsByTrade[activeTrade] || []

  function selectTrade(id) {
    setActiveTrade(id)
    setError('')
  }

  function toggleSkill(skill) {
    setSkillsByTrade((current) => {
      const existing = current[activeTrade] || []
      const updated = existing.includes(skill)
        ? existing.filter((item) => item !== skill)
        : [...existing, skill]
      return { ...current, [activeTrade]: updated }
    })
    setError('')
  }

  function handleSave() {
    if (!activeTrade) {
      setError('Please select your primary trade.')
      return
    }

    const trade = taxonomyTrades.find((item) => item.id === activeTrade)
    const validSkills = (skillsByTrade[activeTrade] || []).filter(
      (skill) => trade?.skills?.includes(skill)
    )

    if (validSkills.length === 0) {
      setError('Please select at least one skill for your primary trade.')
      return
    }

    const skillLookup = new Map(
      (trade?.skillObjects || []).map((s) => [s.name, s.skillId])
    )

    const record = {
      primaryTrade: activeTrade,
      primaryTradeLabel: trade.label,
      selectedSkills: validSkills.map((skill) => ({
        skillId: skillLookup.get(skill) || null,
        name: skill,
        evidenceStatus: 'WORKER_DECLARED',
      })),
      skillsByTrade,
      updatedAt: new Date().toISOString(),
      recordType: 'LOCAL_DEVELOPMENT_DRAFT',
    }

    try {
      localStorage.setItem(TRADE_KEY, JSON.stringify(record))
    } catch {
      setError('Unable to save your trade and skills. Please try again.')
      return
    }

    setError('')
    navigate('/worker/experience')
  }

  const cardClass = 'rounded-lg border p-4 text-left transition duration-150'

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F7F6] text-[#172B2A]">
      <header className="border-b border-[#E1E9E6] bg-white px-5 py-4">
        <div className="mx-auto flex max-w-5xl flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Link to="/worker/profile" aria-label="Back to basic profile" className="rounded-lg p-2">
                <ArrowLeft size={20} />
              </Link>
              <Brand />
            </div>
            <span className="rounded-full border border-[#E1E9E6] bg-[#F4F7F6] px-3 py-1.5 text-xs">
              EN / తె / हि
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#176B63]">Step 4 of 7 — Trade &amp; Skills</span>
              <span className="text-xs text-[#687B77]">57%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E1E9E6]" role="progressbar" aria-label="Onboarding progress" aria-valuenow={57} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-[#176B63]" style={{ width: '57%' }} />
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-5 py-8 pb-32 md:px-6">
        <section className="flex flex-col gap-2">
          <span className="text-xs font-bold uppercase tracking-widest text-[#176B63]">W06 · Professional Skills</span>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Select your primary trade</h1>
          <p className="max-w-2xl text-sm text-[#425653]">
            Choose the main type of work you do, then select the practical skills you have experience in.
          </p>
        </section>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-8" aria-label="Trade categories">
            {TRADES.map((trade) => {
              const active = activeTrade === trade.id
              const Icon = TRADE_ICONS[trade.id]
              const count = (skillsByTrade[trade.id] || []).length

              return (
                <button
                  key={trade.id}
                  type="button"
                  onClick={() => selectTrade(trade.id)}
                  aria-pressed={active}
                  className={`${cardClass} flex min-h-24 items-center justify-between gap-3 ${
                    active ? 'border-[#176B63] bg-[#E5F3F0]' : 'border-[#E1E9E6] bg-white hover:border-[#176B63]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${
                      active ? 'bg-[#176B63] text-white' : 'bg-[#F4F7F6] text-[#425653]'
                    }`}>
                      <Icon size={21} />
                    </span>
                    <span className="flex min-w-0 flex-col gap-1">
                      <span className="text-sm font-semibold">{trade.label}</span>
                      <span className="text-xs text-[#687B77]">{trade.summary}</span>
                      {count > 0 && (
                        <span className="text-xs font-medium text-[#176B63]">
                          {count} skill{count !== 1 ? 's' : ''} selected
                        </span>
                      )}
                    </span>
                  </span>
                  {active && <CheckCircle2 size={21} className="shrink-0 text-[#176B63]" />}
                </button>
              )
            })}
          </section>

          <section className="flex flex-col gap-4 rounded-xl border border-[#E1E9E6] bg-white p-5 lg:col-span-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold">
                {selectedTrade ? `${selectedTrade.label} skills` : 'Select a trade first'}
              </h2>
              {selectedTrade && (
                <span className="rounded-full bg-[#E5F3F0] px-2.5 py-1 text-xs font-semibold text-[#123B3A]">
                  {selectedSkills.length} selected
                </span>
              )}
            </div>

            {!selectedTrade ? (
              <div className="rounded-lg border border-dashed border-[#C9D6D2] bg-[#F4F7F6] p-5 text-center">
                <ShieldCheck size={28} className="mx-auto text-[#687B77]" />
                <p className="mt-3 text-sm font-semibold text-[#425653]">Choose your primary trade</p>
                <p className="mt-1 text-xs text-[#687B77]">Relevant skills will appear here after you select a trade.</p>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {selectedTrade.skills.map((skill) => {
                  const active = selectedSkills.includes(skill)
                  return (
                    <button
                      key={skill}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleSkill(skill)}
                      className={`rounded-full border px-3 py-2 text-left text-xs font-medium ${
                        active
                          ? 'border-[#176B63] bg-[#E5F3F0] text-[#123B3A]'
                          : 'border-[#E1E9E6] bg-white text-[#425653] hover:border-[#176B63]'
                      }`}
                    >
                      {active ? '✓ ' : '+ '}{skill}
                    </button>
                  )
                })}
              </div>
            )}

            <div className="rounded-lg border border-[#E1E9E6] bg-[#F4F7F6] p-3">
              <div className="flex items-start gap-2">
                <ShieldCheck size={17} className="mt-0.5 shrink-0 text-[#176B63]" />
                <p className="text-xs text-[#425653]">
                  Skills remain worker-declared until supported by appropriate training certificates or work-log evidence and reviewed through the verification process.
                </p>
              </div>
            </div>
          </section>
        </div>

        {activeTrade && selectedSkills.length > 0 && (
          <section className="rounded-lg border border-[#D7E9E5] bg-[#E5F3F0] p-4">
            <p className="text-sm font-semibold text-[#123B3A]">Your current selection</p>
            <p className="mt-1 text-xs text-[#425653]">
              {selectedTrade.label} · {selectedSkills.length} selected skill{selectedSkills.length !== 1 ? 's' : ''}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {selectedSkills.map((skill) => (
                <span key={skill} className="rounded-full border border-[#C9D6D2] bg-white px-3 py-1.5 text-xs text-[#425653]">
                  {skill}
                </span>
              ))}
            </div>
          </section>
        )}

        {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      </main>

      <footer className="fixed inset-x-0 bottom-0 z-20 border-t border-[#E1E9E6] bg-white px-5 py-3.5">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <Link to="/worker/profile" className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[#176B63] px-5 text-sm font-semibold text-[#176B63]">
            Back
          </Link>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#176B63] px-6 text-sm font-bold text-white"
          >
            Save &amp; Continue <ArrowRight size={17} />
          </button>
        </div>
      </footer>
    </div>
  )
}

// ============================================
// W07 — TEMPORARY EXPERIENCE PLACEHOLDER
// ============================================
function ExperiencePlaceholder() {
  const navigate = useNavigate()

  const [experience, setExperience] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(EXPERIENCE_KEY)) || {
        years: '1',
        certificateTitle: '',
        workSummary: '',
        certificateFileName: '',
      }
    } catch {
      return {
        years: '1',
        certificateTitle: '',
        workSummary: '',
        certificateFileName: '',
      }
    }
  })

  const [selectedFile, setSelectedFile] = useState(null)
  const [fileError, setFileError] = useState('')
  const [saved, setSaved] = useState(false)

  function updateField(field, value) {
    setExperience((previous) => ({
      ...previous,
      [field]: value,
    }))
    setSaved(false)
  }

  function handleFileChange(event) {
    const file = event.target.files?.[0]

    setFileError('')
    setSelectedFile(null)

    if (!file) return

    const allowedTypes = [
      'application/pdf',
      'image/jpeg',
      'image/png',
    ]

    if (!allowedTypes.includes(file.type)) {
      setFileError('Please select a PDF, JPG or PNG file.')
      event.target.value = ''
      return
    }

    if (file.size > 10 * 1024 * 1024) {
      setFileError('The file must be smaller than 10 MB.')
      event.target.value = ''
      return
    }

    setSelectedFile(file)
    updateField('certificateFileName', file.name)
  }

  function removeFile() {
    setSelectedFile(null)
    updateField('certificateFileName', '')
  }

  function handleSave() {
    const years = Number(experience.years)

    if (
      experience.years === '' ||
      !Number.isInteger(years) ||
      years < 0 ||
      years > 70
    ) {
      setFileError('Enter a valid number of completed experience years (0–70).')
      return
    }

    const record = {
      ...experience,
      years: String(years),
      certificateFileName: selectedFile?.name || experience.certificateFileName,
      evidenceStatus: 'WORKER_DECLARED',
      certificateVerificationStatus: selectedFile
        ? 'NOT_UPLOADED'
        : 'NOT_PROVIDED',
      updatedAt: new Date().toISOString(),
    }

    try {
      localStorage.setItem(EXPERIENCE_KEY, JSON.stringify(record))
      setExperience(record)
      setSaved(true)
      navigate('/worker/location')
    } catch {
      setFileError('Unable to save your progress. Please try again.')
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F7F6] text-[#172B2A]">
      <header className="sticky top-0 z-10 border-b border-[#E1E9E6] bg-white px-5 py-4">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigate('/worker/trade-skills')}
            className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium text-[#123B3A] hover:bg-[#E5F3F0]"
          >
            <ArrowLeft size={18} />
            Back
          </button>

          <span className="text-sm font-semibold text-[#123B3A]">
            Experience & Certificates
          </span>

          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-[#687B77] sm:inline">
              Step 5 of 7
            </span>
            <div className="h-2 w-20 overflow-hidden rounded-full bg-[#E5F3F0] sm:w-28">
              <div className="h-full w-[71%] rounded-full bg-[#176B63]" />
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-4xl grid-cols-1 items-start gap-6 px-5 py-8 lg:grid-cols-12">
        <section className="flex flex-col gap-6 rounded-2xl border border-[#E1E9E6] bg-white p-6 shadow-sm sm:p-8 lg:col-span-7">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#21877B]">
              Your professional background
            </p>

            <h1 className="text-2xl font-bold tracking-tight text-[#123B3A]">
              Work experience & evidence
            </h1>

            <p className="mt-2 text-sm leading-6 text-[#687B77]">
              Add your experience and any training certificates.
              Certificates can support your declared skills with additional
              evidence.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="experience-years"
                className="mb-2 block text-sm font-semibold"
              >
                Years of trade experience
              </label>

              <input
                id="experience-years"
                type="number"
                min="0"
                max="70"
                step="1"
                value={experience.years}
                onChange={(event) =>
                  updateField('years', event.target.value)
                }
                className="h-12 w-full rounded-lg border border-[#C9D6D2] bg-white px-3 text-sm outline-none transition focus:border-[#176B63] focus:ring-2 focus:ring-[#E5F3F0]"
                placeholder="Enter completed years"
              />
            </div>

            <div>
              <label
                htmlFor="certificate-title"
                className="mb-2 block text-sm font-semibold"
              >
                Training / Licence Title
              </label>

              <input
                id="certificate-title"
                type="text"
                maxLength={120}
                value={experience.certificateTitle}
                onChange={(event) =>
                  updateField('certificateTitle', event.target.value)
                }
                placeholder="e.g. ITI Electrician Certificate"
                className="h-12 w-full rounded-lg border border-[#C9D6D2] px-3 text-sm outline-none transition focus:border-[#176B63] focus:ring-2 focus:ring-[#E5F3F0]"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold">
              Certificate / Licence Document
            </label>

            <label
              htmlFor="certificate-upload"
              className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#C9D6D2] bg-[#F8FAF9] px-4 py-7 text-center transition hover:border-[#176B63] hover:bg-[#E5F3F0]"
            >
              <div className="mb-3 rounded-full bg-[#E5F3F0] p-3 text-[#176B63]">
                <Upload size={23} />
              </div>

              <span className="text-sm font-semibold text-[#123B3A]">
                Select your certificate
              </span>

              <span className="mt-1 text-xs text-[#687B77]">
                PDF, JPG or PNG · Maximum 10 MB
              </span>

              <input
                id="certificate-upload"
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>

            {experience.certificateFileName && (
              <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-[#E1E9E6] bg-[#F8FAF9] p-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="rounded-lg bg-[#E5F3F0] p-2 text-[#176B63]">
                    <FileText size={20} />
                  </div>

                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">
                      {experience.certificateFileName}
                    </p>
                    <p className="text-xs text-[#B7791F]">
                      Selected locally · Not uploaded
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={removeFile}
                  className="shrink-0 rounded-lg px-3 py-2 text-xs font-semibold text-[#B42318] hover:bg-[#FDECEC]"
                >
                  Remove
                </button>
              </div>
            )}

            {fileError && (
              <p role="alert" className="mt-2 text-sm text-[#B42318]">
                {fileError}
              </p>
            )}

            <p className="mt-2 text-xs leading-5 text-[#687B77]">
              Your document is only selected in this browser at this stage.
              It will not reach a reviewer until secure server-side upload
              is implemented.
            </p>
          </div>

          <div>
            <label
              htmlFor="work-summary"
              className="mb-2 block text-sm font-semibold"
            >
              Recent work summary
              <span className="ml-2 font-normal text-[#687B77]">
                (Optional · Worker-declared)
              </span>
            </label>

            <textarea
              id="work-summary"
              rows={4}
              maxLength={1000}
              value={experience.workSummary}
              onChange={(event) =>
                updateField('workSummary', event.target.value)
              }
              placeholder="Describe some of the work you have completed, the equipment you have handled, or the experience you have gained."
              className="w-full resize-y rounded-lg border border-[#C9D6D2] p-3 text-sm leading-6 outline-none transition focus:border-[#176B63] focus:ring-2 focus:ring-[#E5F3F0]"
            />

            <p className="mt-1 text-right text-xs text-[#687B77]">
              {experience.workSummary.length}/1000
            </p>
          </div>

          <div className="border-t border-[#E1E9E6] pt-5">
            {saved && (
              <p
                role="status"
                className="mb-4 rounded-lg border border-[#B8DDC7] bg-[#E6F4EC] p-3 text-sm font-medium text-[#18794E]"
              >
                Your experience details have been saved on this device.
              </p>
            )}

            <button
              type="button"
              onClick={handleSave}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#176B63] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#123B3A] focus:outline-none focus:ring-2 focus:ring-[#21877B] focus:ring-offset-2"
            >
              <Save size={18} />
              Save Experience Details
            </button>

            <p className="mt-3 text-center text-xs text-[#687B77]">
              You can continue to the next onboarding step after saving.
            </p>
          </div>
        </section>

        <aside className="flex flex-col gap-4 rounded-2xl border border-[#E1E9E6] bg-white p-6 lg:col-span-5">
          <div>
            <h2 className="text-lg font-bold text-[#123B3A]">
              Evidence levels explained
            </h2>

            <p className="mt-1 text-sm text-[#687B77]">
              Understand how your professional information is represented.
            </p>
          </div>

          <div className="rounded-xl border border-[#E1E9E6] p-4">
            <span className="inline-flex rounded-full bg-[#E5F3F0] px-3 py-1 text-xs font-semibold text-[#123B3A]">
              Certificate-supported
            </span>

            <p className="mt-3 text-sm leading-6 text-[#687B77]">
              A skill or qualification accompanied by an uploaded training
              certificate or trade licence. The document still requires
              reviewer inspection before it can be treated as verified.
            </p>
          </div>

          <div className="rounded-xl border border-[#E1E9E6] p-4">
            <span className="inline-flex rounded-full bg-[#F4F7F6] px-3 py-1 text-xs font-semibold text-[#425653]">
              Worker-declared
            </span>

            <p className="mt-3 text-sm leading-6 text-[#687B77]">
              Experience, skills or work summaries provided directly by
              the worker without independently reviewed supporting evidence.
            </p>
          </div>

          <div className="rounded-xl border border-[#F0D9A6] bg-[#FFF4D6] p-4">
            <div className="flex items-start gap-2">
              <ShieldCheck size={19} className="mt-0.5 shrink-0 text-[#B7791F]" />
              <div>
                <p className="text-sm font-semibold text-[#6D4A12]">
                  Honest evidence matters
                </p>
                <p className="mt-1 text-xs leading-5 text-[#765B2D]">
                  WORKCRED distinguishes information declared by workers
                  from evidence that has actually been reviewed. Submitting
                  a document does not automatically verify it.
                </p>
              </div>
            </div>
          </div>
        </aside>
      </main>
    </div>
  )
}




// ============================================
// W08 — WORKING LOCATION
// ============================================

function WorkingLocationPage() {
  const navigate = useNavigate()

  // --------------------------------------------
  // 1. INITIALISE LOCATION STATE
  // --------------------------------------------

  const [location, setLocation] = useState(() => {
    try {
      const storedLocation = JSON.parse(
        localStorage.getItem(LOCATION_KEY) || '{}'
      )

      return {
        workingLocality: storedLocation?.workingLocality || '',
        permanentAddress: storedLocation?.permanentAddress || '',
      }
    } catch {
      return {
        workingLocality: '',
        permanentAddress: '',
      }
    }
  })

  // --------------------------------------------
  // 2. COMPONENT STATES
  // --------------------------------------------

  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)

  // --------------------------------------------
  // 3. INPUT STYLING
  // --------------------------------------------

  const inputClass =
    'h-12 w-full rounded-lg border border-[#C9D6D2] bg-white px-3 text-sm text-[#172B2A] outline-none transition focus:border-[#176B63] focus:ring-2 focus:ring-[#E5F3F0]'

  const textareaClass =
    'w-full resize-y rounded-lg border border-[#C9D6D2] bg-white p-3 text-sm text-[#172B2A] outline-none transition focus:border-[#176B63] focus:ring-2 focus:ring-[#E5F3F0]'

  // --------------------------------------------
  // 4. UPDATE FORM FIELDS
  // --------------------------------------------

  function updateField(field, value) {
    setLocation((previous) => ({
      ...previous,
      [field]: value,
    }))

    setError('')
    setSaved(false)
  }

  // --------------------------------------------
  // 5. VALIDATE AND SAVE LOCATION
  // --------------------------------------------

  function handleSave() {
    // Prevent duplicate submissions.
    if (saving) return

    setError('')
    setSaved(false)

    // Normalise input values.
    const workingLocality = String(
      location.workingLocality || ''
    ).trim()

    const permanentAddress = String(
      location.permanentAddress || ''
    ).trim()

    // Validate mandatory working locality.
    if (!workingLocality) {
      setError('Please enter your current working locality.')
      return
    }

    if (workingLocality.length < 3) {
      setError(
        'Please enter a valid locality or service area (at least 3 characters).'
      )
      return
    }

    // Validate optional permanent address.
    if (
      permanentAddress &&
      permanentAddress.length < 5
    ) {
      setError(
        'Please enter a valid permanent address or leave it empty.'
      )
      return
    }

    // ------------------------------------------
    // CREATE LOCATION RECORD
    // ------------------------------------------

    const record = {
      workingLocality,
      permanentAddress,
      updatedAt: new Date().toISOString(),
      recordType: 'LOCAL_DEVELOPMENT_DRAFT',
    }

    // ------------------------------------------
    // SAVE TO LOCAL STORAGE
    // ------------------------------------------

    setSaving(true)

    try {
      localStorage.setItem(
        LOCATION_KEY,
        JSON.stringify(record)
      )

      // Update React state.
      setLocation({
        workingLocality,
        permanentAddress,
      })

      setSaved(true)

      // Continue to W09 — Document Upload.
      navigate('/worker/documents')
    } catch {
      setError(
        'Unable to save your location details in this browser. Please check your browser storage and try again.'
      )
    } finally {
      setSaving(false)
    }
  }

  // ============================================
  // 6. RENDER UI
  // ============================================

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F7F6] text-[#172B2A]">

      {/* -------------------------------------- */}
      {/* HEADER */}
      {/* -------------------------------------- */}

      <header className="sticky top-0 z-10 border-b border-[#E1E9E6] bg-white px-5 py-4">

        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4">

          <div className="flex items-center gap-3">

            <Link
              to="/worker/experience"
              aria-label="Back to experience and certificates"
              className="rounded-lg p-2 transition hover:bg-[#F4F7F6]"
            >
              <ArrowLeft size={20} />
            </Link>

            <Brand />

          </div>

          <div className="text-right">

            <p className="text-xs font-semibold text-[#123B3A]">
              Step 6 of 7
            </p>

            <p className="text-xs text-[#687B77]">
              Working Location
            </p>

          </div>

        </div>

        {/* Progress Indicator */}

        <div className="mx-auto mt-3 h-1.5 max-w-4xl overflow-hidden rounded-full bg-[#E1E9E6]">

          <div className="h-full w-[85%] rounded-full bg-[#176B63]" />

        </div>

      </header>

      {/* -------------------------------------- */}
      {/* MAIN CONTENT */}
      {/* -------------------------------------- */}

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-5 py-8">

        <section className="mx-auto flex w-full max-w-2xl flex-col gap-6 rounded-xl border border-[#E1E9E6] bg-white p-6 md:p-8">

          {/* ---------------------------------- */}
          {/* INTRODUCTION */}
          {/* ---------------------------------- */}

          <div>

            <span className="text-xs font-bold uppercase tracking-widest text-[#176B63]">
              W08 · Working Location
            </span>

            <h1 className="mt-3 text-2xl font-bold">
              Where do you currently work?
            </h1>

            <p className="mt-2 text-sm leading-6 text-[#425653]">
              Your working locality helps verifiers understand your
              service area. Your permanent identity address is kept
              separate and is not shown on your public WORKCRED Pass.
            </p>

          </div>

          {/* ---------------------------------- */}
          {/* WORKING LOCALITY */}
          {/* ---------------------------------- */}

          <div className="flex flex-col gap-2">

            <label
              htmlFor="working-locality"
              className="text-sm font-semibold"
            >
              Current working locality / PIN code

              <span className="text-red-600"> *</span>
            </label>

            <input
              id="working-locality"
              type="text"
              autoComplete="off"
              maxLength={160}
              placeholder="e.g. Madhapur, Hyderabad 500081"
              value={location.workingLocality}
              onChange={(event) =>
                updateField(
                  'workingLocality',
                  event.target.value
                )
              }
              aria-invalid={
                Boolean(error) &&
                !String(location.workingLocality || '').trim()
              }
              className={inputClass}
            />

            <p
              id="working-locality-help"
              className="text-xs leading-5 text-[#687B77]"
            >
              Enter your broad service area, such as your locality,
              city and PIN code. Only an appropriately limited
              locality may appear on your shareable Pass.
            </p>

          </div>

          {/* ---------------------------------- */}
          {/* PERMANENT ADDRESS */}
          {/* ---------------------------------- */}

          <div className="flex flex-col gap-2">

            <label
              htmlFor="permanent-address"
              className="text-sm font-semibold"
            >
              Permanent identity address

              <span className="font-normal text-[#687B77]">
                {' '}(Private · Optional for this draft)
              </span>
            </label>

            <textarea
              id="permanent-address"
              rows={3}
              maxLength={300}
              autoComplete="off"
              placeholder="Enter your permanent address if required for identity matching"
              value={location.permanentAddress}
              onChange={(event) =>
                updateField(
                  'permanentAddress',
                  event.target.value
                )
              }
              className={textareaClass}
            />

            <p className="text-xs leading-5 text-[#687B77]">
              This information is intended for authorised
              verification purposes only. It must never be
              displayed as your public working locality.
            </p>

          </div>

          {/* ---------------------------------- */}
          {/* PRIVACY INFORMATION */}
          {/* ---------------------------------- */}

          <div className="rounded-lg border border-[#D7E9E5] bg-[#E5F3F0] p-4">

            <div className="flex items-start gap-3">

              <ShieldCheck
                size={19}
                className="mt-0.5 shrink-0 text-[#176B63]"
              />

              <div>

                <p className="text-sm font-semibold text-[#123B3A]">
                  Keep public and private addresses separate
                </p>

                <p className="mt-1 text-xs leading-5 text-[#425653]">
                  The working locality describes where you provide
                  services. Your permanent address is sensitive
                  identity information and should only be accessible
                  to authorised reviewers when needed.
                </p>

              </div>

            </div>

          </div>

          {/* ---------------------------------- */}
          {/* ERROR MESSAGE */}
          {/* ---------------------------------- */}

          {error && (

            <div
              role="alert"
              aria-live="assertive"
              className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              {error}
            </div>

          )}

          {/* ---------------------------------- */}
          {/* SUCCESS MESSAGE */}
          {/* ---------------------------------- */}

          {saved && (

            <p
              role="status"
              className="rounded-lg border border-[#B8DDC7] bg-[#E6F4EC] p-3 text-sm font-medium text-[#18794E]"
            >
              Your working location has been saved on this device.
            </p>

          )}

          {/* ---------------------------------- */}
          {/* NAVIGATION BUTTONS */}
          {/* ---------------------------------- */}

          <div className="flex flex-col-reverse justify-between gap-3 border-t border-[#E1E9E6] pt-5 sm:flex-row">

            <Link
              to="/worker/experience"
              aria-disabled={saving}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[#E1E9E6] px-5 text-sm font-semibold transition hover:bg-[#F4F7F6]"
            >
              Back
            </Link>

            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#176B63] px-6 text-sm font-bold text-white transition hover:bg-[#123B3A] disabled:cursor-not-allowed disabled:opacity-60"
            >

              {saving ? 'Saving...' : 'Save & Continue'}

              {!saving && <ArrowRight size={17} />}

            </button>

          </div>

          {/* ---------------------------------- */}
          {/* DEVELOPMENT NOTICE */}
          {/* ---------------------------------- */}

          <p className="text-center text-xs leading-5 text-[#687B77]">
            Development draft only. Location details are saved
            locally and are not yet submitted to a WORKCRED server.
          </p>

        </section>

      </main>

      {/* -------------------------------------- */}
      {/* FOOTER */}
      {/* -------------------------------------- */}

      <PageFooter />

    </div>
  )
}


// ============================================
// W09 — DOCUMENT UPLOAD PLACEHOLDER
// ============================================

function DocumentUploadPlaceholder() {
  const navigate = useNavigate()

  const [identityFile, setIdentityFile] = useState(
    pendingWorkerDocuments.identityFile
  )

  const [certificateFile, setCertificateFile] = useState(
    pendingWorkerDocuments.certificateFile
  )

  const [error, setError] = useState('')
  const [recoveringServerDocs, setRecoveringServerDocs] = useState(false)

  useEffect(() => {
    const token = sessionStorage.getItem(WORKER_ACCESS_TOKEN_KEY)
    if (!token) return

    let active = true
    setRecoveringServerDocs(true)

    api
      .get('/workers/me', {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((res) => {
        if (!active) return
        const docs = res.data?.data?.documents || []
        const activeId = docs.find(
          (d) =>
            d.documentType === 'IDENTITY_PROOF' &&
            ['PENDING', 'UNDER_REVIEW', 'APPROVED'].includes(d.reviewStatus)
        )
        const activeCert = docs.find(
          (d) =>
            d.documentType === 'SKILL_CERTIFICATE' &&
            ['PENDING', 'UNDER_REVIEW', 'APPROVED'].includes(d.reviewStatus)
        )
        if (activeId) {
          pendingWorkerDocuments.uploaded.identityDocument = activeId
          pendingWorkerDocuments.identityFile = null
          setIdentityFile(null)
        }
        if (activeCert) {
          pendingWorkerDocuments.uploaded.certificate = activeCert
          pendingWorkerDocuments.certificateFile = null
          setCertificateFile(null)
        }
      })
      .catch(() => {
        // Ignore recovery errors here; W10 handles expired sessions cleanly.
      })
      .finally(() => {
        if (active) setRecoveringServerDocs(false)
      })

    return () => {
      active = false
    }
  }, [])

  const MAX_FILE_SIZE = 5 * 1024 * 1024

  const allowedTypes = [
    'application/pdf',
    'image/jpeg',
    'image/png',
  ]

  function handleFileChange(event, documentType) {
    setError('')

    const file = event.target.files?.[0]

    if (!file) return

    if (!allowedTypes.includes(file.type)) {
      setError('Please select a PDF, JPG or PNG file.')
      event.target.value = ''
      return
    }

    if (file.size < 1 || file.size > MAX_FILE_SIZE) {
      setError('File size must be greater than 0 and must not exceed 5 MB.')
      event.target.value = ''
      return
    }

    const fileRecord = {
      fileName: file.name,
      fileSize: file.size,
      fileType: file.type,
    }

    if (documentType === 'identity') {
      if (pendingWorkerDocuments.uploaded.identityDocument) {
        setError('An identity document has already been uploaded for this application.')
        event.target.value = ''
        return
      }

      pendingWorkerDocuments.identityFile = file
      pendingWorkerDocuments.identityDocument = fileRecord

      setIdentityFile(file)
    } else {
      if (pendingWorkerDocuments.uploaded.certificate) {
        setError('A certificate has already been uploaded for this application.')
        event.target.value = ''
        return
      }

      pendingWorkerDocuments.certificateFile = file
      pendingWorkerDocuments.certificate = fileRecord

      setCertificateFile(file)
    }

    event.target.value = ''
  }

  function removeFile(documentType) {
    if (documentType === 'identity') {
      if (pendingWorkerDocuments.uploaded.identityDocument) {
        setError('An uploaded identity document cannot be removed from this screen.')
        return
      }

      pendingWorkerDocuments.identityFile = null
      pendingWorkerDocuments.identityDocument = null

      setIdentityFile(null)
    } else {
      if (pendingWorkerDocuments.uploaded.certificate) {
        setError('An uploaded certificate cannot be removed from this screen.')
        return
      }

      pendingWorkerDocuments.certificateFile = null
      pendingWorkerDocuments.certificate = null

      setCertificateFile(null)
    }

    setError('')
  }

  function handleContinue() {
    setError('')

    if (
      !identityFile &&
      !pendingWorkerDocuments.uploaded.identityDocument
    ) {
      setError('Please select an identity document to continue.')
      return
    }

    navigate('/worker/review')
  }

  function formatFileSize(bytes) {
    return `${(bytes / 1024).toFixed(1)} KB`
  }

  function FileSelector({
    title,
    description,
    documentType,
    file,
    uploaded,
    required,
  }) {
    return (
      <div className="rounded-xl border border-[#E1E9E6] p-5">

        <div className="flex items-start justify-between gap-3">

          <div>
            <h2 className="text-sm font-bold text-[#172B2A]">
              {title}

              {required && (
                <span className="ml-1 text-red-600">*</span>
              )}
            </h2>

            <p className="mt-1 text-xs leading-5 text-[#687B77]">
              {description}
            </p>
          </div>

          <FileText
            className="shrink-0 text-[#176B63]"
            size={22}
          />

        </div>

        {uploaded ? (

          <div className="mt-4 rounded-lg border border-[#B8DDD4] bg-[#E5F3F0] p-3">

            <div className="flex items-center gap-2">
              <CheckCircle2
                size={18}
                className="text-[#176B63]"
              />

              <p className="text-sm font-semibold text-[#123B3A]">
                Uploaded successfully
              </p>
            </div>

            <p className="mt-2 text-xs text-[#425653]">
              {uploaded.originalFileName || 'Document uploaded'}
            </p>

            <p className="mt-1 text-xs text-[#687B77]">
              Review status: {uploaded.reviewStatus || 'PENDING'}
            </p>

          </div>

        ) : file ? (

          <div className="mt-4 flex items-center justify-between gap-3 rounded-lg bg-[#E5F3F0] p-3">

            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[#123B3A]">
                {file.name}
              </p>

              <p className="mt-1 text-xs text-[#687B77]">
                {formatFileSize(file.size)} · Ready for secure upload
              </p>
            </div>

            <button
              type="button"
              onClick={() => removeFile(documentType)}
              className="shrink-0 text-xs font-semibold text-red-700 hover:underline"
            >
              Remove
            </button>

          </div>

        ) : (

          <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-[#C9D6D2] bg-[#F8FAF9] px-4 py-7 text-center transition hover:border-[#176B63]">

            <Upload
              size={25}
              className="mb-2 text-[#176B63]"
            />

            <span className="text-sm font-semibold text-[#176B63]">
              Choose a file
            </span>

            <span className="mt-1 text-xs text-[#687B77]">
              PDF, JPG or PNG · Maximum 5 MB
            </span>

            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              className="hidden"
              onChange={(event) =>
                handleFileChange(event, documentType)
              }
            />

          </label>

        )}

      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F7F6] text-[#172B2A]">

      <header className="border-b border-[#E1E9E6] bg-white px-5 py-4">
        <div className="mx-auto flex max-w-4xl items-center justify-between">

          <Brand />

          <span className="text-xs font-semibold text-[#687B77]">
            W09 · Document Upload
          </span>

        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 items-center px-5 py-10">

        <section className="w-full rounded-xl border border-[#E1E9E6] bg-white p-6 md:p-8">

          <span className="text-xs font-bold uppercase tracking-widest text-[#176B63]">
            DOCUMENT VERIFICATION
          </span>

          <div className="my-6 flex h-14 w-14 items-center justify-center rounded-xl bg-[#E5F3F0] text-[#176B63]">
            <FileText size={27} />
          </div>

          <h1 className="text-2xl font-bold">
            Identity & supporting documents
          </h1>

          <p className="mt-3 text-sm leading-6 text-[#425653]">
            Select the documents required for your WORKCRED
            application. Clear and readable documents help
            reviewers assess your application.
          </p>

          {recoveringServerDocs && (
            <p className="mt-3 text-xs font-medium text-[#176B63]">
              Checking your saved draft documents…
            </p>
          )}

          <div className="mt-6 space-y-4">

            <FileSelector
              title="Identity document"
              description="Select an identity document for verification."
              documentType="identity"
              file={identityFile}
              uploaded={pendingWorkerDocuments.uploaded.identityDocument}
              required
            />

            <FileSelector
              title="Experience or skill certificate"
              description="Optional. Add a relevant trade certificate or supporting evidence."
              documentType="certificate"
              file={certificateFile}
              uploaded={pendingWorkerDocuments.uploaded.certificate}
              required={false}
            />

          </div>

          <div className="mt-6 rounded-lg border border-[#B8DDD4] bg-[#E5F3F0] p-4">

            <div className="flex items-start gap-3">

              <ShieldCheck
                size={20}
                className="mt-0.5 shrink-0 text-[#176B63]"
              />

              <div>

                <p className="text-sm font-semibold text-[#123B3A]">
                  Secure document storage
                </p>

                <p className="mt-1 text-xs leading-5 text-[#425653]">
                  Selected files are held temporarily in application memory.
                  After your worker profile is created, files will be uploaded
                  to private WORKCRED storage. They will not be stored in
                  browser local storage.
                </p>

              </div>

            </div>

          </div>

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <div className="mt-7 flex flex-col-reverse justify-between gap-3 border-t border-[#E1E9E6] pt-5 sm:flex-row">

            <Link
              to="/worker/location"
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[#E1E9E6] px-5 text-sm font-semibold"
            >
              Back
            </Link>

            <button
              type="button"
              onClick={handleContinue}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#176B63] px-6 text-sm font-bold text-white hover:bg-[#123B3A]"
            >
              Review Application
              <ArrowRight size={17} />
            </button>

          </div>

        </section>

      </main>

      <PageFooter />

    </div>
  )
}




// ============================================
// W10 — REVIEW APPLICATION & SAVE DRAFT
// SECURE DOCUMENT UPLOAD INTEGRATION
// ============================================

function ReviewApplicationPage() {
  const navigate = useNavigate()

  const profile = readRecord(PROFILE_KEY) || {}
  const trade = readRecord(TRADE_KEY) || {}
  const experience = readRecord(EXPERIENCE_KEY) || {}
  const location = readRecord(LOCATION_KEY) || {}

  // File objects are held only in application memory.
  const documents = pendingWorkerDocuments

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [savedApplication, setSavedApplication] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [submittedApplication, setSubmittedApplication] = useState(null)
  const [uploadingDocuments, setUploadingDocuments] = useState(false)
  const [sessionExpired, setSessionExpired] = useState(false)
  const [recoveringDraft, setRecoveringDraft] = useState(false)
  const [recoveredNotice, setRecoveredNotice] = useState('')
  const [updatingDraft, setUpdatingDraft] = useState(false)
  const [saveIndicator, setSaveIndicator] = useState('')

  const [documentUploadState, setDocumentUploadState] = useState({
    identity: Boolean(pendingWorkerDocuments.uploaded.identityDocument),
    certificate: Boolean(pendingWorkerDocuments.uploaded.certificate),
  })

  // Recover server-backed draft & uploaded document status after refresh or OTP login.
  useEffect(() => {
    const token = sessionStorage.getItem(WORKER_ACCESS_TOKEN_KEY)
    if (!token) return

    let active = true
    setRecoveringDraft(true)

    api
      .get('/workers/me', {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((res) => {
        if (!active) return
        const worker = res.data?.data
        if (!worker?.applicationId) return

        setSavedApplication(worker)
        if (worker.applicationStatus && worker.applicationStatus !== 'DRAFT') {
          setSubmittedApplication(worker)
        }

        const docs = Array.isArray(worker.documents) ? worker.documents : []
        const activeId = docs.find(
          (d) =>
            d.documentType === 'IDENTITY_PROOF' &&
            ['PENDING', 'UNDER_REVIEW', 'APPROVED'].includes(d.reviewStatus)
        )
        const activeCert = docs.find(
          (d) =>
            d.documentType === 'SKILL_CERTIFICATE' &&
            ['PENDING', 'UNDER_REVIEW', 'APPROVED'].includes(d.reviewStatus)
        )

        if (activeId) {
          pendingWorkerDocuments.uploaded.identityDocument = activeId
          pendingWorkerDocuments.identityFile = null
        }
        if (activeCert) {
          pendingWorkerDocuments.uploaded.certificate = activeCert
          pendingWorkerDocuments.certificateFile = null
        }

        setDocumentUploadState({
          identity: Boolean(activeId),
          certificate: Boolean(activeCert),
        })

        if (!activeId && !pendingWorkerDocuments.identityFile) {
          setRecoveredNotice(
            'Your draft was recovered from the server. Any file that was selected but not uploaded before refresh must be reselected.'
          )
        } else {
          setRecoveredNotice('Your saved draft was recovered from the server.')
        }
      })
      .catch((err) => {
        if (!active) return
        if (err.response?.status === 401) {
          sessionStorage.removeItem(WORKER_ACCESS_TOKEN_KEY)
          setSessionExpired(true)
          setError('Your worker session has expired. Please sign in again.')
        }
      })
      .finally(() => {
        if (active) setRecoveringDraft(false)
      })

    return () => {
      active = false
    }
  }, [])

  const affiliationMap = {
    Independent: 'INDEPENDENT',
    'Agency-linked': 'AGENCY_LINKED',
  }

  const selectedSkills = Array.isArray(trade.selectedSkills)
    ? trade.selectedSkills.map((skill) => skill.name).filter(Boolean)
    : []

  // ============================================
  // UPLOAD PENDING DOCUMENTS
  // ============================================

  async function uploadPendingDocuments() {
    const token = sessionStorage.getItem(WORKER_ACCESS_TOKEN_KEY)

    if (!token) {
      setSessionExpired(true)
      setError('Your worker session has expired. Please sign in again.')
      return false
    }

    // Identity document is mandatory.
    if (
      !pendingWorkerDocuments.uploaded.identityDocument &&
      !pendingWorkerDocuments.identityFile
    ) {
      setError(
        'An identity document is required before application submission.'
      )
      return false
    }

    const uploadTasks = [
      {
        key: 'identity',
        fileKey: 'identityFile',
        uploadedKey: 'identityDocument',
        documentType: 'IDENTITY_PROOF',
      },
      {
        key: 'certificate',
        fileKey: 'certificateFile',
        uploadedKey: 'certificate',
        documentType: 'SKILL_CERTIFICATE',
      },
    ]

    setUploadingDocuments(true)
    setError('')

    try {
      for (const task of uploadTasks) {
        const file = pendingWorkerDocuments[task.fileKey]

        // Do not upload a document twice.
        if (pendingWorkerDocuments.uploaded[task.uploadedKey]) {
          continue
        }

        // Certificate is optional, identity is mandatory.
        if (!file) {
          if (task.key === 'identity') {
            throw new Error('Please select an identity document.')
          }

          continue
        }

        const formData = new FormData()

        // IMPORTANT:
        // Backend Multer expects the file field to be named "document".
        formData.append('document', file)
        formData.append('documentType', task.documentType)

        const response = await api.post(
          '/workers/me/documents',
          formData,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'multipart/form-data',
            },
          }
        )

        const uploadedDocument = response.data?.data?.document

        if (!uploadedDocument) {
          throw new Error(
            `The server did not confirm the ${task.key} document upload.`
          )
        }

        // Store only the safe server response in memory.
        pendingWorkerDocuments.uploaded[task.uploadedKey] =
          uploadedDocument

        // Remove the original File object after successful upload.
        pendingWorkerDocuments[task.fileKey] = null

        setDocumentUploadState((current) => ({
          ...current,
          [task.key]: true,
        }))
      }

      if (!pendingWorkerDocuments.uploaded.identityDocument) {
        throw new Error(
          'Identity document upload is required before submission.'
        )
      }

      return true
    } catch (uploadError) {
      const status = uploadError.response?.status

      const message =
        uploadError.response?.data?.message ||
        uploadError.message ||
        'Document upload failed. Please try again.'

      if (status === 401) {
        sessionStorage.removeItem(WORKER_ACCESS_TOKEN_KEY)
        setSessionExpired(true)
        setError(
          'Your worker session has expired. Please sign in again.'
        )
      } else if (status === 413) {
        setError(
          'The selected document exceeds the allowed file size.'
        )
      } else {
        setError(message)
      }

      return false
    } finally {
      setUploadingDocuments(false)
    }
  }

  // ============================================
  // SAVE WORKER PROFILE AS DRAFT
  // ============================================

  async function handleSaveDraft() {
    setError('')

    const token = sessionStorage.getItem(REGISTRATION_TOKEN_KEY)

    if (!token) {
      setError(
        'Your verified registration session is missing or expired. Please verify your mobile number again.'
      )
      return
    }

    const fullName = String(profile.fullName || '').trim()
    const birthYearText = String(profile.birthYear || '').trim()
    const yearsText = String(experience.years ?? '').trim()

    const yearsOfExperience = Number(yearsText)
    const yearOfBirth = birthYearText
      ? Number(birthYearText)
      : undefined

    const workAffiliation = affiliationMap[profile.affiliation]

    if (fullName.length < 2) {
      setError(
        'Your full name is missing. Return to Basic Profile and complete it.'
      )
      return
    }

    if (!workAffiliation) {
      setError(
        'Your work affiliation is missing. Return to Basic Profile and select it.'
      )
      return
    }

    if (!trade.primaryTrade || selectedSkills.length === 0) {
      setError(
        'Your primary trade or skills are missing. Return to Trade & Skills and complete them.'
      )
      return
    }

    if (
      yearsText === '' ||
      !Number.isInteger(yearsOfExperience) ||
      yearsOfExperience < 0 ||
      yearsOfExperience > 70
    ) {
      setError(
        'Enter a valid whole number of completed experience years (0–70) in Experience & Certificates.'
      )
      return
    }

    if (
      !birthYearText ||
      !Number.isInteger(yearOfBirth) ||
      yearOfBirth < 1940 ||
      yearOfBirth > new Date().getFullYear() - 18
    ) {
      setError(
        'Year of birth is required. Enter a valid year confirming that you are at least 18 years old.'
      )
      return
    }

    if (!String(location.workingLocality || '').trim()) {
      setError(
        'Your working locality is missing. Return to Working Location and complete it.'
      )
      return
    }

    const consent = readRecord(CONSENT_KEY) || {}

    if (consent.identityDocumentReview !== true) {
      setError(
        'Mandatory identity and document review consent is missing. Please return to the Consent step and provide your consent.'
      )
      return
    }

    const payload = {
      fullName,
      yearOfBirth,
      preferredLanguage: profile.preferredLanguage || getLanguage(),
      workAffiliation,
      primaryTrade: trade.primaryTrade,
      skills: selectedSkills,
      yearsOfExperience,

      ...(experience.workSummary
        ? { workSummary: experience.workSummary }
        : {}),

      workingLocality: String(location.workingLocality || '').trim(),

      ...(location.permanentAddress
        ? {
            permanentAddress: String(
              location.permanentAddress
            ).trim(),
          }
        : {}),

      consent: {
        identityDocumentReview:
          consent.identityDocumentReview === true,

        selectiveDisclosurePass:
          consent.selectiveDisclosurePass === true,

        statusAlerts: consent.statusAlerts === true,

        language:
          consent.language ||
          profile.preferredLanguage ||
          getLanguage(),
      },
    }

    setSaving(true)

    try {
      const response = await api.post(
        '/workers/register',
        payload,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      const application = response.data?.data

      if (!application?.applicationId) {
        throw new Error(
          'The server response did not include an application ID.'
        )
      }

      if (!application?.accessToken) {
        throw new Error(
          'The application was created, but the worker access token was not returned.'
        )
      }

      // Save the worker's authenticated session.
      sessionStorage.setItem(
        WORKER_ACCESS_TOKEN_KEY,
        application.accessToken
      )

      // Registration token is no longer needed.
      sessionStorage.removeItem(REGISTRATION_TOKEN_KEY)

      // Preserve the created draft even if document upload fails.
      setSavedApplication(application)

      // Upload documents after the worker record and access token exist.
      // A failed upload can be retried from the saved-draft screen.
      await uploadPendingDocuments()
    } catch (requestError) {
      const status = requestError.response?.status
      const serverMessage = requestError.response?.data?.message

      if (status === 401) {
        setError(
          'Your registration session has expired. Please return to mobile verification and request a new OTP.'
        )
      } else if (status === 409) {
        setError(
          serverMessage ||
          'A worker account with this mobile number already exists. Please contact the WORKCRED team for assistance.'
        )
      } else if (status === 400) {
        const details = requestError.response?.data?.errors

        setError(
          Array.isArray(details) && details.length
            ? details
                .map((item) => item.message || item)
                .join(' · ')
            : serverMessage ||
              'Some details did not pass validation. Review the form and try again.'
        )
      } else {
        setError(
          serverMessage ||
          requestError.message ||
          'Unable to save your draft. Please try again.'
        )
      }
    } finally {
      setSaving(false)
    }
  }

  // ============================================
  // UPDATE EXISTING DRAFT PROFILE (PATCH /workers/me)
  // ============================================

  async function handleUpdateSavedDraft() {
    const token = sessionStorage.getItem(WORKER_ACCESS_TOKEN_KEY)
    if (!token) {
      setSessionExpired(true)
      setError('Your worker session has expired. Please sign in again.')
      return
    }

    const fullName = String(profile.fullName || '').trim()
    const birthYearText = String(profile.birthYear || '').trim()
    const yearsText = String(experience.years ?? '').trim()
    const workAffiliation = affiliationMap[profile.affiliation]

    const patchPayload = {
      ...(fullName.length >= 2 ? { fullName } : {}),
      ...(birthYearText ? { yearOfBirth: Number(birthYearText) } : {}),
      ...(profile.preferredLanguage ? { preferredLanguage: profile.preferredLanguage } : {}),
      ...(workAffiliation ? { workAffiliation } : {}),
      ...(trade.primaryTrade ? { primaryTrade: trade.primaryTrade } : {}),
      ...(selectedSkills.length > 0 ? { skills: selectedSkills } : {}),
      ...(yearsText !== '' ? { yearsOfExperience: Number(yearsText) } : {}),
      ...(experience.workSummary ? { workSummary: experience.workSummary } : {}),
      ...(String(location.workingLocality || '').trim()
        ? { workingLocality: String(location.workingLocality).trim() }
        : {}),
    }

    setUpdatingDraft(true)
    setSaveIndicator('Saving changes…')
    setError('')

    try {
      const response = await api.patch('/workers/me', patchPayload, {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (response.data?.data) {
        setSavedApplication((prev) => ({ ...prev, ...response.data.data }))
      }
      setSaveIndicator('Changes saved to your draft.')
    } catch (requestError) {
      const status = requestError.response?.status
      setSaveIndicator('')
      if (status === 401) {
        sessionStorage.removeItem(WORKER_ACCESS_TOKEN_KEY)
        setSessionExpired(true)
        setError('Your worker session has expired. Please sign in again.')
      } else {
        setError(
          requestError.response?.data?.message ||
            'Unable to save profile updates. Please try again.'
        )
      }
    } finally {
      setUpdatingDraft(false)
    }
  }

  // ============================================
  // RETRY DOCUMENT UPLOAD
  // ============================================

  async function handleRetryDocumentUpload() {
    setError('')

    await uploadPendingDocuments()
  }

  // ============================================
  // SUBMIT APPLICATION
  // ============================================

  async function handleSubmitApplication() {
    setError('')
    setSubmitting(true)

    try {
      // Ensure required documents are uploaded before submission.
      const uploadsSucceeded = await uploadPendingDocuments()

      if (!uploadsSucceeded) {
        return
      }

      const response = await api.post('/workers/me/submit')

      const application = response.data?.data

      if (application?.applicationStatus !== 'SUBMITTED') {
        throw new Error(
          'The server did not confirm that your application was submitted.'
        )
      }

      setSubmittedApplication(application)
    } catch (requestError) {
      const status = requestError.response?.status
      const serverMessage = requestError.response?.data?.message

      const details =
        requestError.response?.data?.errors ||
        requestError.response?.data?.details

      if (status === 401) {
        sessionStorage.removeItem(WORKER_ACCESS_TOKEN_KEY)
        setSessionExpired(true)
        setError(
          'Your worker session has expired. Please sign in again.'
        )
      } else if (
        status === 400 &&
        Array.isArray(details) &&
        details.length
      ) {
        setError(
          details
            .map((item) => item.message || item)
            .join(' · ')
        )
      } else {
        setError(
          serverMessage ||
          requestError.message ||
          'Unable to submit your application. Please try again.'
        )
      }
    } finally {
      setSubmitting(false)
    }
  }

  // ============================================
  // DOCUMENT DISPLAY HELPERS
  // ============================================

  const identityUploaded = Boolean(
    pendingWorkerDocuments.uploaded.identityDocument
  )

  const certificateUploaded = Boolean(
    pendingWorkerDocuments.uploaded.certificate
  )

  const certificateSelected = Boolean(
    pendingWorkerDocuments.certificateFile
  )

  const certificateComplete =
    !certificateSelected || certificateUploaded

  const documentsReady =
    identityUploaded && certificateComplete

  const identityFileName =
    pendingWorkerDocuments.uploaded.identityDocument?.originalFileName ||
    pendingWorkerDocuments.uploaded.identityDocument?.fileName ||
    pendingWorkerDocuments.identityFile?.name ||
    'No identity document selected'

  const certificateFileName =
    pendingWorkerDocuments.uploaded.certificate?.originalFileName ||
    pendingWorkerDocuments.uploaded.certificate?.fileName ||
    pendingWorkerDocuments.certificateFile?.name ||
    'No certificate selected'

  // ============================================
  // RECOVERING SERVER DRAFT LOADING VIEW
  // ============================================

  if (recoveringDraft) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F4F7F6] p-6">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#D5E6E1] border-t-[#176B63]" />
          <p className="mt-4 text-sm font-medium text-[#425653]">
            Recovering your saved application draft…
          </p>
        </div>
      </main>
    )
  }

  // ============================================
  // SAVED APPLICATION / SUBMISSION SUCCESS VIEW
  // ============================================

  if (savedApplication) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F4F7F6] text-[#172B2A]">
        <header className="border-b border-[#E1E9E6] bg-white px-5 py-4">
          <div className="mx-auto flex max-w-4xl items-center justify-between">
            <Brand />
            <span className="text-xs font-semibold text-[#687B77]">
              W10 · Review
            </span>
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-2xl flex-1 items-center px-5 py-10">
          <section className="w-full rounded-xl border border-[#E1E9E6] bg-white p-6 text-center md:p-8">

            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#E5F3F0] text-[#176B63]">
              <CheckCircle2 size={34} />
            </div>

            <h1 className="mt-5 text-2xl font-bold text-[#123B3A]">
              {submittedApplication
                ? 'Application submitted successfully'
                : 'Draft saved successfully'}
            </h1>

            <p className="mt-2 text-sm leading-6 text-[#425653]">
              {submittedApplication
                ? 'Your application has been submitted to WORKCRED and is now awaiting review. Submission does not mean your identity or documents have been verified.'
                : 'Your worker profile has been created in WORKCRED. It is saved as a draft and has not yet been submitted for review.'}
            </p>

            <div className="mt-6 rounded-xl border border-[#E1E9E6] bg-[#F8FAF9] p-4 text-left">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#687B77]">
                Application ID
              </p>

              <p className="mt-1 text-lg font-bold text-[#123B3A]">
                {savedApplication.applicationId}
              </p>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <p className="text-xs text-[#687B77]">
                    Application
                  </p>

                  <p className="mt-1 text-sm font-semibold">
                    {submittedApplication?.applicationStatus ||
                      savedApplication.applicationStatus}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-[#687B77]">
                    Verification tier
                  </p>

                  <p className="mt-1 text-sm font-semibold">
                    {savedApplication.verificationTier}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-[#687B77]">
                    WORKCRED Pass
                  </p>

                  <p className="mt-1 text-sm font-semibold">
                    {savedApplication.passStatus}
                  </p>
                </div>
              </div>
            </div>

            {/* Document upload status */}
            <div className="mt-4 rounded-xl border border-[#E1E9E6] bg-white p-4 text-left">
              <h2 className="font-bold text-[#123B3A]">
                Document upload status
              </h2>

              <div className="mt-3 space-y-3 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium">
                      Identity document
                    </p>

                    <p className="mt-1 break-all text-xs text-[#687B77]">
                      {identityFileName}
                    </p>
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                      identityUploaded
                        ? 'bg-[#E5F3F0] text-[#176B63]'
                        : 'bg-[#FFF4D6] text-[#765B2D]'
                    }`}
                  >
                    {identityUploaded ? 'Uploaded' : 'Pending'}
                  </span>
                </div>

                <div className="border-t border-[#E1E9E6]" />

                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium">
                      Supporting certificate
                    </p>

                    <p className="mt-1 break-all text-xs text-[#687B77]">
                      {certificateFileName}
                    </p>
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                      certificateUploaded
                        ? 'bg-[#E5F3F0] text-[#176B63]'
                        : 'bg-[#F1F4F3] text-[#687B77]'
                    }`}
                  >
                    {certificateUploaded
                      ? 'Uploaded'
                      : certificateSelected
                        ? 'Pending'
                        : 'Optional'}
                  </span>
                </div>
              </div>

              <p className="mt-4 text-xs leading-5 text-[#687B77]">
                Uploaded documents are stored securely for authorised
                WORKCRED review. Uploading a document does not mean it
                has been verified or approved.
              </p>
            </div>

            {recoveredNotice && !submittedApplication && (
              <p className="mt-4 rounded-lg border border-[#B8DDD4] bg-[#E5F3F0] p-3 text-left text-xs leading-5 text-[#123B3A]">
                {recoveredNotice}
              </p>
            )}

            {saveIndicator && (
              <p className="mt-3 text-xs font-semibold text-[#176B63]">
                {saveIndicator}
              </p>
            )}

            {error && (
              <p
                role="alert"
                className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-left text-sm text-red-700"
              >
                {error}
              </p>
            )}

            {sessionExpired && (
              <button
                type="button"
                onClick={() => navigate('/worker/auth')}
                className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-[#123B3A] px-6 text-sm font-bold text-white"
              >
                Sign in again
              </button>
            )}

            {/* Reselect documents if missing after refresh */}
            {!submittedApplication && !identityUploaded && !pendingWorkerDocuments.identityFile && (
              <button
                type="button"
                onClick={() => navigate('/worker/documents')}
                className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#176B63] bg-white px-6 text-sm font-bold text-[#176B63]"
              >
                Reselect identity document
              </button>
            )}

            {/* Save updated profile fields to existing DRAFT / ACTION_NEEDED */}
            {!submittedApplication &&
              ['DRAFT', 'ACTION_NEEDED'].includes(savedApplication.applicationStatus) && (
                <button
                  type="button"
                  disabled={updatingDraft || submitting || uploadingDocuments}
                  onClick={handleUpdateSavedDraft}
                  className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#C9D6D2] bg-white px-6 text-sm font-bold text-[#123B3A] disabled:opacity-60"
                >
                  {updatingDraft ? 'Saving profile updates…' : 'Sync Profile Updates to Draft'}
                </button>
              )}

            {/* Retry upload when required */}
            {!submittedApplication && !documentsReady && (
              <button
                type="button"
                disabled={uploadingDocuments || submitting}
                onClick={handleRetryDocumentUpload}
                className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#176B63] bg-white px-6 text-sm font-bold text-[#176B63] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {uploadingDocuments
                  ? 'Uploading documents…'
                  : 'Retry document upload'}
              </button>
            )}

            {/* Submit only when mandatory uploads are complete */}
            {!submittedApplication && (
              <button
                type="button"
                disabled={
                  submitting ||
                  uploadingDocuments ||
                  !documentsReady
                }
                onClick={handleSubmitApplication}
                className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#176B63] px-6 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting
                  ? 'Submitting application…'
                  : uploadingDocuments
                    ? 'Uploading documents…'
                    : !identityUploaded
                      ? 'Upload identity document first'
                      : !certificateComplete
                        ? 'Complete certificate upload first'
                        : 'Submit Application'}

                {!submitting &&
                  !uploadingDocuments &&
                  documentsReady && <ArrowRight size={17} />}
              </button>
            )}

            <button
              type="button"
              onClick={() => navigate('/worker/dashboard')}
              className="mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-[#C9D6D2] bg-white px-6 text-sm font-bold text-[#176B63]"
            >
              Go to My Dashboard
            </button>

            <p className="mt-4 text-xs leading-5 text-[#687B77]">
              Your WORKCRED Pass has not been issued. Application
              submission, document review, verification and Pass
              issuance are separate processes.
            </p>
          </section>
        </main>

        <PageFooter />
      </div>
    )
  }

  // ============================================
  // W10 APPLICATION REVIEW FORM
  // ============================================

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F7F6] text-[#172B2A]">
      <header className="sticky top-0 z-10 border-b border-[#E1E9E6] bg-white px-5 py-4">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4">
          <Link
            to="/worker/documents"
            className="rounded-lg p-2"
            aria-label="Back to documents"
          >
            <ArrowLeft size={20} />
          </Link>

          <Brand />

          <span className="text-xs font-semibold text-[#687B77]">
            W10 · Review
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-8">
        <div className="mx-auto max-w-2xl">

          <span className="text-xs font-bold uppercase tracking-widest text-[#176B63]">
            W10 · Review Application
          </span>

          <h1 className="mt-3 text-2xl font-bold text-[#123B3A]">
            Check your details before saving
          </h1>

          <p className="mt-2 text-sm leading-6 text-[#425653]">
            Review the information collected across onboarding.
            Saving creates a server-side draft. It does not submit
            the application or verify your identity, skills or documents.
          </p>

          <div className="mt-6 space-y-4">

            {/* BASIC PROFILE */}
            <section className="rounded-xl border border-[#E1E9E6] bg-white p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-bold">Basic profile</h2>

                <Link
                  to="/worker/profile"
                  className="text-sm font-semibold text-[#176B63]"
                >
                  Edit
                </Link>
              </div>

              <dl className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-[#687B77]">
                    Full name
                  </dt>
                  <dd className="mt-1 font-medium">
                    {profile.fullName || 'Not provided'}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs text-[#687B77]">
                    Year of birth
                  </dt>
                  <dd className="mt-1 font-medium">
                    {profile.birthYear || 'Not provided'}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs text-[#687B77]">
                    Preferred language
                  </dt>
                  <dd className="mt-1 font-medium">
                    {{
                      en: 'English',
                      te: 'Telugu',
                      hi: 'Hindi',
                    }[profile.preferredLanguage] || 'English'}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs text-[#687B77]">
                    Work affiliation
                  </dt>
                  <dd className="mt-1 font-medium">
                    {profile.affiliation || 'Not provided'}
                  </dd>
                </div>
              </dl>
            </section>

            {/* TRADE AND SKILLS */}
            <section className="rounded-xl border border-[#E1E9E6] bg-white p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-bold">Trade & skills</h2>

                <Link
                  to="/worker/trade-skills"
                  className="text-sm font-semibold text-[#176B63]"
                >
                  Edit
                </Link>
              </div>

              <p className="mt-3 text-sm font-medium">
                {trade.primaryTradeLabel || 'Trade not selected'}
              </p>

              <div className="mt-2 flex flex-wrap gap-2">
                {selectedSkills.length ? (
                  selectedSkills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-full bg-[#E5F3F0] px-3 py-1 text-xs font-medium text-[#123B3A]"
                    >
                      {skill}
                    </span>
                  ))
                ) : (
                  <span className="text-sm text-[#687B77]">
                    No skills selected
                  </span>
                )}
              </div>
            </section>

            {/* EXPERIENCE */}
            <section className="rounded-xl border border-[#E1E9E6] bg-white p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-bold">
                  Experience & certificates
                </h2>

                <Link
                  to="/worker/experience"
                  className="text-sm font-semibold text-[#176B63]"
                >
                  Edit
                </Link>
              </div>

              <dl className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-[#687B77]">
                    Years of experience
                  </dt>

                  <dd className="mt-1 font-medium">
                    {experience.years !== undefined &&
                    experience.years !== ''
                      ? `${experience.years} years`
                      : 'Not provided'}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs text-[#687B77]">
                    Certificate title
                  </dt>

                  <dd className="mt-1 font-medium">
                    {experience.certificateTitle || 'Not provided'}
                  </dd>
                </div>

                <div className="sm:col-span-2">
                  <dt className="text-xs text-[#687B77]">
                    Selected certificate file
                  </dt>

                  <dd className="mt-1 break-all font-medium">
                    {experience.certificateFileName ||
                      'No file selected'}
                  </dd>
                </div>

                <div className="sm:col-span-2">
                  <dt className="text-xs text-[#687B77]">
                    Work summary
                  </dt>

                  <dd className="mt-1 whitespace-pre-wrap font-medium">
                    {experience.workSummary || 'Not provided'}
                  </dd>
                </div>
              </dl>
            </section>

            {/* WORKING LOCATION */}
            <section className="rounded-xl border border-[#E1E9E6] bg-white p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-bold">Working location</h2>

                <Link
                  to="/worker/location"
                  className="text-sm font-semibold text-[#176B63]"
                >
                  Edit
                </Link>
              </div>

              <dl className="mt-3 space-y-3 text-sm">
                <div>
                  <dt className="text-xs text-[#687B77]">
                    Working locality
                  </dt>

                  <dd className="mt-1 font-medium">
                    {location.workingLocality || 'Not provided'}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs text-[#687B77]">
                    Permanent address
                  </dt>

                  <dd className="mt-1 font-medium">
                    {location.permanentAddress
                      ? 'Provided · private information'
                      : 'Not provided'}
                  </dd>
                </div>
              </dl>
            </section>

            {/* IDENTITY AND SUPPORTING DOCUMENTS */}
            <section className="rounded-xl border border-[#E1E9E6] bg-white p-5">

              <div className="flex items-center justify-between">
                <h2 className="font-bold">
                  Identity & supporting documents
                </h2>

                <Link
                  to="/worker/documents"
                  className="text-sm font-semibold text-[#176B63]"
                >
                  Edit
                </Link>
              </div>

              <dl className="mt-4 space-y-4 text-sm">

                <div>
                  <dt className="text-xs text-[#687B77]">
                    Identity document
                  </dt>

                  <dd className="mt-1 break-all font-medium">
                    {identityFileName}
                  </dd>

                  <dd className="mt-1 text-xs font-semibold">
                    {identityUploaded
                      ? 'Uploaded successfully'
                      : 'Not uploaded yet'}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs text-[#687B77]">
                    Supporting certificate
                  </dt>

                  <dd className="mt-1 break-all font-medium">
                    {certificateFileName}
                  </dd>

                  <dd className="mt-1 text-xs font-semibold">
                    {certificateUploaded
                      ? 'Uploaded successfully'
                      : certificateSelected
                        ? 'Selected · upload pending'
                        : 'Optional · not selected'}
                  </dd>
                </div>

              </dl>

              <div className="mt-4 rounded-lg border border-[#E1E9E6] bg-[#F8FAF9] p-3">
                <p className="text-xs leading-5 text-[#425653]">
                  Your selected documents will be uploaded securely
                  after your worker profile is created. The required
                  identity document must be uploaded before you can
                  submit your application.
                </p>
              </div>

            </section>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <div className="mt-6 rounded-lg border border-[#F0D9A6] bg-[#FFF4D6] p-4 text-xs leading-5 text-[#765B2D]">
            Your application details and consent preferences will be
            saved as a draft. This does not submit your application,
            perform verification checks, approve your application,
            or issue a WORKCRED Pass.
          </div>

          <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
            <Link
              to="/worker/documents"
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[#E1E9E6] px-5 text-sm font-semibold"
            >
              Back
            </Link>

            <button
              type="button"
              disabled={saving || uploadingDocuments}
              onClick={handleSaveDraft}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#176B63] px-6 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving
                ? 'Saving draft…'
                : uploadingDocuments
                  ? 'Uploading documents…'
                  : 'Save Draft to WORKCRED'}

              <ArrowRight size={17} />
            </button>
          </div>

        </div>
      </main>

      <PageFooter />
    </div>
  )
}


// ============================================
// APPLICATION ROUTES
// ============================================

function RouteLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-screen items-center justify-center bg-[#F7FAF9] text-sm font-medium text-[#425653]"
    >
      Loading WORKCRED workspace...
    </div>
  )
}

function AppRoutes() {
  return (
    <Suspense fallback={<RouteLoadingFallback />}>
      <Routes>
      <Route path="/" element={<WelcomePage />} />
      <Route path="/worker/auth" element={<MobileOtpPage />} />
      <Route path="/worker/consent" element={<ConsentPlaceholder />} />
      <Route path="/worker/identity" element={<IdentityPlaceholder />} />
      <Route path="/worker/profile" element={<BasicProfilePage />} />
      <Route path="/worker/trade-skills" element={<TradeSkillsPage />} />
      <Route path="/worker/experience" element={<ExperiencePlaceholder />} />
      <Route path="/worker/location" element={<WorkingLocationPage />} />
      <Route path="/worker/documents" element={<DocumentUploadPlaceholder />} />
      <Route path="/worker/review" element={<ReviewApplicationPage />} />
      <Route path="/worker/dashboard" element={<Dashboard />} />
      <Route path="/worker/account/profile" element={<ProfessionalProfile />} />
      <Route path="/worker/action-needed" element={<ActionNeeded />} />
      <Route path="/worker/pass" element={<WorkcredPass />} />
      <Route path="/worker/portfolio" element={<WorkPortfolio />} />
      <Route path="/verify" element={<PublicVerify />} />
      <Route path="/verify/:passId" element={<PublicVerify />} />
      <Route path="/attest-work/:challengeToken" element={<WorkAttestation />} />
      <Route path="/agency/login" element={<AgencyLogin />} />
      <Route path="/agency/portal" element={<AgencyPortal />} />
      <Route path="/verifier/login" element={<VerifierLogin />} />
      <Route path="/verifier/portal" element={<VerifierPortal />} />
      <Route path="/admin/login" element={<AdminLogin />} />
      {/* Protected Admin Operations Console */}
<Route element={<AdminProtectedRoute />}>
  <Route path="/admin" element={<AdminLayout />}>
    <Route index element={<Navigate to="overview" replace />} />
    <Route path="overview" element={<AdminOverview />} />
    <Route path="providers" element={<ProviderDirectory />} />
    <Route path="providers/:id" element={<ProviderDetails />} />
    <Route path="audit-logs" element={<AuditLogs />} />
    <Route path="review-queue" element={<ReviewQueue />} />
    <Route path="bulk-onboarding" element={<AdminBulkOnboarding />} />
  </Route>
</Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  )
}

// ============================================
// ROOT APPLICATION
// ============================================

function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )
}

export default App