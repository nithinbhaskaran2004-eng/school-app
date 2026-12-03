import { Router } from 'express'
import { z } from 'zod'
import { HttpError, requireAuth, wrap } from '../lib/auth'
import { assertClassAccess, requireUser, resolveStudentId } from '../lib/access'
import { classIdOfStudent, rows } from '../lib/queries'
import { db, newId } from '../lib/db'

export const subjectsRouter = Router()

subjectsRouter.get(
  '/',
  requireAuth,
  wrap((req, res) => {
    const user = requireUser(req.user)
    const classIdParam = typeof req.query.classId === 'string' ? req.query.classId : ''
    let classId: string | null
    if (classIdParam) {
      assertClassAccess(user, classIdParam)
      classId = classIdParam
    } else {
      classId = classIdOfStudent(resolveStudentId(user, req.query.studentId))
    }
    if (!classId) {
      res.json({ subjects: [] })
      return
    }
    res.json({
      subjects: rows<{ id: string; name: string; code: string; teacher: string | null }>(
        `SELECT s.id, s.name, s.code, u.full_name AS teacher
         FROM subjects s LEFT JOIN users u ON u.id = s.teacher_id
         WHERE s.class_id = ? ORDER BY s.name`,
        classId,
      ),
    })
  }),
)

/** Classes the current user can post to (teacher: own classes, admin: all). */
export const classesRouter = Router()

classesRouter.get(
  '/',
  requireAuth,
  wrap((req, res) => {
    const user = requireUser(req.user)
    const sql =
      user.role === 'admin'
        ? `SELECT c.id, c.name, c.section, ct.full_name AS classTeacher,
                  (SELECT COUNT(*) FROM students st WHERE st.class_id = c.id) AS students
           FROM classes c LEFT JOIN users ct ON ct.id = c.class_teacher_id
           ORDER BY c.name, c.section`
        : `SELECT c.id, c.name, c.section, ct.full_name AS classTeacher,
                  (SELECT COUNT(*) FROM students st WHERE st.class_id = c.id) AS students
           FROM classes c LEFT JOIN users ct ON ct.id = c.class_teacher_id
           WHERE c.id IN (
             SELECT id FROM classes WHERE class_teacher_id = ?
             UNION SELECT class_id FROM subjects WHERE teacher_id = ?
           )
           ORDER BY c.name, c.section`
    res.json({
      classes: rows<{ id: string; name: string; section: string; classTeacher: string | null; students: number }>(
        sql,
        ...(user.role === 'admin' ? [] : [user.id, user.id]),
      ),
    })
  }),
)

const subjectSchema = z.object({
  classId: z.string().min(1),
  name: z.string().trim().min(2, 'Enter a subject name.').max(60),
  code: z.string().trim().max(10).default(''),
  teacherId: z.string().optional(),
})

classesRouter.post(
  '/:id/subjects',
  requireAuth,
  wrap((req, res) => {
    const user = requireUser(req.user)
    if (user.role !== 'admin') throw new HttpError(403, 'Only admins can add subjects.')
    const parsed = subjectSchema.safeParse({ ...req.body, classId: req.params.id })
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? 'Invalid input.')
    const id = newId()
    db.prepare('INSERT INTO subjects (id, name, code, class_id, teacher_id) VALUES (?, ?, ?, ?, ?)').run(
      id,
      parsed.data.name,
      parsed.data.code,
      parsed.data.classId,
      parsed.data.teacherId ?? null,
    )
    res.status(201).json({ id })
  }),
)
