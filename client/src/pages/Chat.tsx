import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, MessageSquare, Plus, Send } from 'lucide-react'
import type { ChatMessage, TeacherOption, ThreadSummary } from '@schoolconnect/shared'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useChild } from '../lib/child'
import { useAsync } from '../lib/useAsync'
import { formatDateTime, formatTime } from '../lib/format'
import { Avatar, Badge, Button, Card, EmptyState, ErrorNote, Field, PageHeader, Select, Spinner, Textarea } from '../components/ui'

/** Chat is 1:1 between a parent and a teacher; 4s polling keeps it fresh. */
export function Chat() {
  const { threadId } = useParams()
  return threadId ? <ThreadView threadId={threadId} /> : <ThreadList />
}

function ThreadList() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { data, error, loading, reload } = useAsync(() => api<{ threads: ThreadSummary[] }>('/chat/threads'), [])
  const [composing, setComposing] = useState(false)

  if (!user) return null
  if (user.role !== 'parent' && user.role !== 'teacher') {
    return (
      <div>
        <PageHeader title="Messages" subtitle="Chat with your teachers." />
        <EmptyState
          title="Chat is for parents and teachers"
          hint="Your parents can message teachers from their own account."
          icon={<MessageSquare className="size-6" />}
        />
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="Messages"
        subtitle={user.role === 'parent' ? 'Private conversations with your child’s teachers.' : 'Conversations with parents.'}
        actions={
          user.role === 'parent' ? (
            <Button size="sm" variant="secondary" onClick={() => setComposing((v) => !v)}>
              <Plus className="size-4" aria-hidden /> New message
            </Button>
          ) : undefined
        }
      />

      {composing && user.role === 'parent' && (
        <ComposeThread
          onCreated={(id) => {
            setComposing(false)
            reload()
            navigate(`/chat/${id}`)
          }}
        />
      )}

      {error && <ErrorNote>{error}</ErrorNote>}
      {loading && !data && <Spinner />}

      {data && data.threads.length === 0 && (
        <EmptyState
          title="No conversations yet"
          hint={user.role === 'parent' ? 'Start a message with one of your child’s teachers.' : 'Parents will appear here when they message you.'}
          icon={<MessageSquare className="size-6" />}
        />
      )}

      <ul className="space-y-2">
        {(data?.threads ?? []).map((thread) => (
          <li key={thread.id}>
            <Link
              to={`/chat/${thread.id}`}
              className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-3 hover:border-brandstrong/50"
            >
              <Avatar name={user.role === 'parent' ? thread.teacherName : thread.parentName} size={44} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate font-semibold text-fg">
                    {user.role === 'parent' ? thread.teacherName : thread.parentName}
                  </p>
                  {thread.unreadCount > 0 && <Badge tone="brand">{thread.unreadCount} new</Badge>}
                </div>
                <p className="truncate text-xs text-muted">About {thread.studentName}</p>
                <p className="mt-0.5 truncate text-sm text-muted">{thread.lastMessage ?? 'No messages yet'}</p>
              </div>
              {thread.lastMessageAt && (
                <span className="shrink-0 text-[11px] text-muted">{formatDateTime(thread.lastMessageAt).split(',')[0]}</span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

function ComposeThread({ onCreated }: { onCreated: (id: string) => void }) {
  const teachers = useAsync(() => api<{ teachers: TeacherOption[] }>('/students/teachers'), [])
  const { children, childId } = useChild()
  const [teacherId, setTeacherId] = useState('')
  const [studentId, setStudentId] = useState(childId ?? children[0]?.id ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const data = await api<{ id: string }>('/chat/threads', {
        method: 'POST',
        body: { teacherId, studentId: studentId || childId },
      })
      onCreated(data.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start the conversation.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="mb-4">
      <form className="space-y-3" onSubmit={submit}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Child" htmlFor="chat-child">
            <Select id="chat-child" value={studentId} onChange={(e) => setStudentId(e.target.value)} required>
              {children.map((child) => (
                <option key={child.id} value={child.id}>
                  {child.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Teacher" htmlFor="chat-teacher">
            <Select id="chat-teacher" value={teacherId} onChange={(e) => setTeacherId(e.target.value)} required>
              <option value="">Choose a teacher…</option>
              {(teachers.data?.teachers ?? []).map((teacher) => (
                <option key={teacher.id} value={teacher.id}>
                  {teacher.name}
                  {teacher.subjects.length ? ` — ${teacher.subjects.join(', ')}` : ''}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        {error && <ErrorNote>{error}</ErrorNote>}
        <Button type="submit" size="sm" loading={busy}>
          Start conversation
        </Button>
      </form>
    </Card>
  )
}

interface Counterpart {
  parentName: string
  teacherName: string
  studentName: string
}

function ThreadView({ threadId }: { threadId: string }) {
  const { user } = useAuth()
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [meta, setMeta] = useState<Counterpart | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [body, setBody] = useState('')
  const [sending, setSending] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)

  const load = useCallback(
    async (silent: boolean) => {
      try {
        const data = await api<{ messages: ChatMessage[]; counterpart: Counterpart | null }>(
          `/chat/threads/${threadId}/messages`,
        )
        setMessages(data.messages)
        setMeta(data.counterpart)
        setError(null)
      } catch (err) {
        if (!silent) setError(err instanceof Error ? err.message : 'Could not load this conversation.')
      }
    },
    [threadId],
  )

  // Reset when switching conversations, then poll for replies.
  useEffect(() => {
    setMessages([])
    void load(false)
    const timer = window.setInterval(() => void load(true), 4000)
    return () => window.clearInterval(timer)
  }, [load])

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [messages.length])

  const send = async (event: React.FormEvent) => {
    event.preventDefault()
    const text = body.trim()
    if (!text) return
    setSending(true)
    setError(null)
    try {
      const data = await api<{ message: ChatMessage }>(`/chat/threads/${threadId}/messages`, {
        method: 'POST',
        body: { body: text },
      })
      setMessages((current) => [...current, data.message])
      setBody('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send your message.')
    } finally {
      setSending(false)
    }
  }

  const title = user?.role === 'parent' ? meta?.teacherName : meta?.parentName

  return (
    <div>
      <Link to="/chat" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-brandstrong hover:underline">
        <ArrowLeft className="size-4" aria-hidden /> All conversations
      </Link>

      <Card className="p-0">
        <div className="flex items-center gap-3 border-b border-border p-4">
          <Avatar name={title ?? 'Conversation'} size={40} />
          <div className="min-w-0">
            <p className="truncate font-semibold text-fg">{title ?? 'Conversation'}</p>
            <p className="truncate text-xs text-muted">{meta ? `About ${meta.studentName}` : 'Messages are private'}</p>
          </div>
        </div>

        <div className="max-h-[55vh] min-h-[40vh] space-y-2 overflow-y-auto px-4 py-4">
          {messages.length === 0 && !error && <p className="py-10 text-center text-sm text-muted">No messages yet. Say hello.</p>}
          {messages.map((message) => (
            <div key={message.id} className={`flex ${message.mine ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm sm:max-w-[70%] ${
                  message.mine ? 'bg-brand text-brandfg' : 'bg-surface2 text-fg'
                }`}
              >
                <p className="whitespace-pre-line break-words">{message.body}</p>
                <p className={`mt-1 text-right text-[11px] ${message.mine ? 'opacity-80' : 'text-muted'}`}>
                  {formatTime(message.createdAt)}
                </p>
              </div>
            </div>
          ))}
          <div ref={endRef} />
        </div>

        <form className="border-t border-border p-3" onSubmit={send}>
          {error && <div className="mb-2"><ErrorNote>{error}</ErrorNote></div>}
          <div className="flex items-end gap-2">
            <label htmlFor="message-body" className="sr-only">
              Message
            </label>
            <Textarea
              id="message-body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write a message…"
              className="min-h-11 max-h-40 py-2.5"
              maxLength={2000}
              rows={1}
            />
            <Button type="submit" loading={sending} disabled={!body.trim()}>
              <Send className="size-4" aria-hidden />
              <span className="sr-only sm:not-sr-only">Send</span>
            </Button>
          </div>
          <p className="mt-1.5 text-[11px] text-muted">Messages refresh automatically every few seconds.</p>
        </form>
      </Card>
    </div>
  )
}
