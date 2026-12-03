import { useState } from 'react'
import { ChevronDown, LifeBuoy, Send } from 'lucide-react'
import type { FaqItem, HelpRequestItem } from '@schoolconnect/shared'
import { api } from '../lib/api'
import { useAsync } from '../lib/useAsync'
import { formatDateTime } from '../lib/format'
import { SCHOOL } from '../lib/school'
import { Badge, Button, Card, ErrorNote, Field, Input, PageHeader, Spinner, Textarea } from '../components/ui'

export function Help() {
  const faqs = useAsync(() => api<{ faqs: FaqItem[] }>('/help/faqs'), [])
  const requests = useAsync(() => api<{ requests: HelpRequestItem[] }>('/help/requests'), [])

  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setFormError(null)
    setSent(false)
    try {
      await api('/help/requests', { method: 'POST', body: { subject, message } })
      setSubject('')
      setMessage('')
      setSent(true)
      requests.reload()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not send your request.')
    } finally {
      setBusy(false)
    }
  }

  const categories = [...new Set((faqs.data?.faqs ?? []).map((f) => f.category))]

  return (
    <div>
      <PageHeader title="Help center" subtitle="Answers to common questions, and a direct line to the school office." />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {faqs.error && <ErrorNote>{faqs.error}</ErrorNote>}
          {faqs.loading && !faqs.data && <Spinner />}

          {categories.map((category) => (
            <div key={category}>
              <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">{category}</h2>
              <div className="space-y-2">
                {(faqs.data?.faqs ?? [])
                  .filter((faq) => faq.category === category)
                  .map((faq) => (
                    <details key={faq.id} className="group rounded-2xl border border-border bg-surface">
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
                        <span className="text-sm font-medium text-fg">{faq.question}</span>
                        <ChevronDown className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
                      </summary>
                      <p className="border-t border-border px-4 py-3 text-sm leading-relaxed text-muted">{faq.answer}</p>
                    </details>
                  ))}
              </div>
            </div>
          ))}

          <Card>
            <h2 className="flex items-center gap-2 text-base font-semibold text-fg">
              <LifeBuoy className="size-4 text-muted" aria-hidden /> Ask the school office
            </h2>
            <p className="mt-1 text-sm text-muted">We usually reply within one working day.</p>
            <form className="mt-4 space-y-3" onSubmit={submit}>
              <Field label="Subject" htmlFor="help-subject">
                <Input
                  id="help-subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="What do you need help with?"
                  required
                  minLength={3}
                  maxLength={120}
                />
              </Field>
              <Field label="Message" htmlFor="help-message" hint="Include dates and names so we can look into it quickly.">
                <Textarea
                  id="help-message"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Tell us a little more…"
                  required
                  minLength={10}
                  maxLength={2000}
                />
              </Field>
              {formError && <ErrorNote>{formError}</ErrorNote>}
              {sent && <p className="rounded-xl bg-successsoft px-3 py-2 text-sm text-success">Request sent. The office will get back to you.</p>}
              <Button type="submit" loading={busy}>
                <Send className="size-4" aria-hidden /> Send request
              </Button>
            </form>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <h2 className="text-base font-semibold text-fg">School office</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted">Phone</dt>
                <dd className="font-medium text-fg">
                  <a href={`tel:${SCHOOL.phone.replace(/\s/g, '')}`} className="hover:underline">
                    {SCHOOL.phone}
                  </a>
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted">Email</dt>
                <dd className="break-all font-medium text-fg">
                  <a href={`mailto:${SCHOOL.email}`} className="hover:underline">
                    {SCHOOL.email}
                  </a>
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted">Address</dt>
                <dd className="font-medium text-fg">{SCHOOL.address}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted">Office hours</dt>
                <dd className="font-medium text-fg">Mon–Fri, 8:00 AM – 4:00 PM</dd>
              </div>
            </dl>
          </Card>

          <Card>
            <h2 className="text-base font-semibold text-fg">Your requests</h2>
            {requests.error && <div className="mt-2"><ErrorNote>{requests.error}</ErrorNote></div>}
            {requests.loading && !requests.data && <Spinner />}
            {requests.data && requests.data.requests.length === 0 && (
              <p className="mt-2 text-sm text-muted">You have not sent any requests yet.</p>
            )}
            <ul className="mt-3 space-y-3">
              {(requests.data?.requests ?? []).map((request) => (
                <li key={request.id} className="rounded-xl border border-border p-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-fg">{request.subject}</p>
                    <Badge tone={request.status === 'open' ? 'warning' : 'success'}>{request.status}</Badge>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-muted">{request.message}</p>
                  <p className="mt-1 text-[11px] text-muted">{formatDateTime(request.createdAt)}</p>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  )
}
