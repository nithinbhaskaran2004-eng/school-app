import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, GraduationCap, MailCheck } from 'lucide-react'
import { api } from '../lib/api'
import { Button, Card, ErrorNote, Field, Input } from '../components/ui'

export function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    if (!email.trim()) {
      setError('Enter the email you use for SchoolConnect.')
      return
    }
    setBusy(true)
    try {
      await api('/auth/forgot-password', { method: 'POST', body: { email } })
      setSent(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send the request.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-brand text-brandfg">
            <GraduationCap className="size-6" aria-hidden />
          </span>
          <span className="text-lg font-bold text-fg">SchoolConnect</span>
        </div>

        {sent ? (
          <Card>
            <div className="mb-3 flex size-11 items-center justify-center rounded-full bg-successsoft text-success">
              <MailCheck className="size-6" aria-hidden />
            </div>
            <h1 className="text-xl font-bold text-fg">Request received</h1>
            <p className="mt-2 text-sm text-muted">
              If <span className="font-medium text-fg">{email}</span> is registered, the school office has been
              notified and will help you reset your password. Please contact the office if you need access
              urgently.
            </p>
            <Link
              to="/signin"
              className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-brandstrong hover:underline"
            >
              <ArrowLeft className="size-4" aria-hidden />
              Back to sign in
            </Link>
          </Card>
        ) : (
          <>
            <h1 className="text-2xl font-bold text-fg">Reset your password</h1>
            <p className="mt-1 text-sm text-muted">
              Enter your email address and the school office will help you get back in.
            </p>
            <Card className="mt-6">
              <form onSubmit={submit} className="space-y-4" noValidate>
                {error && <ErrorNote>{error}</ErrorNote>}
                <Field label="Email address" htmlFor="email">
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@schoolconnect.test"
                  />
                </Field>
                <Button type="submit" className="w-full" loading={busy}>
                  Send reset request
                </Button>
              </form>
              <Link
                to="/signin"
                className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-brandstrong hover:underline"
              >
                <ArrowLeft className="size-4" aria-hidden />
                Back to sign in
              </Link>
            </Card>
          </>
        )}
      </div>
    </div>
  )
}
