import { Router } from 'express'
import { z } from 'zod'
import { MARK_TYPES, type MarkItem } from '@schoolconnect/shared'
import { HttpError, requireAuth, requireRole, wrap } from '../lib/auth'
import { assertClassAccess, assertStudentAccess, requireUser, resolveStudentId } from '../lib/access'
import { marksForStudent, row } from '../lib/queries'
import { isValidISODate } from '../lib/dates'
import { db, newId } from '../lib/db'

export const marksRouter = Router()

marksRouter.get(
  '/',
  requireAuth,
  wrap((req, res) => {
    const user = requireUser(req.user)
    const studentId = resolveStudentId(
      user,
      typeof req.query.studentId === 'string' ? req.query.studentId : undefined,
    )
    const subjectId = typeof req.query.subjectId === 'string' ? req.query.subjectId : undefined
    const result = marksForStudent(studentId)
    const marks = subjectId ? result.marks.filter((m) => m.subjectId === subjectId) : result.marks
    res.json({ marks: marks.slice().reverse(), progress: result.progress })
  }),
)

const markSchema = z.object({
  studentId: z.string().min(1),
  subjectId: z.string().min(1, 'Choose a subject.'),
  title: z.string().trim().min(2, 'Give the assessment a name.').max(120),
  type: z.enum(MARK_TYPES),
  score: z.number().min(0),
  total: z.number().positive('Total marks must be greater than zero.'),
  date: z.string().refine(isValidISODate, 'Choose a date.'),
})

marksRouter.post(
  '/',
  requireRole('teacher', 'admin'),
  wrap((req, res) => {
    const user = requireUser(req.user)
    const parsed = markSchema.safeParse(req.body)
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? 'Invalid input.')
    const { studentId, subjectId, title, type, score, total, date } = parsed.data
    if (score > total) throw new HttpError(400, 'Score cannot be higher than the total.')

    assertStudentAccess(user, studentId)
    const student = row<{ class_id: string | null }>('SELECT class_id FROM students WHERE id = ?', studentId)
    if (!student) throw new HttpError(404, 'Student not found.')
    if (user.role === 'teacher') {
      if (!student.class_id) throw new HttpError(400, 'Student has no class assigned.')
      assertClassAccess(user, student.class_id)
    }
    const subject = row<{ class_id: string }>('SELECT class_id FROM subjects WHERE id = ?', subjectId)
    if (!subject || subject.class_id !== student.class_id) {
      throw new HttpError(400, 'That subject is not part of the student’s class.')
    }

    const id = newId()
    db.prepare(
      `INSERT INTO marks (id, student_id, subject_id, teacher_id, title, type, score, total, date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(id, studentId, subjectId, user.id, title, type, score, total, date)

    const created: MarkItem = {
      id,
      title,
      subjectId,
      subject: row<{ name: string }>('SELECT name FROM subjects WHERE id = ?', subjectId)?.name ?? '',
      type,
      score,
      total,
      percentage: Math.round((score / total) * 1000) / 10,
      date,
    }
    res.status(201).json({ mark: created })
  }),
)
