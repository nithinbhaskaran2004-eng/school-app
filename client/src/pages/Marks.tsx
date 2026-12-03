import { useState } from 'react'
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { MarkItem, SubjectProgress } from '@schoolconnect/shared'
import { api } from '../lib/api'
import { useChild } from '../lib/child'
import { useAsync } from '../lib/useAsync'
import { formatDate } from '../lib/format'
import { Badge, Card, EmptyState, ErrorNote, PageHeader, Spinner, StatTile } from '../components/ui'
import { AcademicTabs } from '../components/AcademicTabs'

interface Subject {
  id: string
  name: string
}

export function Marks() {
  const { childId } = useChild()
  const [subjectId, setSubjectId] = useState('')
  const base = new URLSearchParams(childId ? { studentId: childId } : {})
  const marksQuery = new URLSearchParams(base)
  if (subjectId) marksQuery.set('subjectId', subjectId)

  const { data, error, loading } = useAsync(
    () => api<{ marks: MarkItem[]; progress: SubjectProgress[] }>(`/marks?${marksQuery.toString()}`),
    [childId, subjectId],
  )
  const { data: subjectData } = useAsync(
    () => api<{ subjects: Subject[] }>(`/subjects?${base.toString()}`),
    [childId],
  )

  const allMarks = data?.marks ?? []
  const average =
    allMarks.length === 0
      ? 0
      : Math.round((allMarks.reduce((sum, mark) => sum + mark.percentage, 0) / allMarks.length) * 10) / 10
  const best = allMarks.reduce<MarkItem | null>((top, mark) => (!top || mark.percentage > top.percentage ? mark : top), null)

  return (
    <div>
      <PageHeader title="Marks" subtitle="Test and quiz results, with progress by subject." />
      <AcademicTabs />

      <div className="mb-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSubjectId('')}
          aria-pressed={subjectId === ''}
          className={`rounded-full border px-3 py-1.5 text-sm font-medium ${
            subjectId === '' ? 'border-brandstrong bg-brandsoft text-brandstrong' : 'border-border bg-surface text-muted'
          }`}
        >
          All subjects
        </button>
        {(subjectData?.subjects ?? []).map((subject) => (
          <button
            key={subject.id}
            type="button"
            onClick={() => setSubjectId(subject.id)}
            aria-pressed={subjectId === subject.id}
            className={`rounded-full border px-3 py-1.5 text-sm font-medium ${
              subjectId === subject.id
                ? 'border-brandstrong bg-brandsoft text-brandstrong'
                : 'border-border bg-surface text-muted'
            }`}
          >
            {subject.name}
          </button>
        ))}
      </div>

      {error && <ErrorNote>{error}</ErrorNote>}
      {loading && !data && <Spinner />}

      {data && (
        <>
          <div className="mb-4 grid grid-cols-3 gap-3">
            <StatTile label="Average" value={`${average}%`} />
            <StatTile label="Assessments" value={allMarks.length} />
            <StatTile label="Best result" value={best ? `${best.percentage}%` : '—'} hint={best?.subject} />
          </div>

          {allMarks.length === 0 ? (
            <EmptyState title="No marks yet" hint="Results appear here once a teacher enters them." />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {(data.progress ?? []).map((series) => (
                <Card key={series.subjectId}>
                  <div className="mb-2 flex items-center justify-between">
                    <h2 className="font-semibold text-fg">{series.subject}</h2>
                    <Badge tone={series.average >= 60 ? 'success' : series.average >= 40 ? 'warning' : 'danger'}>
                      {series.average}% avg
                    </Badge>
                  </div>
                  <div className="h-44">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={series.points} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                        <XAxis dataKey="label" tick={{ fill: 'var(--muted)', fontSize: 11 }} tickLine={false} />
                        <YAxis domain={[0, 100]} tick={{ fill: 'var(--muted)', fontSize: 11 }} tickLine={false} />
                        <Tooltip
                          contentStyle={{
                            background: 'var(--surface)',
                            border: '1px solid var(--border)',
                            borderRadius: 12,
                            color: 'var(--fg)',
                            fontSize: 12,
                          }}
                          formatter={(value) => [`${value}%`, 'Score']}
                        />
                        <Line
                          type="monotone"
                          dataKey="percentage"
                          stroke="var(--brand)"
                          strokeWidth={3}
                          dot={{ r: 4, fill: 'var(--brand)' }}
                          activeDot={{ r: 6 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                  <p className="mt-2 text-xs text-muted">Each point is one assessment, oldest to newest.</p>
                </Card>
              ))}
            </div>
          )}

          {allMarks.length > 0 && (
            <Card className="mt-4 overflow-x-auto">
              <h2 className="mb-3 font-semibold text-fg">All results</h2>
              <table className="w-full min-w-[520px] text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted">
                    <th className="pb-2 pr-3 font-semibold">Assessment</th>
                    <th className="pb-2 pr-3 font-semibold">Subject</th>
                    <th className="pb-2 pr-3 font-semibold">Type</th>
                    <th className="pb-2 pr-3 font-semibold">Score</th>
                    <th className="pb-2 pr-3 font-semibold">%</th>
                    <th className="pb-2 font-semibold">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {allMarks.map((mark) => (
                    <tr key={mark.id}>
                      <td className="py-2.5 pr-3 font-medium text-fg">{mark.title}</td>
                      <td className="py-2.5 pr-3 text-muted">{mark.subject}</td>
                      <td className="py-2.5 pr-3 capitalize text-muted">{mark.type}</td>
                      <td className="py-2.5 pr-3 text-fg">
                        {mark.score} / {mark.total}
                      </td>
                      <td className="py-2.5 pr-3 font-semibold text-fg">{mark.percentage}%</td>
                      <td className="py-2.5 text-muted">{formatDate(mark.date)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </>
      )}
    </div>
  )
}
