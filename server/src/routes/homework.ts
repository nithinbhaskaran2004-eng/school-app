import { Router } from 'express'
import { z } from 'zod'
import { HttpError, requireAuth, requireRole, wrap } from '../lib/auth'
import { assertClassAccess, requireUser, resolveStudentId } from '../lib/access'
import { homeworkForStudent, row, rows, studentCard } from '../lib/queries'
import { isValidISODate, todayISO } from '../lib/dates'
import { db, newId } from '../lib/db'

export const homeworkRouter = Router()

homeworkRouter.get(
  '/',
  requireAuth,
  wrap((req, res) => {
    const user = requireUser(req.user)
    const studentId = resolveStudentId(
      user,
      typeof req.query.studentId === 'string' ? req.query.studentId : undefined,
    )
    const subjectId = typeof req.query.subjectId === 'string' ? req.query.subjectId : undefined
    res.json({ homework: homeworkForStudent(studentId, { subjectId }) })
  }),
)

homeworkRouter.get(
  '/upcoming',
  requireAuth,
  wrap((req, res) => {
    const user = requireUser(req.user)
    const studentId = resolveStudentId(
      user,
      typeof req.query.studentId === 'string' ? req.query.studentId : undefined,
    )
    const today = todayISO()
    // Upcoming = still due (today or later) and not submitted, soonest first.
    const items = homeworkForStudent(studentId)
      .filter((h) => h.status === 'pending' && h.dueDate >= today)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    res.json({ assignments: items })
  }),
)

homeworkRouter.get(
  '/mine',
  requireRole('teacher', 'admin'),
  wrap((req, res) => {
    const user = requireUser(req.user)
    const where = user.role === 'admin' ? '' : 'WHERE h.teacher_id = ?'
    const items = rows<{
      id: string
      title: string
      subject: string
      className: string
      section: string
      dueDate: string
      submitted: number
      total: number
    }>(
      `SELECT h.id, h.title, s.name AS subject, c.name AS className, c.section,
              h.due_date AS dueDate,
              (SELECT COUNT(*) FROM homework_submissions hs WHERE hs.homework_id = h.id) AS submitted,
              (SELECT COUNT(*) FROM students st WHERE st.class_id = h.class_id) AS total
       FROM homework h
       JOIN subjects s ON s.id = h.subject_id
       JOIN classes c ON c.id = h.class_id
       ${where}
       ORDER BY h.due_date DESC`,
      ...(user.role === 'admin' ? [] : [user.id]),
    )
    res.json({ homework: items })
  }),
)

const createSchema = z.object({
  classId: z.string().min(1, 'Choose a class.'),
  subjectId: z.string().min(1, 'Choose a subject.'),
  title: z.string().trim().min(3, 'Give the homework a title.').max(120),
  description: z.string().max(2000).default(''),
  dueDate: z.string().refine(isValidISODate, 'Choose a due date.'),
})

homeworkRouter.post(
  '/',
  requireRole('teacher', 'admin'),
  wrap((req, res) => {
    const user = requireUser(req.user)
    const parsed = createSchema.safeParse(req.body)
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? 'Invalid input.')
    const { classId, subjectId, title, description, dueDate } = parsed.data
    assertClassAccess(user, classId)

    const subject = row<{ id: string }>(
      'SELECT id FROM subjects WHERE id = ? AND class_id = ?',
      subjectId,
      classId,
    )
    if (!subject) throw new HttpError(400, 'That subject is not part of this class.')

    const id = newId()
    db.prepare(
      `INSERT INTO homework (id, class_id, subject_id, teacher_id, title, description, due_date, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(id, classId, subjectId, user.id, title, description, dueDate, new Date().toISOString())

    res.status(201).json({ id })
  }),
)

homeworkRouter.get(
  '/:id',
  requireAuth,
  wrap((req, res) => {
    const user = requireUser(req.user)
    const studentId = resolveStudentId(
      user,
      typeof req.query.studentId === 'string' ? req.query.studentId : undefined,
    )
    const item = homeworkForStudent(studentId).find((h) => h.id === req.params.id)
    if (!item) throw new HttpError(404, 'Homework not found.')
    res.json({ homework: item, student: studentCard(studentId) ?? null })
  }),
)

homeworkRouter.post(
  '/:id/submit',
  requireAuth,
  wrap((req, res) => {
    const user = requireUser(req.user)
    if (user.role !== 'student') {
      throw new HttpError(403, 'Only students can submit their own homework.')
    }
    const item = homeworkForStudent(user.id).find((h) => h.id === req.params.id)
    if (!item) throw new HttpError(404, 'Homework not found.')
    const note = z.string().max(500).safeParse(req.body?.note)
    db.prepare(
      `INSERT INTO homework_submissions (homework_id, student_id, submitted_at, note)
       VALUES (?, ?, ?, ?)
       ON CONFLICT (homework_id, student_id) DO UPDATE SET submitted_at = excluded.submitted_at`,
    ).run(item.id, user.id, new Date().toISOString(), note.success ? (note.data ?? '') : '')
    res.json({ ok: true })
  }),
)
