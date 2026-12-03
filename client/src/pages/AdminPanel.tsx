import { useState } from 'react'
import { CalendarPlus, Megaphone, Plus, ShieldCheck, UserPlus } from 'lucide-react'
import { NOTICE_CATEGORIES, EVENT_TYPES, type NoticeCategory, type EventType } from '@schoolconnect/shared'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useAsync } from '../lib/useAsync'
import { todayISO } from '../lib/format'
import { classLabel } from '../lib/school'
import { Badge, Button, Card, ErrorNote, Field, Input, PageHeader, Select, Spinner, Textarea } from '../components/ui'

interface AdminStudent {
  id: string
  name: string
  email: string
  className: string
  rollNo: string
  admissionNo: string
  parents: string | null
}

interface AdminParent {
  id: string
  name: string
  email: string
  phone: string
  children: string | null
}

interface AdminTeacher {
  id: string
  name: string
  email: string
  phone: string
  employeeNo: string
  subjects: string | null
}

interface AdminClass {
  id: string
  name: string
  section: string
  classTeacher: string | null
  classTeacherId: string | null
  students: number
  subjects: { id: string; name: string; code: string; teacher: string | null }[]
}

type Tab = 'students' | 'parents' | 'teachers' | 'classes' | 'notices' | 'events'

const TABS: { value: Tab; label: string }[] = [
  { value: 'students', label: 'Students' },
  { value: 'parents', label: 'Parents' },
  { value: 'teachers', label: 'Teachers' },
  { value: 'classes', label: 'Classes' },
  { value: 'notices', label: 'Notices' },
  { value: 'events', label: 'Events' },
]

