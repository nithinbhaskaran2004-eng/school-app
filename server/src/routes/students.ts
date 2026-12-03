import { Router } from 'express'
import type { StudentParents, TeacherOption } from '@schoolconnect/shared'
import { HttpError, requireAuth, wrap } from '../lib/auth'
import { childIdsOf, requireUser, visibleStudentIds } from '../lib/access'
import { parentsOfStudent, rows, studentCard, studentProfile, toChildSummary } from '../lib/queries'

export const studentsRouter = Router()

/** Children linked to the signed-in parent (drives the child switcher). */
studentsRouter.get(
  '/children',
  requireAuth,
  wrap((req, res) => {
    const user = requireUser(req.user)
    if (user.role !== 'parent') {
      res.json({ children: [] })
      return
    }
    const children = childIdsOf(user.id)
      .map((id) => studentCard(id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c))
      .map(toChildSummary)
    res.json({ children })
  }),
)

/** Teachers a parent may message/book (those teaching their children). */
studentsRouter.get(
  '/teachers',
  requireAuth,
  wrap((req, res) => {
    const user = requireUser(req.user)
    const ids = visibleStudentIds(user)
    const teacherRows = rows<{ id: string; name: string; subjects: string | null }>(
      `SELECT u.id, u.full_name AS name, GROUP_CONCAT(DISTINCT s.name) AS subjects
       FROM users u
       LEFT JOIN subjects s ON s.teacher_id = u.id
       WHERE u.role = 'teacher'
       GROUP BY u.id
       ORDER BY u.full_name`,
    )
    // The teacher directory is school-wide and holds no student data.
    const teachers: TeacherOption[] = teacherRows.map((t) => ({
      id: t.id,
      name: t.name,
      subjects: t.subjects ? t.subjects.split(',') : [],
    }))
    res.json({ teachers })
  }),
)

studentsRouter.get(
  '/:id',
  requireAuth,
  wrap((req, res) => {
    const user = requireUser(req.user)
    const targetId = req.params.id
    const allowed = visibleStudentIds(user)
    if (!(user.role === 'student' && targetId === user.id) && allowed !== null && !allowed.includes(targetId)) {
      throw new HttpError(404, 'Student not found.')
    }
    const profile = studentProfile(targetId)
    if (!profile) throw new HttpError(404, 'Student not found.')
    const payload: StudentParents = {
      studentId: targetId,
      parents: parentsOfStudent(targetId),
    }
    res.json({ profile, parents: payload.parents })
  }),
)
