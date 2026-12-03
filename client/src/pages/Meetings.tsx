import { useState } from 'react'
import { CalendarPlus, Check, Users, X } from 'lucide-react'
import type { MeetingItem, TeacherOption } from '@schoolconnect/shared'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useChild } from '../lib/child'
import { useAsync } from '../lib/useAsync'
import { formatDate, todayISO } from '../lib/format'
import { Button, Card, EmptyState, ErrorNote, Field, Input, PageHeader, Select, Spinner, Textarea } from '../components/ui'
import { MeetingBadge } from '../components/badges'

const TIME_SLOTS = ['2:00 PM', '2:30 PM', '3:00 PM', '3:30 PM', '4:00 PM', '4:30 PM', '5:00 PM']

export function Meetings() {
  const { user } = useAuth()
  const { children, childId } = useChild()
  const meetings = useAsync(() => api<{ meetings: MeetingItem[] }>('/meetings'), [])

  if (!user) return null
  if (user.role === 'student') {
    return (
      <div>
        <PageHeader title="Meetings" subtitle="Parent-teacher meetings." />
        <EmptyState
          title="Meetings are booked by parents"
          hint="Ask your parent or guardian to book a slot from their account."
          icon={<Users className="size-6" />}
        />
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="Meetings"
        subtitle={user.role === 'parent' ? 'Book a slot with a teacher, or review your bookings.' : 'Requests and confirmed slots.'}
      />

      {user.role === 'parent' && (
        <BookMeeting
          childId={childId}
          children={children.map((c) => ({ id: c.id, name: c.name }))}
          onBooked={meetings.reload}
        />
      )}

      {meetings.error && <ErrorNote>{meetings.error}</ErrorNote>}
      {meetings.loading && !meetings.data && <Spinner />}

      <div className="mt-5 space-y-3">
        {(meetings.data?.meetings ?? []).length === 0 && !meetings.loading && (
          <EmptyState title="No meetings yet" hint="Booked meetings will appear here." icon={<Users className="size-6" />} />
        )}
        {(meetings.data?.meetings ?? []).map((meeting) => (
          <MeetingCard
            key={meeting.id}
            meeting={meeting}
            role={user.role}
            onChanged={meetings.reload}
          />
        ))}
      </div>
    </div>
  )
}

function MeetingCard({
  meeting,
  role,
  onChanged,
}: {
  meeting: MeetingItem
  role: 'parent' | 'teacher' | 'admin' | 'student'
  onChanged: () => void
}) {
  const [busy, setBusy] = useState<'confirmed' | 'cancelled' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const update = async (status: 'confirmed' | 'cancelled') => {
    setBusy(status)
    setError(null)
    try {
      await api(`/meetings/${meeting.id}`, { method: 'PATCH', body: { status } })
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update the meeting.')
    } finally {
      setBusy(null)
    }
  }

  const canConfirm = (role === 'teacher' || role === 'admin') && meeting.status === 'requested'
  const canCancel = meeting.status !== 'cancelled' && role !== 'student'

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-fg">
            {role === 'parent' ? meeting.teacherName : meeting.parentName}
            {role === 'admin' && <span className="font-normal text-muted"> · with {meeting.teacherName}</span>}
          </p>
          <p className="text-sm text-muted">
            {formatDate(meeting.date)} · {meeting.timeSlot}
          </p>
          <p className="mt-0.5 text-xs text-muted">About {meeting.studentName}</p>
        </div>
        <MeetingBadge status={meeting.status} />
      </div>

      {meeting.note && <p className="mt-3 rounded-xl bg-surface2 px-3 py-2 text-sm text-fg">{meeting.note}</p>}
      {error && <div className="mt-3"><ErrorNote>{error}</ErrorNote></div>}

      {(canConfirm || canCancel) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {canConfirm && (
            <Button size="sm" onClick={() => update('confirmed')} loading={busy === 'confirmed'}>
              <Check className="size-4" aria-hidden /> Confirm
            </Button>
          )}
          {canCancel && (
            <Button size="sm" variant="danger" onClick={() => update('cancelled')} loading={busy === 'cancelled'}>
              <X className="size-4" aria-hidden /> Cancel
            </Button>
          )}
        </div>
      )}
    </Card>
  )
}

function BookMeeting({
  childId,
  children,
  onBooked,
}: {
  childId: string | null
  children: { id: string; name: string }[]
  onBooked: () => void
}) {
  const teachers = useAsync(() => api<{ teachers: TeacherOption[] }>('/students/teachers'), [])
  const [open, setOpen] = useState(false)
  const [teacherId, setTeacherId] = useState('')
  const [studentId, setStudentId] = useState(childId ?? children[0]?.id ?? '')
  const [date, setDate] = useState(todayISO())
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS[1])
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setDone(false)
    try {
      await api('/meetings', {
        method: 'POST',
        body: { teacherId, studentId: studentId || childId, date, timeSlot, note },
      })
      setOpen(false)
      setNote('')
      setDone(true)
      onBooked()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not book the meeting.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-fg">Book a parent-teacher meeting</h2>
          <p className="text-sm text-muted">Pick a teacher, date and time that work for you.</p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => setOpen((v) => !v)}>
          <CalendarPlus className="size-4" aria-hidden /> {open ? 'Close' : 'New booking'}
        </Button>
      </div>

      {done && <p className="mt-3 rounded-xl bg-successsoft px-3 py-2 text-sm text-success">Request sent. The teacher will confirm the slot.</p>}

      {open && (
        <form className="mt-4 space-y-3 border-t border-border pt-4" onSubmit={submit}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Child" htmlFor="meeting-child">
              <Select id="meeting-child" value={studentId} onChange={(e) => setStudentId(e.target.value)} required>
                {children.map((child) => (
                  <option key={child.id} value={child.id}>
                    {child.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Teacher" htmlFor="meeting-teacher">
              <Select id="meeting-teacher" value={teacherId} onChange={(e) => setTeacherId(e.target.value)} required>
                <option value="">Choose a teacher…</option>
                {(teachers.data?.teachers ?? []).map((teacher) => (
                  <option key={teacher.id} value={teacher.id}>
                    {teacher.name}
                    {teacher.subjects.length ? ` — ${teacher.subjects.join(', ')}` : ''}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Date" htmlFor="meeting-date">
              <Input
                id="meeting-date"
                type="date"
                min={todayISO()}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </Field>
            <Field label="Time slot" htmlFor="meeting-time">
              <Select id="meeting-time" value={timeSlot} onChange={(e) => setTimeSlot(e.target.value)}>
                {TIME_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="What would you like to discuss?" htmlFor="meeting-note" hint="Optional, but it helps the teacher prepare.">
            <Textarea
              id="meeting-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={500}
              placeholder="e.g. Progress in mathematics"
            />
          </Field>
          {error && <ErrorNote>{error}</ErrorNote>}
          <Button type="submit" loading={busy}>
            Request meeting
          </Button>
          <p className="text-xs text-muted">
            Slots are first come, first served. The teacher can confirm or suggest another time.
          </p>
        </form>
      )}
    </Card>
  )
}
