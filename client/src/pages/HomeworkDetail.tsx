import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, CalendarClock, CheckCircle2 } from 'lucide-react'
import type { HomeworkItem } from '@schoolconnect/shared'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useChild } from '../lib/child'
import { useAsync } from '../lib/useAsync'
import { formatDate, relativeDate } from '../lib/format'
import { Badge, Button, Card, ErrorNote, PageHeader, Spinner } from '../components/ui'
import { HomeworkBadge } from '../components/badges'

export function HomeworkDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const { childId } = useChild()
  const [busy, setBusy] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const query = childId ? `?studentId=${childId}` : ''
  const { data, error, loading, reload } = useAsync(
    () => api<{ homework: HomeworkItem }>(`/homework/${id}${query}`),
    [id, childId],
  )

  const submit = async () => {
    setBusy(true)
    setSubmitError(null)
    try {
      await api(`/homework/${id}/submit`, { method: 'POST', body: {} })
      reload()
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Could not submit.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <Link to="/homework" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-brandstrong hover:underline">
        <ArrowLeft className="size-4" aria-hidden /> Back to homework
      </Link>
      <PageHeader title="Homework details" />

      {error && <ErrorNote>{error}</ErrorNote>}
      {loading && !data && <Spinner />}

      {data && (
        <Card>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">{data.homework.subject}</p>
              <h2 className="mt-1 text-xl font-bold text-fg">{data.homework.title}</h2>
            </div>
            <HomeworkBadge status={data.homework.status} />
          </div>

          <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-fg">{data.homework.description}</p>

          <dl className="mt-5 grid gap-3 border-t border-border pt-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted">Due date</dt>
              <dd className="mt-0.5 font-medium text-fg">
                {formatDate(data.homework.dueDate)}{' '}
                <span className="font-normal text-muted">({relativeDate(data.homework.dueDate)})</span>
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted">Set by</dt>
              <dd className="mt-0.5 font-medium text-fg">{data.homework.teacher}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted">Submitted</dt>
              <dd className="mt-0.5 font-medium text-fg">
                {data.homework.submittedAt ? formatDate(data.homework.submittedAt.slice(0, 10)) : 'Not yet'}
              </dd>
            </div>
          </dl>

          {submitError && <div className="mt-4"><ErrorNote>{submitError}</ErrorNote></div>}

          {user?.role === 'student' && data.homework.status !== 'submitted' && (
            <Button className="mt-5" onClick={submit} loading={busy}>
              <CheckCircle2 className="size-4" aria-hidden /> Mark as submitted
            </Button>
          )}
          {data.homework.status === 'submitted' && (
            <p className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-success">
              <CheckCircle2 className="size-4" aria-hidden /> You have marked this as submitted.
            </p>
          )}
          {user?.role === 'parent' && data.homework.status !== 'submitted' && (
            <p className="mt-5 flex items-center gap-2 text-xs text-muted">
              <CalendarClock className="size-4" aria-hidden /> Your child can mark this submitted from their own
              login.
            </p>
          )}
          {user?.role === 'parent' && data.homework.status === 'submitted' && (
            <Badge tone="success" className="mt-5">Submitted by your child</Badge>
          )}
        </Card>
      )}
    </div>
  )
}
