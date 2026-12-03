import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CalendarClock } from 'lucide-react'
import type { HomeworkItem } from '@schoolconnect/shared'
import { api } from '../lib/api'
import { useChild } from '../lib/child'
import { useAsync } from '../lib/useAsync'
import { formatDate, relativeDate } from '../lib/format'
import { Badge, Card, EmptyState, ErrorNote, PageHeader, Spinner } from '../components/ui'
import { AcademicTabs } from '../components/AcademicTabs'
import { HomeworkBadge } from '../components/badges'

interface Subject {
  id: string
  name: string
}

export function Homework() {
  const { childId } = useChild()
  const [subjectId, setSubjectId] = useState<string>('')

  const base: Record<string, string> = childId ? { studentId: childId } : {}
  const { data: subjectData } = useAsync(
    () => api<{ subjects: Subject[] }>(`/subjects?${new URLSearchParams(base).toString()}`),
    [childId],
  )
  const homeworkQuery = new URLSearchParams(base)
  if (subjectId) homeworkQuery.set('subjectId', subjectId)
  const { data, error, loading } = useAsync(
    () => api<{ homework: HomeworkItem[] }>(`/homework?${homeworkQuery.toString()}`),
    [childId, subjectId],
  )

  return (
    <div>
      <PageHeader title="Homework" subtitle="Everything assigned to your class, newest deadlines first." />
      <AcademicTabs />

      <div className="mb-4 flex flex-wrap gap-2">
        <FilterChip active={subjectId === ''} onClick={() => setSubjectId('')}>
          All subjects
        </FilterChip>
        {(subjectData?.subjects ?? []).map((subject) => (
          <FilterChip key={subject.id} active={subjectId === subject.id} onClick={() => setSubjectId(subject.id)}>
            {subject.name}
          </FilterChip>
        ))}
      </div>

      {error && <ErrorNote>{error}</ErrorNote>}
      {loading && !data && <Spinner />}

      {data && data.homework.length === 0 && (
        <EmptyState
          title="No homework here"
          hint="Nothing has been assigned for this subject yet."
          icon={<CalendarClock className="size-6" />}
        />
      )}

      <ul className="space-y-3">
        {(data?.homework ?? []).map((item) => (
          <li key={item.id}>
            <Link to={`/homework/${item.id}`} className="block">
              <Card className="transition-colors hover:border-brandstrong/50">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted">{item.subject}</p>
                    <h2 className="mt-0.5 text-base font-semibold text-fg">{item.title}</h2>
                    <p className="mt-1 line-clamp-2 text-sm text-muted">{item.description}</p>
                  </div>
                  <HomeworkBadge status={item.status} />
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-muted">
                  <span className="inline-flex items-center gap-1">
                    <CalendarClock className="size-3.5" aria-hidden />
                    Due {formatDate(item.dueDate)} ({relativeDate(item.dueDate)})
                  </span>
                  <span>Set by {item.teacher}</span>
                  <span className="ml-auto inline-flex items-center gap-1 font-semibold text-brandstrong">
                    Details <ArrowRight className="size-3.5" aria-hidden />
                  </span>
                </div>
              </Card>
            </Link>
          </li>
        ))}
      </ul>

      {data && data.homework.length > 0 && (
        <p className="mt-4 text-xs text-muted">
          <Badge tone="warning">pending</Badge> work is due in the future,{' '}
          <Badge tone="danger">overdue</Badge> means the due date has passed.
        </p>
      )}
    </div>
  )
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
        active
          ? 'border-brandstrong bg-brandsoft text-brandstrong'
          : 'border-border bg-surface text-muted hover:text-fg'
      }`}
    >
      {children}
    </button>
  )
}
