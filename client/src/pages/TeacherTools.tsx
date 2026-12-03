import { useEffect, useState } from 'react'
import { BookOpen, Check, ClipboardCheck, GraduationCap, NotebookPen, Save } from 'lucide-react'
import type { AttendanceStatus, SubjectSummary } from '@schoolconnect/shared'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useAsync } from '../lib/useAsync'
import { formatDate, todayISO } from '../lib/format'
import { classLabel } from '../lib/school'
import { Badge, Button, Card, ErrorNote, Field, Input, PageHeader, Select, Spinner, Textarea } from '../components/ui'

type ClassRow = { id: string; name: string; section: string; students: number; classTeacher: string | null }

type Tab = 'attendance' | 'homework' | 'marks' | 'notes'

const TABS: { value: Tab; label: string }[] = [
  { value: 'attendance', label: 'Attendance' },
  { value: 'homework', label: 'Homework' },
  { value: 'marks', label: 'Marks' },
  { value: 'notes', label: 'Notes' },
]

export function TeacherTools() {
  const { user } = useAuth()
  const [tab, setTab] = useState<Tab>('attendance')
  const classes = useAsync(() => api<{ classes: ClassRow[] }>('/classes'), [])
  const [classId, setClassId] = useState('')

  useEffect(() => {
    if (!classId && classes.data?.classes.length) setClassId(classes.data.classes[0].id)
  }, [classes.data, classId])

  if (!user) return null
  if (user.role !== 'teacher' && user.role !== 'admin') {
    return (
      <Card>
        <h1 className="text-lg font-semibold text-fg">Staff only</h1>
        <p className="mt-1 text-sm text-muted">This area is for teachers and administrators.</p>
      </Card>
    )
  }

  const classRows = classes.data?.classes ?? []
  const selected = classRows.find((c) => c.id === classId)

  return (
    <div>
      <PageHeader title="Teacher tools" subtitle="Quick data entry for your classes." />

      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => setTab(item.value)}
            aria-pressed={tab === item.value}
            className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
              tab === item.value
                ? 'border-brandstrong bg-brandsoft text-brandstrong'
                : 'border-border bg-surface text-muted hover:text-fg'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {classes.error && <ErrorNote>{classes.error}</ErrorNote>}
      {classes.loading && !classes.data && <Spinner />}

      {classRows.length === 0 && !classes.loading && (
        <p className="text-sm text-muted">You have no classes assigned yet. Ask an administrator to set one up.</p>
      )}

      {classRows.length > 0 && (
        <>
          <div className="mb-4 max-w-xs">
            <Field label="Class" htmlFor="tool-class">
              <Select id="tool-class" value={classId} onChange={(e) => setClassId(e.target.value)}>
                {classRows.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {classLabel(cls.name, cls.section)} ({cls.students})
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          {selected && (
            <div>
              {tab === 'attendance' && <AttendancePanel classId={classId} />}
              {tab === 'homework' && <HomeworkPanel classId={classId} />}
              {tab === 'marks' && <MarksPanel classId={classId} />}
              {tab === 'notes' && <NotesPanel classId={classId} />}
            </div>
          )}
        </>
      )}
    </div>
  )
}

function useSubjects(classId: string) {
  return useAsync(
    () =>
      classId
        ? api<{ subjects: SubjectSummary[] }>(`/subjects?classId=${encodeURIComponent(classId)}`)
        : Promise.resolve({ subjects: [] }),
    [classId],
  )
}

/* ------------------------------- attendance ------------------------------- */

type RosterStudent = { id: string; name: string; rollNo: string; status: AttendanceStatus | null }

const STATUSES: { value: AttendanceStatus; label: string }[] = [
  { value: 'present', label: 'Present' },
  { value: 'late', label: 'Late' },
  { value: 'absent', label: 'Absent' },
  { value: 'leave', label: 'Leave' },
]

