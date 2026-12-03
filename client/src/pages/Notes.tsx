import { useState } from 'react'
import { ExternalLink, NotebookPen } from 'lucide-react'
import type { NoteItem } from '@schoolconnect/shared'
import { api } from '../lib/api'
import { useChild } from '../lib/child'
import { useAsync } from '../lib/useAsync'
import { formatDate } from '../lib/format'
import { Card, EmptyState, ErrorNote, PageHeader, Spinner } from '../components/ui'
import { AcademicTabs } from '../components/AcademicTabs'

interface Subject {
  id: string
  name: string
}

export function Notes() {
  const { childId } = useChild()
  const [subjectId, setSubjectId] = useState('')
  const base = new URLSearchParams(childId ? { studentId: childId } : {})
  const notesQuery = new URLSearchParams(base)
  if (subjectId) notesQuery.set('subjectId', subjectId)

  const { data, error, loading } = useAsync(
    () => api<{ notes: NoteItem[] }>(`/notes?${notesQuery.toString()}`),
    [childId, subjectId],
  )
  const { data: subjectData } = useAsync(
    () => api<{ subjects: Subject[] }>(`/subjects?${base.toString()}`),
    [childId],
  )

  return (
    <div>
      <PageHeader title="Notes" subtitle="Study notes and resources shared by your teachers." />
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

      {data && data.notes.length === 0 && (
        <EmptyState
          title="No notes yet"
          hint="Notes appear here when a teacher posts them."
          icon={<NotebookPen className="size-6" />}
        />
      )}

      <div className="space-y-3">
        {(data?.notes ?? []).map((note) => (
          <Card key={note.id}>
            <details className="group">
              <summary className="cursor-pointer list-none">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted">{note.subject}</p>
                    <h2 className="mt-0.5 font-semibold text-fg group-open:text-brandstrong">{note.title}</h2>
                    <p className="text-xs text-muted">
                      {note.teacher} · {formatDate(note.createdAt.slice(0, 10))}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-brandstrong group-open:hidden">Read</span>
                </div>
              </summary>
              <p className="mt-3 whitespace-pre-line border-t border-border pt-3 text-sm leading-relaxed text-fg">
                {note.body}
              </p>
              {note.resourceUrl && (
                <a
                  href={note.resourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brandstrong hover:underline"
                >
                  Open resource <ExternalLink className="size-3.5" aria-hidden />
                </a>
              )}
            </details>
          </Card>
        ))}
      </div>
    </div>
  )
}
