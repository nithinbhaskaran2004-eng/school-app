import { Router } from 'express'
import { z } from 'zod'
import { HttpError, requireAuth, requireRole, wrap } from '../lib/auth'
import { assertClassAccess, requireUser, resolveStudentId } from '../lib/access'
import { classIdOfStudent, rows } from '../lib/queries'
import { db, newId } from '../lib/db'

export const notesRouter = Router()

notesRouter.get(
  '/',
  requireAuth,
  wrap((req, res) => {
    const user = requireUser(req.user)
    const studentId = resolveStudentId(
      user,
      typeof req.query.studentId === 'string' ? req.query.studentId : undefined,
    )
    const classId = classIdOfStudent(studentId)
    if (!classId) {
      res.json({ notes: [] })
      return
    }
    const subjectId = typeof req.query.subjectId === 'string' ? req.query.subjectId : undefined
    const notes = rows<{
      id: string
      title: string
      body: string
      subjectId: string
      subject: string
      teacher: string | null
      resourceUrl: string | null
      createdAt: string
    }>(
      `SELECT n.id, n.title, n.body, n.subject_id AS subjectId, s.name AS subject,
              u.full_name AS teacher, n.resource_url AS resourceUrl, n.created_at AS createdAt
       FROM notes n
       JOIN subjects s ON s.id = n.subject_id
       LEFT JOIN users u ON u.id = n.teacher_id
       WHERE n.class_id = ? ${subjectId ? 'AND n.subject_id = ?' : ''}
       ORDER BY n.created_at DESC`,
      ...(subjectId ? [classId, subjectId] : [classId]),
    )
    res.json({ notes: notes.map((n) => ({ ...n, teacher: n.teacher ?? 'School staff' })) })
  }),
)

const noteSchema = z.object({
  classId: z.string().min(1, 'Choose a class.'),
  subjectId: z.string().min(1, 'Choose a subject.'),
  title: z.string().trim().min(3, 'Give the note a title.').max(140),
  body: z.string().trim().min(1, 'Add the note content.').max(5000),
  resourceUrl: z.string().url('Enter a valid link.').max(500).optional().or(z.literal('')),
})

notesRouter.post(
  '/',
  requireRole('teacher', 'admin'),
  wrap((req, res) => {
    const user = requireUser(req.user)
    const parsed = noteSchema.safeParse(req.body)
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? 'Invalid input.')
    const { classId, subjectId, title, body, resourceUrl } = parsed.data
    assertClassAccess(user, classId)

    const id = newId()
    db.prepare(
      `INSERT INTO notes (id, class_id, subject_id, teacher_id, title, body, resource_url, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(id, classId, subjectId, user.id, title, body, resourceUrl || null, new Date().toISOString())
    res.status(201).json({ id })
  }),
)
