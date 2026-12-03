import { useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import type { CalendarEventItem } from '@schoolconnect/shared'
import { api } from '../lib/api'
import { useChild } from '../lib/child'
import { useAsync } from '../lib/useAsync'
import {
  addMonths,
  daysInMonth,
  firstWeekday,
  formatDate,
  formatShortDate,
  monthKey,
  monthLabel,
  todayISO,
} from '../lib/format'
import { Card, EmptyState, ErrorNote, PageHeader, Spinner } from '../components/ui'
import { EventBadge } from '../components/badges'

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

export function CalendarPage() {
  const { childId } = useChild()
  const [month, setMonth] = useState(monthKey())
  const [selected, setSelected] = useState<string | null>(todayISO())

  const { data, error, loading } = useAsync(
    () =>
      api<{ month: string; events: CalendarEventItem[]; upcoming: CalendarEventItem[] }>(
        `/calendar?month=${month}${childId ? `&studentId=${encodeURIComponent(childId)}` : ''}`,
      ),
    [month, childId],
  )

  const events = data?.events ?? []
  const today = todayISO()

  const eventsOn = (iso: string) =>
    events.filter((event) => event.startDate <= iso && (event.endDate ?? event.startDate) >= iso)

  const cells: (string | null)[] = [
    ...Array.from({ length: firstWeekday(month) }, () => null),
    ...Array.from({ length: daysInMonth(month) }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`),
  ]
  while (cells.length % 7 !== 0) cells.push(null)

  const dayEvents = selected ? eventsOn(selected) : []

  return (
    <div>
      <PageHeader title="Calendar" subtitle="School events, exams and holidays." />

      <Card>
        <div className="mb-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setMonth((m) => addMonths(m, -1))}
            className="rounded-xl border border-border p-2 text-muted hover:text-fg"
            aria-label="Previous month"
          >
            <ChevronLeft className="size-5" aria-hidden />
          </button>
          <p className="text-base font-semibold text-fg">{monthLabel(month)}</p>
          <button
            type="button"
            onClick={() => setMonth((m) => addMonths(m, 1))}
            className="rounded-xl border border-border p-2 text-muted hover:text-fg"
            aria-label="Next month"
          >
            <ChevronRight className="size-5" aria-hidden />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEKDAYS.map((day, index) => (
            <span key={`${day}-${index}`} className="pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">
              {day}
            </span>
          ))}
          {cells.map((iso, index) => {
            if (!iso) return <span key={`blank-${index}`} />
            const dayEventsForCell = eventsOn(iso)
            const isToday = iso === today
            const isSelected = iso === selected
            return (
              <button
                key={iso}
                type="button"
                onClick={() => setSelected(iso)}
                aria-pressed={isSelected}
                aria-label={`${formatDate(iso)}, ${dayEventsForCell.length} event${dayEventsForCell.length === 1 ? '' : 's'}`}
                className={`relative flex aspect-square flex-col items-center justify-center rounded-xl text-sm transition-colors ${
                  isSelected
                    ? 'bg-brand text-brandfg font-semibold'
                    : isToday
                      ? 'bg-brandsoft font-semibold text-brandstrong'
                      : 'text-fg hover:bg-surface2'
                }`}
              >
                {Number(iso.slice(8, 10))}
                {dayEventsForCell.length > 0 && (
                  <span className="mt-1 flex gap-0.5">
                    {dayEventsForCell.slice(0, 3).map((event) => (
                      <span
                        key={event.id}
                        className={`size-1.5 rounded-full ${
                          isSelected ? 'bg-brandfg' : event.type === 'exam' ? 'bg-warning' : event.type === 'holiday' ? 'bg-success' : 'bg-brand'
                        }`}
                      />
                    ))}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </Card>

      {error && (
        <div className="mt-4">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}
      {loading && !data && <Spinner />}

      {selected && (
        <div className="mt-5">
          <h2 className="mb-2 text-base font-semibold text-fg">{formatDate(selected)}</h2>
          {dayEvents.length === 0 ? (
            <p className="text-sm text-muted">Nothing scheduled on this day.</p>
          ) : (
            <ul className="space-y-2">
              {dayEvents.map((event) => (
                <li key={event.id} className="rounded-2xl border border-border bg-surface p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-fg">{event.title}</p>
                    <EventBadge type={event.type} />
                  </div>
                  {event.description && <p className="mt-1 text-sm text-muted">{event.description}</p>}
                  <p className="mt-1 text-xs text-muted">
                    {formatShortDate(event.startDate)}
                    {event.endDate ? ` – ${formatShortDate(event.endDate)}` : ''}
                    {event.className ? ` · ${event.className}` : ' · Whole school'}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="mt-6">
        <h2 className="mb-2 text-base font-semibold text-fg">Coming up</h2>
        {(data?.upcoming ?? []).length === 0 ? (
          <EmptyState title="No upcoming events" hint="Holidays and exams will be listed here." icon={<CalendarDays className="size-6" />} />
        ) : (
          <ul className="space-y-2">
            {(data?.upcoming ?? []).map((event) => (
              <li key={event.id} className="flex items-center gap-3 rounded-xl border border-border bg-surface px-3 py-2.5">
                <span className="w-12 shrink-0 text-center">
                  <span className="block text-lg font-bold leading-tight text-fg">{event.startDate.slice(8, 10)}</span>
                  <span className="block text-[11px] uppercase text-muted">{formatShortDate(event.startDate).split(' ')[1]}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-fg">{event.title}</span>
                  <span className="block truncate text-xs text-muted">{event.description || event.type}</span>
                </span>
                <EventBadge type={event.type} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