function AttendancePanel({ classId }: { classId: string }) {
  const [date, setDate] = useState(todayISO())
  const roster = useAsync(
    () =>
      api<{ students: RosterStudent[] }>(
        `/attendance/class?classId=${encodeURIComponent(classId)}&date=${date}`,
      ),
    [classId, date],
  )
  const [statuses, setStatuses] = useState<Record<string, AttendanceStatus>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    const next: Record<string, AttendanceStatus> = {}
    for (const student of roster.data?.students ?? []) next[student.id] = student.status ?? 'present'
    setStatuses(next)
    setSaved(false)
  }, [roster.data])

  const save = async () => {
    setBusy(true)
    setError(null)
    setSaved(false)
    try {
      await api('/attendance', {
        method: 'POST',
        body: {
          classId,
          date,
          records: Object.entries(statuses).map(([studentId, status]) => ({ studentId, status })),
        },
      })
      setSaved(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save attendance.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="inline-flex items-center gap-2 text-base font-semibold text-fg">
            <ClipboardCheck className="size-4 text-muted" aria-hidden /> Daily attendance
          </h2>
          <p className="text-sm text-muted">Tap a status for each student, then save.</p>
        </div>
        <div className="w-44">
          <Field label="Date" htmlFor="att-date">
            <Input id="att-date" type="date" max={todayISO()} value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
      </div>

      {roster.error && <ErrorNote>{roster.error}</ErrorNote>}
      {roster.loading && !roster.data && <Spinner />}

      {roster.data && roster.data.students.length === 0 && (
        <p className="text-sm text-muted">No students in this class yet.</p>
      )}

      <ul className="divide-y divide-border">
        {(roster.data?.students ?? []).map((student) => (
          <li key={student.id} className="py-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-medium text-fg">
                  {student.name} <span className="font-normal text-muted">· Roll {student.rollNo}</span>
                </p>
                {student.status && <p className="text-xs text-muted">Already marked {student.status}</p>}
              </div>
              <div className="flex flex-wrap gap-1">
                {STATUSES.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setStatuses((s) => ({ ...s, [student.id]: option.value }))}
                    aria-pressed={statuses[student.id] === option.value}
                    className={`min-h-9 rounded-lg border px-2.5 text-xs font-semibold ${
                      statuses[student.id] === option.value
                        ? 'border-brandstrong bg-brandsoft text-brandstrong'
                        : 'border-border text-muted hover:text-fg'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          </li>
        ))}
      </ul>

      {error && <div className="mt-3"><ErrorNote>{error}</ErrorNote></div>}
      {saved && (
        <p className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-success">
          <Check className="size-4" aria-hidden /> Attendance saved for {formatDate(date)}.
        </p>
      )}

      {(roster.data?.students.length ?? 0) > 0 && (
        <Button className="mt-4" onClick={save} loading={busy}>
          <Save className="size-4" aria-hidden /> Save attendance
        </Button>
      )}
    </Card>
  )
}

/* -------------------------------- homework -------------------------------- */

interface TeacherHomework {
  id: string
  title: string
  subject: string
  className: string
  section: string
  dueDate: string
  submitted: number
  total: number
}

function HomeworkPanel({ classId }: { classId: string }) {
  const subjects = useSubjects(classId)
  const list = useAsync(() => api<{ homework: TeacherHomework[] }>('/homework/mine'), [])
  const [form, setForm] = useState({ subjectId: '', title: '', description: '', dueDate: todayISO() })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  useEffect(() => {
    setForm((f) => ({ ...f, subjectId: '' }))
  }, [classId])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setDone(false)
    try {
      await api('/homework', { method: 'POST', body: { classId, ...form } })
      setForm({ subjectId: '', title: '', description: '', dueDate: todayISO() })
      setDone(true)
      list.reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add the homework.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <h2 className="inline-flex items-center gap-2 text-base font-semibold text-fg">
          <BookOpen className="size-4 text-muted" aria-hidden /> New homework
        </h2>
        <form className="mt-3 space-y-3" onSubmit={submit}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Subject" htmlFor="hw-subject">
              <Select
                id="hw-subject"
                value={form.subjectId}
                onChange={(e) => setForm({ ...form, subjectId: e.target.value })}
                required
              >
                <option value="">Choose a subject…</option>
                {(subjects.data?.subjects ?? []).map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Due date" htmlFor="hw-due">
              <Input
                id="hw-due"
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                required
              />
            </Field>
          </div>
          <Field label="Title" htmlFor="hw-title">
            <Input
              id="hw-title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Fractions worksheet 4"
              required
              minLength={3}
              maxLength={120}
            />
          </Field>
          <Field label="Instructions" htmlFor="hw-desc">
            <Textarea
              id="hw-desc"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="What should students do?"
              maxLength={2000}
            />
          </Field>
          {error && <ErrorNote>{error}</ErrorNote>}
          {done && <p className="text-sm font-medium text-success">Homework added for this class.</p>}
          <Button type="submit" loading={busy}>
            Add homework
          </Button>
        </form>
      </Card>

      <Card>
        <h2 className="text-base font-semibold text-fg">Recently set</h2>
        {list.error && <div className="mt-2"><ErrorNote>{list.error}</ErrorNote></div>}
        {list.data && list.data.homework.length === 0 && <p className="mt-2 text-sm text-muted">Nothing set yet.</p>}
        <ul className="mt-2 divide-y divide-border">
          {(list.data?.homework ?? []).slice(0, 10).map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-fg">{item.title}</p>
                <p className="text-xs text-muted">
                  {classLabel(item.className, item.section)} · {item.subject} · due {formatDate(item.dueDate)}
                </p>
              </div>
              <Badge tone="neutral">
                {item.submitted}/{item.total} submitted
              </Badge>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}

/* ---------------------------------- marks --------------------------------- */

function MarksPanel({ classId }: { classId: string }) {
  const subjects = useSubjects(classId)
  const roster = useAsync(
    () => api<{ students: RosterStudent[] }>(`/attendance/class?classId=${encodeURIComponent(classId)}&date=${todayISO()}`),
    [classId],
  )
  const [form, setForm] = useState({
    studentId: '',
    subjectId: '',
    title: '',
    type: 'test' as 'test' | 'quiz',
    score: '',
    total: '',
    date: todayISO(),
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setDone(false)
    try {
      await api('/marks', {
        method: 'POST',
        body: {
          studentId: form.studentId,
          subjectId: form.subjectId,
          title: form.title,
          type: form.type,
          score: Number(form.score),
          total: Number(form.total),
          date: form.date,
        },
      })
      setForm({ ...form, title: '', score: '', total: '' })
      setDone(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the mark.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <h2 className="inline-flex items-center gap-2 text-base font-semibold text-fg">
        <GraduationCap className="size-4 text-muted" aria-hidden /> Enter a mark
      </h2>
      <form className="mt-3 space-y-3" onSubmit={submit}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Student" htmlFor="mark-student">
            <Select
              id="mark-student"
              value={form.studentId}
              onChange={(e) => setForm({ ...form, studentId: e.target.value })}
              required
            >
              <option value="">Choose a student…</option>
              {(roster.data?.students ?? []).map((student) => (
                <option key={student.id} value={student.id}>
                  {student.name} (Roll {student.rollNo})
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Subject" htmlFor="mark-subject">
            <Select
              id="mark-subject"
              value={form.subjectId}
              onChange={(e) => setForm({ ...form, subjectId: e.target.value })}
              required
            >
              <option value="">Choose a subject…</option>
              {(subjects.data?.subjects ?? []).map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Assessment name" htmlFor="mark-title">
          <Input
            id="mark-title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g. Unit test 2"
            required
            minLength={2}
            maxLength={120}
          />
        </Field>
        <div className="grid gap-3 sm:grid-cols-4">
          <Field label="Type" htmlFor="mark-type">
            <Select
              id="mark-type"
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value === 'quiz' ? 'quiz' : 'test' })}
            >
              <option value="test">Test</option>
              <option value="quiz">Quiz</option>
            </Select>
          </Field>
          <Field label="Score" htmlFor="mark-score">
            <Input
              id="mark-score"
              type="number"
              min={0}
              step={0.5}
              value={form.score}
              onChange={(e) => setForm({ ...form, score: e.target.value })}
              required
            />
          </Field>
          <Field label="Out of" htmlFor="mark-total">
            <Input
              id="mark-total"
              type="number"
              min={1}
              step={0.5}
              value={form.total}
              onChange={(e) => setForm({ ...form, total: e.target.value })}
              required
            />
          </Field>
          <Field label="Date" htmlFor="mark-date">
            <Input
              id="mark-date"
              type="date"
              max={todayISO()}
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              required
            />
          </Field>
        </div>
        {error && <ErrorNote>{error}</ErrorNote>}
        {done && <p className="text-sm font-medium text-success">Mark saved. It is visible to the student and parent.</p>}
        <Button type="submit" loading={busy}>
          Save mark
        </Button>
      </form>
    </Card>
  )
}

/* ---------------------------------- notes --------------------------------- */

function NotesPanel({ classId }: { classId: string }) {
  const subjects = useSubjects(classId)
  const [form, setForm] = useState({ subjectId: '', title: '', body: '', resourceUrl: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setDone(false)
    try {
      await api('/notes', { method: 'POST', body: { classId, ...form } })
      setForm({ subjectId: '', title: '', body: '', resourceUrl: '' })
      setDone(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not post the note.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <h2 className="inline-flex items-center gap-2 text-base font-semibold text-fg">
        <NotebookPen className="size-4 text-muted" aria-hidden /> Share a study note
      </h2>
      <form className="mt-3 space-y-3" onSubmit={submit}>
        <Field label="Subject" htmlFor="note-subject">
          <Select
            id="note-subject"
            value={form.subjectId}
            onChange={(e) => setForm({ ...form, subjectId: e.target.value })}
            required
          >
            <option value="">Choose a subject…</option>
            {(subjects.data?.subjects ?? []).map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Title" htmlFor="note-title">
          <Input
            id="note-title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            required
            minLength={3}
            maxLength={140}
          />
        </Field>
        <Field label="Note" htmlFor="note-body">
          <Textarea
            id="note-body"
            value={form.body}
            onChange={(e) => setForm({ ...form, body: e.target.value })}
            className="min-h-32"
            required
            maxLength={5000}
          />
        </Field>
        <Field label="Optional link" htmlFor="note-url" hint="Only https links are useful to families.">
          <Input
            id="note-url"
            type="url"
            value={form.resourceUrl}
            onChange={(e) => setForm({ ...form, resourceUrl: e.target.value })}
            placeholder="https://…"
          />
        </Field>
        {error && <ErrorNote>{error}</ErrorNote>}
        {done && <p className="text-sm font-medium text-success">Note shared with the class.</p>}
        <Button type="submit" loading={busy}>
          Post note
        </Button>
      </form>
    </Card>
  )
}
