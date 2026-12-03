import { Link } from 'react-router-dom'
import { CalendarClock } from 'lucide-react'
import type { HomeworkItem } from '@schoolconnect/shared'
import { api } from '../lib/api'
import { useChild } from '../lib/child'
import { useAsync } from '../lib/useAsync'
import { formatDate, relativeDate } from '../lib/format'
import { Badge, Card, EmptyState, ErrorNote, PageHeader, Spinner } from '../components/ui'
import { AcademicTabs } from '../components/AcademicTabs'

export function Assignments() {
  const { childId } = useChild()
  const query = childId ? `?studentId=${childId}` : ''
  const { data, error, loading } = useAsync(
    () => api<{ assignments: HomeworkItem[] }>(`/homework/upcoming${query}`),
    [childId],
  )

  return (
    <div>
      <PageHeader title="Assignments" subtitle="Upcoming deadlines, soonest first." />
      <AcademicTabs />

      {error && <ErrorNote>{error}</ErrorNote>}
      {loading && !data && <Spinner />}

      {data && data.assignments.length === 0 && (
        <EmptyState
          title="No upcoming deadlines"
          hint="Everything assigned so far has been submitted."
          icon={<CalendarClock className="size-6" />}
        />
      )}

      <ol className="space-y-3">
        {(data?.assignments ?? []).map((item) => {
          const days = Math.ceil(
            (new Date(item.dueDate).getTime() - new Date(new Date().toDateString()).getTime()) / 86_400_000,
          )
          return (
            <li key={item.id}>
              <Link to={`/homework/${item.id}`}>
                <Card className="flex flex-wrap items-center gap-4 hover:border-brandstrong/50">
                  <div className="flex size-14 shrink-0 flex-col items-center justify-center rounded-xl bg-brandsoft text-brandstrong">
                    <span className="text-lg font-bold leading-none">{item.dueDate.slice(8, 10)}</span>
                    <span className="mt-0.5 text-[10px] font-semibold uppercase">
                      {formatDate(item.dueDate).split(' ')[2]}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted">{item.subject}</p>
                    <h2 className="truncate font-semibold text-fg">{item.title}</h2>
                    <p className="text-xs text-muted">
                      Due {formatDate(item.dueDate)} · {relativeDate(item.dueDate)}
                    </p>
                  </div>
                  {days <= 1 ? <Badge tone="danger">Due soon</Badge> : <Badge tone="warning">{relativeDate(item.dueDate)}</Badge>}
                </Card>
              </Link>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
