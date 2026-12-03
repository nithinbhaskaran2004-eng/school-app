import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, GraduationCap, LockKeyhole, Mail } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { Button, Card, ErrorNote, Field, Input } from '../components/ui'

const DEMO_ACCOUNTS = [
  { label: 'Student', email: 'aarav.sharma@schoolconnect.test', password: 'Student@123' },
  { label: 'Parent', email: 'priya.sharma@schoolconnect.test', password: 'Parent@123' },
  { label: 'Teacher', email: 'meera.rao@schoolconnect.test', password: 'Teacher@123' },
  { label: 'Admin', email: 'admin@schoolconnect.test', password: 'Admin@123' },
]

export function SignIn() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    if (!email.trim() || !password) {
      setError('Enter your email and password.')
      return
    }
    setBusy(true)
    try {
      await signIn(email, password)
      navigate(from, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign you in.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      {/* Brand panel */}
      <div className="hidden flex-col justify-between bg-brand p-10 text-brandfg lg:flex">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-xl bg-brandfg/15">
            <GraduationCap className="size-7" aria-hidden />
          </span>
          <span className="text-xl font-bold">SchoolConnect</span>
        </div>
        <div className="max-w-md">
          <h1 className="text-4xl font-bold leading-tight">
            Everything your family needs for school, in one place.
          </h1>
          <p className="mt-4 text-base opacity-90">
            Attendance, homework, marks, notices and messages with teachers — for students, parents and staff.
          </p>
          <ul className="mt-8 space-y-3 text-sm font-medium opacity-95">
            <li>• Track attendance and marks at a glance</li>
            <li>• Never miss a due date or a school notice</li>
            <li>• Book meetings and chat with teachers</li>
            <li>• Printable student and parent ID cards</li>
          </ul>
        </div>
        <p className="text-xs opacity-70">Brightwood International School · Pune</p>
      </div>

      {/* Form */}
      <div className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand text-brandfg">
              <GraduationCap className="size-6" aria-hidden />
            </span>
            <span className="text-lg font-bold text-fg">SchoolConnect</span>
          </div>
          <h2 className="text-2xl font-bold text-fg">Welcome back</h2>
          <p className="mt-1 text-sm text-muted">
            Sign in to see your attendance, homework, marks and school updates.
          </p>

          <Card className="mt-6">
            <form onSubmit={submit} className="space-y-4" noValidate>
              {error && <ErrorNote>{error}</ErrorNote>}
              <Field label="Email address" htmlFor="email">
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-3 size-4 text-muted" aria-hidden />
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@schoolconnect.test"
                    className="pl-9"
                  />
                </div>
              </Field>
              <Field label="Password" htmlFor="password">
                <div className="relative">
                  <LockKeyhole className="pointer-events-none absolute left-3 top-3 size-4 text-muted" aria-hidden />
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Your password"
                    className="pl-9 pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute right-1.5 top-1.5 rounded-lg p-2 text-muted hover:text-fg"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </Field>
              <div className="flex justify-end">
                <Link to="/forgot-password" className="text-sm font-semibold text-brandstrong hover:underline">
                  Forgot password?
                </Link>
              </div>
              <Button type="submit" className="w-full" loading={busy}>
                Sign in
              </Button>
            </form>
          </Card>

          <div className="mt-6 rounded-2xl border border-border bg-surface p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Demo accounts</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  onClick={() => {
                    setEmail(account.email)
                    setPassword(account.password)
                    setError(null)
                  }}
                  className="rounded-xl border border-border px-3 py-2 text-left text-xs hover:bg-surface2"
                >
                  <span className="block font-semibold text-fg">{account.label}</span>
                  <span className="block truncate text-muted">{account.email}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
