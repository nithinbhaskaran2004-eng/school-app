import { Router } from 'express'
import { z } from 'zod'
import type { ChatMessage } from '@schoolconnect/shared'
import { HttpError, requireAuth, wrap } from '../lib/auth'
import { childIdsOf, createThreadIfMissing, requireUser, teacherClassIds } from '../lib/access'
import { row, rows, threadsFor } from '../lib/queries'
import { db, newId } from '../lib/db'

export const chatRouter = Router()

chatRouter.get(
  '/threads',
  requireAuth,
  wrap((req, res) => {
    const user = requireUser(req.user)
    if (user.role !== 'parent' && user.role !== 'teacher') {
      res.json({ threads: [] })
      return
    }
    res.json({ threads: threadsFor(user.id) })
  }),
)

const createThreadSchema = z.object({
  teacherId: z.string().optional(),
  parentId: z.string().optional(),
  studentId: z.string().min(1),
})

chatRouter.post(
  '/threads',
  requireAuth,
  wrap((req, res) => {
    const user = requireUser(req.user)
    const parsed = createThreadSchema.safeParse(req.body)
    if (!parsed.success) throw new HttpError(400, 'Invalid request.')
    const { teacherId, parentId, studentId } = parsed.data

    if (user.role === 'parent') {
      if (!teacherId) throw new HttpError(400, 'Choose a teacher.')
      if (!childIdsOf(user.id).includes(studentId)) throw new HttpError(404, 'Student not found.')
      const student = row<{ class_id: string | null }>('SELECT class_id FROM students WHERE id = ?', studentId)
      if (!student?.class_id || !teacherClassIds(teacherId).includes(student.class_id)) {
        throw new HttpError(400, 'That teacher does not teach your child’s class.')
      }
      const id = createThreadIfMissing(user.id, teacherId, studentId)
      res.json({ id })
      return
    }

    if (user.role === 'teacher') {
      if (!parentId) throw new HttpError(400, 'Choose a parent.')
      if (!childIdsOf(parentId).includes(studentId)) throw new HttpError(404, 'Student not found.')
      const student = row<{ class_id: string | null }>('SELECT class_id FROM students WHERE id = ?', studentId)
      if (!student?.class_id || !teacherClassIds(user.id).includes(student.class_id)) {
        throw new HttpError(403, 'That student is not in your class.')
      }
      res.json({ id: createThreadIfMissing(parentId, user.id, studentId) })
      return
    }

    throw new HttpError(403, 'Chat is only available to parents and teachers.')
  }),
)

function threadForUser(threadId: string, userId: string): { id: string } {
  const thread = row<{ id: string }>(
    'SELECT id FROM threads WHERE id = ? AND (parent_id = ? OR teacher_id = ?)',
    threadId,
    userId,
    userId,
  )
  if (!thread) throw new HttpError(404, 'Conversation not found.')
  return thread
}

chatRouter.get(
  '/threads/:id/messages',
  requireAuth,
  wrap((req, res) => {
    const user = requireUser(req.user)
    const thread = threadForUser(req.params.id, user.id)

    // Opening a conversation marks everything addressed to the reader as read.
    db.prepare(
      'UPDATE messages SET read_at = ? WHERE thread_id = ? AND sender_id <> ? AND read_at IS NULL',
    ).run(new Date().toISOString(), thread.id, user.id)

    const messages: ChatMessage[] = rows<{
      id: string
      threadId: string
      senderId: string
      senderName: string
      body: string
      createdAt: string
    }>(
      `SELECT m.id, m.thread_id AS threadId, m.sender_id AS senderId, u.full_name AS senderName,
              m.body, m.created_at AS createdAt
       FROM messages m JOIN users u ON u.id = m.sender_id
       WHERE m.thread_id = ? ORDER BY m.created_at ASC, m.rowid ASC
       LIMIT 500`,
      thread.id,
    ).map((m) => ({ ...m, mine: m.senderId === user.id }))

    const threadRow = row<{ parentName: string; teacherName: string; studentName: string }>(
      `SELECT p.full_name AS parentName, t.full_name AS teacherName, s.full_name AS studentName
       FROM threads th
       JOIN users p ON p.id = th.parent_id
       JOIN users t ON t.id = th.teacher_id
       JOIN users s ON s.id = th.student_id
       WHERE th.id = ?`,
      thread.id,
    )
    res.json({ messages, counterpart: threadRow ?? null })
  }),
)

const messageSchema = z.object({
  body: z.string().trim().min(1, 'Write a message.').max(2000, 'Keep messages under 2000 characters.'),
})

chatRouter.post(
  '/threads/:id/messages',
  requireAuth,
  wrap((req, res) => {
    const user = requireUser(req.user)
    const thread = threadForUser(req.params.id, user.id)
    const parsed = messageSchema.safeParse(req.body)
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? 'Invalid input.')

    const id = newId()
    const now = new Date().toISOString()
    const send = db.transaction(() => {
      db.prepare(
        'INSERT INTO messages (id, thread_id, sender_id, body, created_at) VALUES (?, ?, ?, ?, ?)',
      ).run(id, thread.id, user.id, parsed.data.body, now)
      db.prepare('UPDATE threads SET last_message_at = ? WHERE id = ?').run(now, thread.id)
    })
    send()

    const message: ChatMessage = {
      id,
      threadId: thread.id,
      senderId: user.id,
      senderName: user.name,
      mine: true,
      body: parsed.data.body,
      createdAt: now,
    }
    res.status(201).json({ message })
  }),
)

