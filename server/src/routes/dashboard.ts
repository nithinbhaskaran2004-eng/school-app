import { Router } from 'express'
import type { DashboardData, MeetingItem } from '@schoolconnect/shared'
import { requireAuth, wrap } from '../lib/auth'
import { requireUser, resolveStudentId, unreadMessageCount } from '../lib/access'
import {
  attendanceCounts,
  classIdOfStudent,
  eventsFor,
  homeworkForStudent,
  marksForStudent,
  meetingsForParent,
  noticesForUser,
  row,
  rows,
  studentCard,
  toChildSummary,
} from '../lib/queries'
import { addDaysFromToday, monthOf, todayISO } from '../lib/dates'

export const dashboardRouter = Router()

const MEETING_COLUMNS = `m.id, m.parent_id AS parentId, p.full_name AS parentName,
  m.teacher_id AS teacherId, t.full_name AS teacherName,
  m.student_id AS studentId, s.full_name AS studentName,
  m.date, m.time_slot AS timeSlot, m.status, m.note, m.created_at AS createdAt
  FROM meetings m
  JOIN users p ON p.id = m.parent_id
  JOIN users t ON t.id = m.teacher_id
  JOIN users s ON s.id = m.student_id`

dashboardRouter.get(
  '/',
  requireAuth,
  wrap((req, res) => {
    const user = requireUser(req.user)
    const today = todayISO()
    const month = monthOf(today)

    const notices = noticesForUser(user.id)
    const base: DashboardData = {
      user,
      student: null,
      attendanceToday: null,
      attendancePercentage: 0,
      dueHomework: [],
      pendingHomeworkCount: 0,
      overdueCount: 0,
      upcomingEvents: eventsFor({ from: today, limit: 4 }),
      latestNotice: notices[0] ?? null,
      unreadNotices: notices.filter((n) => !n.read).length,
      unreadMessages: unreadMessageCount(user),
      upcomingMeetings: [],
      latestMarks: [],
      teacher: null,
      admin: null,
    }

    if (user.role === 'teacher' || user.role === 'admin') {
      const classSql =
        user.role === 'admin'
          ? `SELECT c.id, c.name, c.section, COUNT(st.id) AS students
             FROM classes c LEFT JOIN students st ON st.class_id = c.id
             GROUP BY c.id ORDER BY c.name, c.section`
          : `SELECT c.id, c.name, c.section, COUNT(st.id) AS students
             FROM classes c LEFT JOIN students st ON st.class_id = c.id
             WHERE c.id IN (
               SELECT id FROM classes WHERE class_teacher_id = ?
               UNION SELECT class_id FROM subjects WHERE teacher_id = ?
             )
             GROUP BY c.id ORDER BY c.name, c.section`
      const classes = rows<{ id: string; name: string; section: string; students: number }>(
        classSql,
        ...(user.role === 'admin' ? [] : [user.id, user.id]),
      )

      if (user.role === 'teacher') {
        const pendingMeetings =
          rows<{ n: number }>(
            "SELECT COUNT(*) AS n FROM meetings WHERE teacher_id = ? AND status = 'requested'",
            user.id,
          )[0]?.n ?? 0
        base.teacher = { classes, pendingMeetings }
        base.upcomingMeetings = rows<MeetingItem>(
          `SELECT ${MEETING_COLUMNS}
           WHERE m.teacher_id = ? AND m.status <> 'cancelled' AND m.date >= ?
           ORDER BY m.date ASC, m.time_slot ASC LIMIT 4`,
          user.id,
          today,
        )
      } else {
        base.admin = {
          students: rows<{ n: number }>("SELECT COUNT(*) AS n FROM users WHERE role = 'student'")[0]?.n ?? 0,
          teachers: rows<{ n: number }>("SELECT COUNT(*) AS n FROM users WHERE role = 'teacher'")[0]?.n ?? 0,
          parents: rows<{ n: number }>("SELECT COUNT(*) AS n FROM users WHERE role = 'parent'")[0]?.n ?? 0,
          classes: rows<{ n: number }>('SELECT COUNT(*) AS n FROM classes')[0]?.n ?? 0,
        }
        base.upcomingMeetings = rows<MeetingItem>(
          `SELECT ${MEETING_COLUMNS} WHERE m.status = 'requested'
           ORDER BY m.date ASC LIMIT 4`,
        )
      }
      res.json(base)
      return
    }

    // Student and parent dashboards are built around one child.
    let studentId: string
    try {
      studentId = resolveStudentId(
        user,
        typeof req.query.studentId === 'string' ? req.query.studentId : undefined,
      )
    } catch {
      res.json(base)
      return
    }
    const card = studentCard(studentId)
    if (!card) {
      res.json(base)
      return
    }
    base.student = toChildSummary(card)

    base.attendanceToday =
      row<{ status: DashboardData['attendanceToday'] }>(
        'SELECT status FROM attendance WHERE student_id = ? AND date = ?',
        studentId,
        today,
      )?.status ?? null

    const { counts, total } = attendanceCounts(studentId, `${month}-01`, `${month}-31`)
    base.attendancePercentage =
      total === 0 ? 0 : Math.round(((counts.present + counts.late) / total) * 100)

    const homework = homeworkForStudent(studentId)
    base.dueHomework = homework.filter((h) => h.status !== 'submitted').slice(0, 5)
    base.pendingHomeworkCount = homework.filter((h) => h.status === 'pending').length
    base.overdueCount = homework.filter((h) => h.status === 'overdue').length
    base.latestMarks = marksForStudent(studentId).marks.slice(-3).reverse()

    const classId = classIdOfStudent(studentId)
    base.upcomingEvents = eventsFor({ from: today, classId, limit: 4 })

    if (user.role === 'parent') {
      base.upcomingMeetings = meetingsForParent(user.id)
        .filter((m) => m.status !== 'cancelled' && m.date >= addDaysFromToday(-1))
        .slice(0, 4)
    }

    res.json(base)
  }),
)
