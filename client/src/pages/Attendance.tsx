import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { AttendanceStatus, AttendanceSummary } from '@schoolconnect/shared'
import { api } from '../lib/api'
import { useChild } from '../lib/child'
import { useAsync } from '../lib/useAsync'
import { addMonths, daysInMonth, firstWeekday, formatDate, monthKey, monthLabel, todayISO } from '../lib/format'
import { Card, ErrorNote, PageHeader, Spinner, StatTile } from '../components/ui'
import { AcademicTabs } from '../components/AcademicTabs'
import { attendanceDot } from '../components/badges'

const WEEK_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const STATUS_LABELS: AttendanceStatus[] = ['present', 'absent', 'late', 'leave']

const cellTone: Record<AttendanceStatus, string> = {
  present: 'bg-successsoft text-success',
  absent: 'bg-dangersoft text-danger',
  late: 'bg-warningsoft text-warning',
  leave: 'bg-infosoft text-info',
}

export function Attendance() {
  const { childId } = useChild()
  const [month, setMonth] = useState(() => monthKey())
  const query = new URLSearchParams({ month })
  if (childId) query.set('studentId', childId)
  const { data, error, loading } = useAsync(
    () => api<AttendanceSummary>(`/attendance?${query.toString()}`),
    [month, childId],
  )

  const statusByDate = new Map((data?.days ?? []).map((day) => [day.date, day.status]))
  const total = daysInMonth(month)
  // Monday-first grid: JS gives Sunday = 0.
  const leading = (firstWeekday(month) + 6) % 7
  const today = todayISO()

  return (
    <div>
      <PageHeader title="Attendance" subtitle="Your day-by-day record for the selected month." />
      <AcademicTabs />

      <Card className="mb-4">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setMonth(addMonths(month, -1))}
            className="rounded-xl border border-border p-2 text-muted hover:text-fg"
            aria-label="Previous month"
          >
            <ChevronLeft className="size-5" />
          </button>
          <h2 className="text-base font-semibold text-fg">{monthLabel(month)}</h2>
          <button
            type="button"
            onClick={() => setMonth(addMonths(month, 1))}
            className="rounded-xl border border-border p-2 text-muted hover:text-fg"
            aria-label="Next month"
          >
            <ChevronRight className="size-5" />
          </button>
        </div>
      </Card>

      {error && <ErrorNote>{error}</ErrorNote>}
      {loading && !data && <Spinner />}

      {data && (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label="Overall" value={`${data.percentage}%`} hint={`${data.schoolDays} days marked`} />
            {STATUS_LABELS.map((status) => (
              <StatTile
                key={status}
                label={status}
                value={data.counts[status]}
                hint={status === 'present' ? 'Days attended' : undefined}
              />
            ))}
          </div>

          <Card>
            <div className="grid grid-cols-7 gap-1 text-center">
              {WEEK_LABELS.map((label) => (
                <div key={label} className="pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">
                  {label}
                </div>
              ))}
              {Array.from({ length: leading }).map((_, index) => (
                <div key={`pad-${index}`} />
              ))}
              {Array.from({ length: total }, (_, index) => {
                const day = String(index + 1).padStart(2, '0')
                const date = `${month}-${day}`
                const status = statusByDate.get(date)
                const isToday = date === today
                return (
                  <div
                    key={date}
                    className={`flex min-h-14 flex-col items-center justify-center rounded-xl border p-1 text-sm ${
                      status ? cellTone[status] : 'border-transparent text-muted'
                    } ${isToday ? 'ring-2 ring-brand' : ''}`}
                    title={`${formatDate(date)}${status ? ` — ${status}` : ''}`}
                  >
                    <span className="font-semibold">{index + 1}</span>
                    {status && <span className={`mt-1 size-1.5 rounded-full ${attendanceDot[status]}`} aria-hidden />}
                    <span className="sr-only">{status ?? 'no record'}</span>
                  </div>
                )
              })}
            </div>

            <div className="mt-4 flex flex-wrap gap-3 border-t border-border pt-3">
              {STATUS_LABELS.map((status) => (
                <span key={status} className="inline-flex items-center gap-1.5 text-xs capitalize text-muted">
                  <span className={`size-2.5 rounded-full ${attendanceDot[status]}`} aria-hidden />
                  {status}
                </span>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted">
              Percentages count present and late days as attended. Leave is recorded but not counted against the
              student.
            </p>
          </Card>
        </>
      )}
    </div>
  )
}
