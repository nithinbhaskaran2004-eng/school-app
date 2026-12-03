import { useState } from 'react'
import { Bell, ChevronDown, Megaphone } from 'lucide-react'
import type { NoticeCategory, NoticeItem } from '@schoolconnect/shared'
import { api } from '../lib/api'
import { useAsync } from '../lib/useAsync'
import { formatDateTime } from '../lib/format'
import { Badge, Card, EmptyState, ErrorNote, PageHeader, Spinner } from '../components/ui'
import { NoticeBadge } from '../components/badges'

const FILTERS: { value: 'all' | NoticeCategory; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'urgent', label: 'Urgent' },
  { value: 'general', label: 'General' },
  { value: 'event', label: 'Events' },
]

export function Notices() {
  const { data, error, loading, reload } = useAsync(() => api<{ notices: NoticeItem[] }>('/notices'), [])
  const [filter, setFilter] = useState<'all' | NoticeCategory>('all')
  const [openId, setOpenId] = useState<string | null>(null)

  const notices = (data?.notices ?? []).filter((n) => filter === 'all' || n.category === filter)
  const unread = (data?.notices ?? []).filter((n) => !n.read).length

  const toggle = async (notice: NoticeItem) => {
    const opening = openId !== notice.id
    setOpenId(opening ? notice.id : null)
    if (opening && !notice.read) {
      try {
        await api(`/notices/${notice.id}/read`, { method: 'POST' })
        reload()
      } catch {
        // A failed read receipt is not worth blocking the announcement.
      }
    }
  }

  return (
    <div>
      <PageHeader
        title="Notices"
        subtitle={unread > 0 ? `${unread} unread announcement${unread === 1 ? '' : 's'}.` : 'You are up to date.'}
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => setFilter(item.value)}
            aria-pressed={filter === item.value}
            className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
              filter === item.value
                ? 'border-brandstrong bg-brandsoft text-brandstrong'
                : 'border-border bg-surface text-muted hover:text-fg'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error && <ErrorNote>{error}</ErrorNote>}
      {loading && !data && <Spinner />}

      {data && notices.length === 0 && (
        <EmptyState title="No notices here" hint="New announcements from the school will appear here." icon={<Megaphone className="size-6" />} />
      )}

      <ul className="space-y-3">
        {notices.map((notice) => {
          const open = openId === notice.id
          return (
            <li key={notice.id}>
              <Card className="p-0">
                <button
                  type="button"
                  onClick={() => toggle(notice)}
                  aria-expanded={open}
                  className="flex w-full items-start gap-3 rounded-2xl p-4 text-left hover:bg-surface2 sm:p-5"
                >
                  <span className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl ${notice.read ? 'bg-surface2 text-muted' : 'bg-brandsoft text-brandstrong'}`}>
                    <Bell className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <NoticeBadge category={notice.category} />
                      {!notice.read && <Badge tone="brand">New</Badge>}
                    </span>
                    <span className="mt-1 block font-semibold text-fg">{notice.title}</span>
                    <span className="mt-0.5 block text-xs text-muted">
                      {notice.author} · {formatDateTime(notice.publishedAt)}
                    </span>
                  </span>
                  <ChevronDown className={`mt-1 size-4 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
                </button>
                {open && (
                  <p className="whitespace-pre-line border-t border-border px-4 py-3 text-sm leading-relaxed text-fg sm:px-5">
                    {notice.body}
                  </p>
                )}
              </Card>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
