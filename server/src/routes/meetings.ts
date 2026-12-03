import { Router } from 'express'
import { z } from 'zod'
import { MEETING_STATUSES, type MeetingItem } from '@schoolconnect/shared'
import { HttpError, requireAuth, wrap } from '../lib/auth'
import { childIdsOf, requireUser, teacherClassIds } from '../lib/access'
import { meetingsForParent, meetingsForTeacher, row, rows } from '../lib/queries'
import { isValidISODate, todayISO } from '../lib/dates'
import { db, newId } from '../lib/db'

export const meetingsRouter = Router()

meetingsRouter.get(
  '/',
  requireAuth,
  wrap((req, res) => {
    const user = requireUser(req.user)
    if (user.role === 'parent') {
      res.json({ meetings: meetingsForParent(user.id) })
      return
    }
    if (user.role === 'teacher') {
      res.json({ meetings: meetingsForTeacher(user.id) })
      return
    }
    if (user.role === 'admin') {
      res.json({
        meetings: rows<MeetingItem>(
          `SELECT m.id, m.parent_id AS parentId, p.full_name AS parentName,
                  m.teacher_id AS teacherId, t.full_name AS teacherName,
                  m.student_id AS studentId, s.full_name AS studentName,
                  m.date, m.time_slot AS timeSlot, m.status, m.note, m.created_at AS createdAt
           FROM meetings m
           JOIN users p ON p.id = m.parent_id
           JOIN users t ON t.id = m.teacher_id
           JOIN users s ON s.id = m.student_id
           ORDER BY m.date DESC LIMIT 100`,
        ),
      })
      return
    }
    res.json({ meetings: [] })
  }),
)

const bookSchema = z.object({
  teacherId: z.string().min(1, 'Choose a teacher.'),
  studentId: z.string().min(1, 'Choose your child.'),
  date: z.string().refine(isValidISODate, 'Choose a date.'),
  timeSlot: z
    .string()
    .trim()
    .regex(/^\d{1,2}:\d{2}\s?(AM|PM)$/i, 'Time must look like 3:30 PM.'),
  note: z.string().trim().max(500).default(''),
})

meetingsRouter.post(
  '/',
  requireAuth,
  wrap((req, res) => {
    const user = requireUser(req.user)
    if (user.role !== 'parent') throw new HttpError(403, 'Only parents can book meetings.')
    const parsed = bookSchema.safeParse(req.body)
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? 'Invalid input.')
    const { teacherId, studentId, date, timeSlot, note } = parsed.data

    if (!childIdsOf(user.id).includes(studentId)) throw new HttpError(404, 'Student not found.')
    if (date < todayISO()) throw new HttpError(400, 'Pick a date in the future.')

    const teacher = row<{ id: string }>("SELECT id FROM users WHERE id = ? AND role = 'teacher'", teacherId)
    if (!teacher) throw new HttpError(404, 'Teacher not found.')

    // A teacher can only meet about students in a class they teach.
    const student = row<{ class_id: string | null }>('SELECT class_id FROM students WHERE id = ?', studentId)
    if (!student?.class_id) throw new HttpError(400, 'Your child has no class assigned yet.')
    if (!teacherClassIds(teacherId).includes(student.class_id)) {
      throw new HttpError(400, 'That teacher does not teach your child’s class.')
    }

    const clash = row<{ id: string }>(
      `SELECT id FROM meetings WHERE teacher_id = ? AND date = ? AND time_slot = ?
       AND status <> 'cancelled'`,
      teacherId,
      date,
      timeSlot.trim(),
    )
    if (clash) throw new HttpError(409, 'That slot has just been taken. Please pick another time.')

    const id = newId()
    db.prepare(
      `INSERT INTO meetings (id, parent_id, teacher_id, student_id, date, time_slot, status, note, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'requested', ?, ?)`,
    ).run(id, user.id, teacherId, studentId, date, timeSlot.trim(), note, new Date().toISOString())
    res.status(201).json({ id })
  }),
)

const statusSchema = z.object({ status: z.enum(MEETING_STATUSES) })

meetingsRouter.patch(
  '/:id',
  requireAuth,
  wrap((req, res) => {
    const user = requireUser(req.user)
    const parsed = statusSchema.safeParse(req.body)
    if (!parsed.success) throw new HttpError(400, 'Choose a valid status.')
    const meeting = row<{ id: string; parent_id: string; teacher_id: string }>(
      'SELECT id, parent_id, teacher_id FROM meetings WHERE id = ?',
      req.params.id,
    )
    if (!meeting) throw new HttpError(404, 'Meeting not found.')

    const isParent = user.id === meeting.parent_id
    const isTeacher = user.id === meeting.teacher_id
    if (!isParent && !isTeacher && user.role !== 'admin') {
      throw new HttpError(404, 'Meeting not found.')
    }
    // Parents may only cancel; teachers and admins confirm or cancel.
    if (isParent && parsed.data.status !== 'cancelled') {
      throw new HttpError(403, 'Parents can cancel a meeting but not confirm it.')
    }

    db.prepare('UPDATE meetings SET status = ? WHERE id = ?').run(parsed.data.status, meeting.id)
    res.json({ ok: true })
  }),
)
