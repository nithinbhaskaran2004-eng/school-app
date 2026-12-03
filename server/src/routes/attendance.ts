import { Router } from 'express'
import { z } from 'zod'
import { ATTENDANCE_STATUSES, type AttendanceSummary } from '@schoolconnect/shared'
import { HttpError, requireAuth, requireRole, wrap } from '../lib/auth'
import { assertClassAccess, requireUser, resolveStudentId } from '../lib/access'
import { attendanceCounts, row, rows } from '../lib/queries'
import { isValidISODate, isValidMonth, monthOf, todayISO } from '../lib/dates'
import { db, newId } from '../lib/db'

export const attendanceRouter = Router()

attendanceRouter.get(
  '/',
  requireAuth,
  wrap((req, res) => {
    const user = requireUser(req.user)
    const studentId = resolveStudentId(user, req.query.studentId)
    const monthRaw = typeof req.query.month === 'string' ? req.query.month : monthOf(todayISO())
    if (!isValidMonth(monthRaw)) throw new HttpError(400, 'Month must look like 2026-11.')

    const days = rows<{ date: string; status: AttendanceSummary['days'][number]['status'] }>(
      `SELECT date, status FROM attendance
       WHERE student_id = ? AND date LIKE ? ORDER BY date ASC`,
      studentId,
      `${monthRaw}-%`,
    )
    const { counts, total } = attendanceCounts(studentId, `${monthRaw}-01`, `${monthRaw}-31`)

    const summary: AttendanceSummary = {
      month: monthRaw,
      studentId,
      days,
      counts,
      schoolDays: total,
      // Present and late both count as attended; leave is not counted against the student.
      percentage: total === 0 ? 0 : Math.round(((counts.present + counts.late) / total) * 100),
    }
    res.json(summary)
  }),
)

attendanceRouter.get(
  '/class',
  requireRole('teacher', 'admin'),
  wrap((req, res) => {
    const user = requireUser(req.user)
    const classId = String(req.query.classId ?? '')
    const date = String(req.query.date ?? todayISO())
    if (!classId) throw new HttpError(400, 'Choose a class.')
    if (!isValidISODate(date)) throw new HttpError(400, 'Invalid date.')
    assertClassAccess(user, classId)

    const students = rows<{
      id: string
      name: string
      rollNo: string
      status: AttendanceSummary['days'][number]['status'] | null
    }>(
      `SELECT u.id, u.full_name AS name, s.roll_no AS rollNo, a.status
       FROM students s
       JOIN users u ON u.id = s.id
       LEFT JOIN attendance a ON a.student_id = s.id AND a.date = ?
       WHERE s.class_id = ?
       ORDER BY s.roll_no`,
      date,
      classId,
    )
    res.json({ classId, date, students })
  }),
)

const markSchema = z.object({
  classId: z.string().min(1),
  date: z.string().refine(isValidISODate, 'Invalid date.'),
  records: z
    .array(
      z.object({
        studentId: z.string().min(1),
        status: z.enum(ATTENDANCE_STATUSES),
        note: z.string().max(200).optional(),
      }),
    )
    .min(1, 'No students to mark.'),
})

attendanceRouter.post(
  '/',
  requireRole('teacher', 'admin'),
  wrap((req, res) => {
    const user = requireUser(req.user)
    const parsed = markSchema.safeParse(req.body)
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? 'Invalid input.')
    const { classId, date, records } = parsed.data
    assertClassAccess(user, classId)

    const roster = rows<{ id: string }>('SELECT id FROM students WHERE class_id = ?', classId)
    const rosterIds = new Set(roster.map((r) => r.id))

    const upsert = db.prepare(
      `INSERT INTO attendance (id, student_id, date, status, note, marked_by)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (student_id, date)
       DO UPDATE SET status = excluded.status, note = excluded.note, marked_by = excluded.marked_by`,
    )
    const save = db.transaction(() => {
      for (const record of records) {
        // Never let a teacher write attendance for a student outside their class.
        if (!rosterIds.has(record.studentId)) throw new HttpError(400, 'Student is not in this class.')
        upsert.run(newId(), record.studentId, date, record.status, record.note ?? '', user.id)
      }
    })
    save()

    res.json({ ok: true, saved: records.length })
  }),
)