export function AdminPanel() {
  const { user } = useAuth()
  const [tab, setTab] = useState<Tab>('students')

  const data = useAsync(
    () =>
      Promise.all([
        api<{ students: AdminStudent[] }>('/admin/students'),
        api<{ parents: AdminParent[] }>('/admin/parents'),
        api<{ teachers: AdminTeacher[] }>('/admin/teachers'),
        api<{ classes: AdminClass[] }>('/admin/classes'),
      ]).then(([s, p, t, c]) => ({ students: s.students, parents: p.parents, teachers: t.teachers, classes: c.classes })),
    [],
  )

  if (!user) return null
  if (user.role !== 'admin') {
    return (
      <Card>
        <h1 className="text-lg font-semibold text-fg">Administrators only</h1>
        <p className="mt-1 text-sm text-muted">You do not have access to the admin panel.</p>
      </Card>
    )
  }

  return (
    <div>
      <PageHeader title="Admin panel" subtitle="People, classes, notices and the school calendar." />

      <div className="mb-4 overflow-x-auto">
        <div className="inline-flex gap-1 rounded-xl border border-border bg-surface p-1">
          {TABS.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setTab(item.value)}
              aria-pressed={tab === item.value}
              className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold ${
                tab === item.value ? 'bg-brandsoft text-brandstrong' : 'text-muted hover:text-fg'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {data.error && <ErrorNote>{data.error}</ErrorNote>}
      {data.loading && !data.data && <Spinner />}

      {data.data && (
        <>
          {tab === 'students' && <StudentsTab data={data.data} reload={data.reload} />}
          {tab === 'parents' && <ParentsTab data={data.data} reload={data.reload} />}
          {tab === 'teachers' && <TeachersTab data={data.data} reload={data.reload} />}
          {tab === 'classes' && <ClassesTab data={data.data} reload={data.reload} />}
          {tab === 'notices' && <NoticesTab reload={data.reload} />}
          {tab === 'events' && <EventsTab classes={data.data.classes} reload={data.reload} />}
        </>
      )}
    </div>
  )
}

interface DataProps {
  data: { students: AdminStudent[]; parents: AdminParent[]; teachers: AdminTeacher[]; classes: AdminClass[] }
  reload: () => void
}

function AddToggle({ open, onClick, label }: { open: boolean; onClick: () => void; label: string }) {
  return (
    <Button size="sm" variant="secondary" onClick={onClick}>
      <Plus className="size-4" aria-hidden /> {open ? 'Close form' : label}
    </Button>
  )
}

/* -------------------------------- students -------------------------------- */

function StudentsTab({ data, reload }: DataProps) {
  const [open, setOpen] = useState(false)
  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-fg">Students ({data.students.length})</h2>
          <AddToggle open={open} onClick={() => setOpen((v) => !v)} label="Add student" />
        </div>
        {open && (
          <AddStudentForm classes={data.classes} parents={data.parents} onSaved={() => { setOpen(false); reload() }} />
        )}
        <ul className="mt-3 divide-y divide-border">
          {data.students.map((student) => (
            <li key={student.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-fg">{student.name}</p>
                <p className="truncate text-xs text-muted">
                  {student.className} · Roll {student.rollNo} · {student.admissionNo}
                </p>
                <p className="truncate text-xs text-muted">
                  {student.email}
                  {student.parents ? ` · ${student.parents}` : ''}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}

function AddStudentForm({
  classes,
  parents,
  onSaved,
}: {
  classes: AdminClass[]
  parents: AdminParent[]
  onSaved: () => void
}) {
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    classId: '',
    rollNo: '',
    admissionNo: '',
    dateOfBirth: '',
    bloodGroup: '',
    parentId: '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await api('/admin/students', { method: 'POST', body: form })
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add the student.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="mt-3 space-y-3 rounded-xl border border-border p-3" onSubmit={submit}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Full name" htmlFor="st-name">
          <Input id="st-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        </Field>
        <Field label="Email (login)" htmlFor="st-email">
          <Input id="st-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
        </Field>
        <Field label="Temporary password" htmlFor="st-password" hint="At least 8 characters.">
          <Input id="st-password" type="text" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={8} />
        </Field>
        <Field label="Class" htmlFor="st-class">
          <Select id="st-class" value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value })} required>
            <option value="">Choose a class…</option>
            {classes.map((cls) => (
              <option key={cls.id} value={cls.id}>
                {classLabel(cls.name, cls.section)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Roll number" htmlFor="st-roll">
          <Input id="st-roll" value={form.rollNo} onChange={(e) => setForm({ ...form, rollNo: e.target.value })} required maxLength={12} />
        </Field>
        <Field label="Admission number" htmlFor="st-adm">
          <Input id="st-adm" value={form.admissionNo} onChange={(e) => setForm({ ...form, admissionNo: e.target.value })} required maxLength={24} />
        </Field>
        <Field label="Date of birth" htmlFor="st-dob">
          <Input id="st-dob" type="date" value={form.dateOfBirth} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} />
        </Field>
        <Field label="Blood group" htmlFor="st-blood">
          <Input id="st-blood" value={form.bloodGroup} onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })} maxLength={6} />
        </Field>
        <Field label="Link a parent (optional)" htmlFor="st-parent">
          <Select id="st-parent" value={form.parentId} onChange={(e) => setForm({ ...form, parentId: e.target.value })}>
            <option value="">No parent linked</option>
            {parents.map((parent) => (
              <option key={parent.id} value={parent.id}>
                {parent.name}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      {error && <ErrorNote>{error}</ErrorNote>}
      <Button type="submit" size="sm" loading={busy}>
        <UserPlus className="size-4" aria-hidden /> Create student
      </Button>
    </form>
  )
}

/* --------------------------------- parents -------------------------------- */

function ParentsTab({ data, reload }: DataProps) {
  const [open, setOpen] = useState(false)
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-fg">Parents ({data.parents.length})</h2>
        <AddToggle open={open} onClick={() => setOpen((v) => !v)} label="Add parent" />
      </div>
      {open && <AddParentForm students={data.students} onSaved={() => { setOpen(false); reload() }} />}
      <ul className="mt-3 divide-y divide-border">
        {data.parents.map((parent) => (
          <li key={parent.id} className="py-2.5">
            <p className="text-sm font-medium text-fg">{parent.name}</p>
            <p className="text-xs text-muted">
              {parent.email} · {parent.phone}
            </p>
            <p className="text-xs text-muted">{parent.children ? `Children: ${parent.children}` : 'No children linked'}</p>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function AddParentForm({ students, onSaved }: { students: AdminStudent[]; onSaved: () => void }) {
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    emergencyName: '',
    emergencyPhone: '',
    emergencyRelation: '',
    studentId: '',
    relationship: 'Mother',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await api('/admin/parents', {
        method: 'POST',
        body: {
          name: form.name,
          email: form.email,
          password: form.password,
          phone: form.phone,
          emergencyName: form.emergencyName,
          emergencyPhone: form.emergencyPhone,
          emergencyRelation: form.emergencyRelation,
          children: form.studentId ? [{ studentId: form.studentId, relationship: form.relationship }] : [],
        },
      })
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add the parent.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="mt-3 space-y-3 rounded-xl border border-border p-3" onSubmit={submit}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Full name" htmlFor="pa-name">
          <Input id="pa-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        </Field>
        <Field label="Email (login)" htmlFor="pa-email">
          <Input id="pa-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
        </Field>
        <Field label="Temporary password" htmlFor="pa-password">
          <Input id="pa-password" type="text" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={8} />
        </Field>
        <Field label="Phone" htmlFor="pa-phone">
          <Input id="pa-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required minLength={6} />
        </Field>
        <Field label="Link a child (optional)" htmlFor="pa-child">
          <Select id="pa-child" value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })}>
            <option value="">No child linked</option>
            {students.map((student) => (
              <option key={student.id} value={student.id}>
                {student.name} ({student.className})
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Relationship" htmlFor="pa-rel">
          <Select id="pa-rel" value={form.relationship} onChange={(e) => setForm({ ...form, relationship: e.target.value })}>
            <option>Mother</option>
            <option>Father</option>
            <option>Guardian</option>
          </Select>
        </Field>
        <Field label="Emergency contact name" htmlFor="pa-em-name">
          <Input id="pa-em-name" value={form.emergencyName} onChange={(e) => setForm({ ...form, emergencyName: e.target.value })} />
        </Field>
        <Field label="Emergency contact phone" htmlFor="pa-em-phone">
          <Input id="pa-em-phone" value={form.emergencyPhone} onChange={(e) => setForm({ ...form, emergencyPhone: e.target.value })} />
        </Field>
      </div>
      {error && <ErrorNote>{error}</ErrorNote>}
      <Button type="submit" size="sm" loading={busy}>
        <UserPlus className="size-4" aria-hidden /> Create parent
      </Button>
    </form>
  )
}

/* -------------------------------- teachers -------------------------------- */

function TeachersTab({ data, reload }: DataProps) {
  const [open, setOpen] = useState(false)
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-fg">Teachers ({data.teachers.length})</h2>
        <AddToggle open={open} onClick={() => setOpen((v) => !v)} label="Add teacher" />
      </div>
      {open && <AddTeacherForm onSaved={() => { setOpen(false); reload() }} />}
      <ul className="mt-3 divide-y divide-border">
        {data.teachers.map((teacher) => (
          <li key={teacher.id} className="py-2.5">
            <p className="text-sm font-medium text-fg">{teacher.name}</p>
            <p className="text-xs text-muted">
              {teacher.email} · {teacher.employeeNo}
            </p>
            <p className="text-xs text-muted">{teacher.subjects || 'No subjects assigned'}</p>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function AddTeacherForm({ onSaved }: { onSaved: () => void }) {
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '', employeeNo: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await api('/admin/teachers', { method: 'POST', body: form })
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add the teacher.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="mt-3 space-y-3 rounded-xl border border-border p-3" onSubmit={submit}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Full name" htmlFor="te-name">
          <Input id="te-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        </Field>
        <Field label="Email (login)" htmlFor="te-email">
          <Input id="te-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
        </Field>
        <Field label="Temporary password" htmlFor="te-password">
          <Input id="te-password" type="text" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={8} />
        </Field>
        <Field label="Employee number" htmlFor="te-emp">
          <Input id="te-emp" value={form.employeeNo} onChange={(e) => setForm({ ...form, employeeNo: e.target.value })} required maxLength={24} />
        </Field>
        <Field label="Phone" htmlFor="te-phone">
          <Input id="te-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </Field>
      </div>
      {error && <ErrorNote>{error}</ErrorNote>}
      <Button type="submit" size="sm" loading={busy}>
        <UserPlus className="size-4" aria-hidden /> Create teacher
      </Button>
    </form>
  )
}

/* --------------------------------- classes -------------------------------- */

function ClassesTab({ data, reload }: DataProps) {
  const [open, setOpen] = useState(false)

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-fg">Classes ({data.classes.length})</h2>
          <AddToggle open={open} onClick={() => setOpen((v) => !v)} label="Add class" />
        </div>
        {open && <AddClassForm teachers={data.teachers} onSaved={() => { setOpen(false); reload() }} />}
        <ul className="mt-3 space-y-3">
          {data.classes.map((cls) => (
            <li key={cls.id} className="rounded-xl border border-border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-fg">{classLabel(cls.name, cls.section)}</p>
                <Badge>{cls.students} students</Badge>
              </div>
              <p className="text-xs text-muted">Class teacher: {cls.classTeacher ?? 'Not assigned'}</p>
              <p className="mt-1 text-xs text-muted">
                {cls.subjects.length > 0
                  ? cls.subjects.map((s) => `${s.name}${s.teacher ? ` (${s.teacher})` : ''}`).join(' · ')
                  : 'No subjects yet'}
              </p>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}

function AddClassForm({ teachers, onSaved }: { teachers: AdminTeacher[]; onSaved: () => void }) {
  const [form, setForm] = useState({ name: '', section: '', classTeacherId: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await api('/admin/classes', { method: 'POST', body: form })
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the class.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="mt-3 space-y-3 rounded-xl border border-border p-3" onSubmit={submit}>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Class name" htmlFor="cl-name">
          <Input id="cl-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Class 9" required />
        </Field>
        <Field label="Section" htmlFor="cl-section">
          <Input id="cl-section" value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value })} placeholder="A" maxLength={8} />
        </Field>
        <Field label="Class teacher" htmlFor="cl-teacher">
          <Select id="cl-teacher" value={form.classTeacherId} onChange={(e) => setForm({ ...form, classTeacherId: e.target.value })}>
            <option value="">Not assigned</option>
            {teachers.map((teacher) => (
              <option key={teacher.id} value={teacher.id}>
                {teacher.name}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      {error && <ErrorNote>{error}</ErrorNote>}
      <Button type="submit" size="sm" loading={busy}>
        Create class
      </Button>
    </form>
  )
}

/* --------------------------------- notices -------------------------------- */

function NoticesTab({ reload }: { reload: () => void }) {
  const [form, setForm] = useState<{ title: string; body: string; category: NoticeCategory }>({
    title: '',
    body: '',
    category: 'general',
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
      await api('/notices', { method: 'POST', body: form })
      setForm({ title: '', body: '', category: 'general' })
      setDone(true)
      reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish the notice.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <h2 className="inline-flex items-center gap-2 text-base font-semibold text-fg">
        <Megaphone className="size-4 text-muted" aria-hidden /> Publish a notice
      </h2>
      <p className="mt-1 text-sm text-muted">Everyone in the school sees it; unread notices are highlighted.</p>
      <form className="mt-3 space-y-3" onSubmit={submit}>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <Field label="Title" htmlFor="no-title">
              <Input id="no-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required minLength={3} maxLength={140} />
            </Field>
          </div>
          <Field label="Category" htmlFor="no-cat">
            <Select
              id="no-cat"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value as NoticeCategory })}
            >
              {NOTICE_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Notice" htmlFor="no-body">
          <Textarea id="no-body" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} required maxLength={4000} />
        </Field>
        {error && <ErrorNote>{error}</ErrorNote>}
        {done && <p className="text-sm font-medium text-success">Notice published.</p>}
        <Button type="submit" loading={busy}>
          Publish notice
        </Button>
      </form>
    </Card>
  )
}

/* ---------------------------------- events -------------------------------- */

function EventsTab({ classes, reload }: { classes: AdminClass[]; reload: () => void }) {
  const [form, setForm] = useState<{ title: string; description: string; type: EventType; startDate: string; endDate: string; classId: string }>({
    title: '',
    description: '',
    type: 'event',
    startDate: todayISO(),
    endDate: '',
    classId: '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setDone(null)
    try {
      await api('/calendar', { method: 'POST', body: form })
      setForm({ title: '', description: '', type: 'event', startDate: todayISO(), endDate: '', classId: '' })
      setDone('Event added to the school calendar.')
      reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add the event.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <h2 className="inline-flex items-center gap-2 text-base font-semibold text-fg">
        <CalendarPlus className="size-4 text-muted" aria-hidden /> Add a calendar event
      </h2>
      <form className="mt-3 space-y-3" onSubmit={submit}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Title" htmlFor="ev-title">
            <Input id="ev-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required minLength={3} maxLength={140} />
          </Field>
          <Field label="Type" htmlFor="ev-type">
            <Select id="ev-type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as EventType })}>
              {EVENT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Starts" htmlFor="ev-start">
            <Input id="ev-start" type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} required />
          </Field>
          <Field label="Ends (optional)" htmlFor="ev-end">
            <Input id="ev-end" type="date" min={form.startDate} value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
          </Field>
          <Field label="Class (optional)" htmlFor="ev-class" hint="Leave empty for the whole school.">
            <Select id="ev-class" value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value })}>
              <option value="">Whole school</option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {classLabel(cls.name, cls.section)}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Description" htmlFor="ev-desc">
          <Textarea id="ev-desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={1000} />
        </Field>
        {error && <ErrorNote>{error}</ErrorNote>}
        {done && <p className="text-sm font-medium text-success">{done}</p>}
        <Button type="submit" loading={busy}>
          <ShieldCheck className="size-4" aria-hidden /> Add event
        </Button>
      </form>
    </Card>
  )
}
