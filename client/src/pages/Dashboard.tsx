import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  Megaphone,
  MessageSquare,
  Users,
} from 'lucide-react'
import type { DashboardData } from '@schoolconnect/shared'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useChild } from '../lib/child'
import { useAsync } from '../lib/useAsync'
import { formatDate, formatShortDate, todayISO } from '../lib/format'
import { Avatar, Badge, Button, Card, ErrorNote, SectionTitle, Spinner, StatTile } from '../components/ui'
import { AttendanceBadge, HomeworkBadge, MeetingBadge, NoticeBadge } from '../components/badges'
import { AcademicTabs } from '../components/AcademicTabs'

export function Dashboard() {
  const { user } = useAuth()
  const { childId } = useChild()
  const query = childId ? `?studentId=${encodeURIComponent(childId)}` : ''
  const { data, error, loading } = useAsync(() => api<DashboardData>(`/dashboard${query}`), [childId])

  if (loading && !data) return <Spinner label="Loading your dashboard…" />
  if (error) return <ErrorNote>{error}</ErrorNote>
  if (!data || !user) return null

  const firstName = user.name.split(' ')[0]
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const isStaff = user.role === 'teacher' || user.role === 'admin'

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm text-muted">{formatDate(todayISO())}</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-fg sm:text-3xl">
          {greeting}, {firstName}
        </h1>
      </div>

      {data.student && (
        <Card className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Avatar name={data.student.name} src={data.student.photoUrl} size={52} />
            <div>
              <p className="text-lg font-semibold text-fg">{data.student.name}</p>
              <p className="text-sm text-muted">
                {data.student.className}
                {data.student.section ? `-${data.student.section}` : ''} · Roll {data.student.rollNo}
              </p>
            </div>
          </div>
          <Link to="/profile">
            <Button variant="secondary" size="sm">
              View profile
            </Button>
          </Link>
        </Card>
      )}

      {!isStaff && <AcademicTabs />}

      {isStaff ? (
        <StaffSummary data={data} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile
              label="Attendance this month"
              value={`${data.attendancePercentage}%`}
              hint="Present and late count as attended"
            />
            <div className="rounded-2xl border border-border bg-surface p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Today</p>
              <div className="mt-2">
                {data.attendanceToday ? (
                  <AttendanceBadge status={data.attendanceToday} />
                ) : (
                  <Badge>Not marked yet</Badge>
                )}
              </div>
              <Link to="/attendance" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brandstrong hover:underline">
                Open attendance <ArrowRight className="size-3" aria-hidden />
              </Link>
            </div>
            <StatTile
              label="Homework to do"
              value={data.pendingHomeworkCount + data.overdueCount}
              hint={data.overdueCount > 0 ? `${data.overdueCount} overdue` : 'Nothing overdue'}
              tone={data.overdueCount > 0 ? 'danger' : 'brand'}
            />
            <div className="rounded-2xl border border-border bg-surface p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Unread notices</p>
              <p className="mt-1 text-2xl font-bold text-fg">{data.unreadNotices}</p>
              <Link to="/notices" className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-brandstrong hover:underline">
                Open notices <ArrowRight className="size-3" aria-hidden />
              </Link>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              <Card>
                <SectionTitle
                  action={
                    <Link to="/homework" className="text-sm font-semibold text-brandstrong hover:underline">
                      All homework
                    </Link>
                  }
                >
                  <span className="inline-flex items-center gap-2">
                    <BookOpen className="size-4 text-muted" aria-hidden /> Due soon
                  </span>
                </SectionTitle>
                {data.dueHomework.length === 0 ? (
                  <p className="text-sm text-muted">Nothing due — you are all caught up.</p>
                ) : (
                  <ul className="divide-y divide-border">
                    {data.dueHomework.map((item) => (
                      <li key={item.id}>
                        <Link to={`/homework/${item.id}`} className="flex items-center justify-between gap-3 py-3 hover:opacity-80">
                          <span className="min-w-0">
                            <span className="block truncate font-medium text-fg">{item.title}</span>
                            <span className="block text-xs text-muted">
                              {item.subject} · due {formatShortDate(item.dueDate)}
                            </span>
                          </span>
                          <HomeworkBadge status={item.status} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card>
                <SectionTitle
                  action={
                    <Link to="/calendar" className="text-sm font-semibold text-brandstrong hover:underline">
                      Calendar
                    </Link>
                  }
                >
                  <span className="inline-flex items-center gap-2">
                    <CalendarDays className="size-4 text-muted" aria-hidden /> Upcoming events
                  </span>
                </SectionTitle>
                {data.upcomingEvents.length === 0 ? (
                  <p className="text-sm text-muted">No upcoming events.</p>
                ) : (
                  <ul className="space-y-2">
                    {data.upcomingEvents.map((event) => (
                      <li key={event.id} className="flex items-center gap-3 rounded-xl border border-border px-3 py-2">
                        <span className="w-12 shrink-0 text-center">
                          <span className="block text-lg font-bold text-fg">{event.startDate.slice(8, 10)}</span>
                          <span className="block text-[11px] uppercase text-muted">
                            {formatShortDate(event.startDate).split(' ')[1]}
                          </span>
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium text-fg">{event.title}</span>
                          <span className="block text-xs capitalize text-muted">{event.type}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>

            <div className="space-y-4">
              <Card>
                <SectionTitle
                  action={
                    <Link to="/notices" className="text-sm font-semibold text-brandstrong hover:underline">
                      All
                    </Link>
                  }
                >
                  <span className="inline-flex items-center gap-2">
                    <Megaphone className="size-4 text-muted" aria-hidden /> Latest notice
                  </span>
                </SectionTitle>
                {data.latestNotice ? (
                  <Link to="/notices" className="block rounded-xl border border-border p-3 hover:bg-surface2">
                    <div className="mb-1 flex items-center gap-2">
                      <NoticeBadge category={data.latestNotice.category} />
                      {!data.latestNotice.read && <Badge tone="brand">New</Badge>}
                    </div>
                    <p className="text-sm font-semibold text-fg">{data.latestNotice.title}</p>
                    <p className="mt-1 line-clamp-3 text-xs text-muted">{data.latestNotice.body}</p>
                  </Link>
                ) : (
                  <p className="text-sm text-muted">No notices yet.</p>
                )}
              </Card>

              {data.latestMarks.length > 0 && (
                <Card>
                  <SectionTitle
                    action={
                      <Link to="/marks" className="text-sm font-semibold text-brandstrong hover:underline">
                        All
                      </Link>
                    }
                  >
                    Recent marks
                  </SectionTitle>
                  <ul className="space-y-2">
                    {data.latestMarks.map((mark) => (
                      <li key={mark.id} className="flex items-center justify-between gap-2 text-sm">
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-fg">{mark.title}</span>
                          <span className="block text-xs text-muted">{mark.subject}</span>
                        </span>
                        <Badge tone={mark.percentage >= 60 ? 'success' : mark.percentage >= 40 ? 'warning' : 'danger'}>
                          {mark.percentage}%
                        </Badge>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}

              {data.upcomingMeetings.length > 0 && (
                <Card>
                  <SectionTitle
                    action={
                      <Link to="/meetings" className="text-sm font-semibold text-brandstrong hover:underline">
                        All
                      </Link>
                    }
                  >
                    <span className="inline-flex items-center gap-2">
                      <Users className="size-4 text-muted" aria-hidden /> Meetings
                    </span>
                  </SectionTitle>
                  <ul className="space-y-2">
                    {data.upcomingMeetings.map((meeting) => (
                      <li key={meeting.id} className="rounded-xl border border-border p-2.5 text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-fg">{meeting.teacherName}</span>
                          <MeetingBadge status={meeting.status} />
                        </div>
                        <p className="text-xs text-muted">
                          {formatShortDate(meeting.date)} · {meeting.timeSlot}
                        </p>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}

              <Card>
                <SectionTitle>Quick links</SectionTitle>
                <div className="grid grid-cols-2 gap-2">
                  <QuickLink to="/attendance" icon={<ClipboardCheck className="size-4" />} label="Attendance" />
                  <QuickLink to="/chat" icon={<MessageSquare className="size-4" />} label="Messages" />
                  <QuickLink to="/profile/id-card" icon={<BookOpen className="size-4" />} label="ID card" />
                  <QuickLink to="/help" icon={<Megaphone className="size-4" />} label="Help" />
                </div>
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

function QuickLink({ to, icon, label }: { to: string; icon: ReactNode; label: string }) {
  return (
    <Link
      to={to}
      className="flex items-center gap-2 rounded-xl border border-border px-3 py-2.5 text-sm font-medium text-fg hover:bg-surface2"
    >
      <span className="text-muted">{icon}</span>
      {label}
    </Link>
  )
}

function StaffSummary({ data }: { data: DashboardData }) {
  return (
    <div className="space-y-4">
      {data.admin && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile label="Students" value={data.admin.students} />
          <StatTile label="Teachers" value={data.admin.teachers} />
          <StatTile label="Parents" value={data.admin.parents} />
          <StatTile label="Classes" value={data.admin.classes} />
        </div>
      )}
      {data.teacher && (
        <div className="grid grid-cols-2 gap-3">
          <StatTile label="Your classes" value={data.teacher.classes.length} />
          <StatTile
            label="Meeting requests"
            value={data.teacher.pendingMeetings}
            tone={data.teacher.pendingMeetings > 0 ? 'danger' : 'brand'}
          />
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <SectionTitle
            action={
              <Link to="/teacher" className="text-sm font-semibold text-brandstrong hover:underline">
                Teacher tools
              </Link>
            }
          >
            {data.admin ? 'All classes' : 'Your classes'}
          </SectionTitle>
          <ul className="divide-y divide-border">
            {(data.teacher?.classes ?? []).map((cls) => (
              <li key={cls.id} className="flex items-center justify-between py-2.5 text-sm">
                <span className="font-medium text-fg">
                  {cls.name}
                  {cls.section ? `-${cls.section}` : ''}
                </span>
                <span className="text-muted">{cls.students} students</span>
              </li>
            ))}
            {data.teacher?.classes.length === 0 && <li className="py-2 text-sm text-muted">No classes assigned.</li>}
          </ul>
        </Card>
        <Card>
          <SectionTitle
            action={
              <Link to="/meetings" className="text-sm font-semibold text-brandstrong hover:underline">
                All
              </Link>
            }
          >
            Meeting requests
          </SectionTitle>
          {data.upcomingMeetings.length === 0 ? (
            <p className="text-sm text-muted">No meetings booked.</p>
          ) : (
            <ul className="space-y-2">
              {data.upcomingMeetings.map((meeting) => (
                <li key={meeting.id} className="rounded-xl border border-border p-2.5 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium text-fg">{meeting.parentName}</span>
                    <MeetingBadge status={meeting.status} />
                  </div>
                  <p className="truncate text-xs text-muted">
                    {meeting.studentName} · {formatShortDate(meeting.date)} · {meeting.timeSlot}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {data.admin && (
        <Card className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted">Manage students, parents, teachers, classes, notices and events.</p>
          <Link to="/admin">
            <Button>Open admin panel</Button>
          </Link>
        </Card>
      )}
    </div>
  )
}
