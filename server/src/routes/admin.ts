import { Router } from 'express'
import { z } from 'zod'
import { HttpError, hashPassword, requireAuth, requireRole, wrap } from '../lib/auth'
import { rows } from '../lib/queries'
import { db, newId } from '../lib/db'

export const adminRouter = Router()
adminRouter.use(requireAuth, requireRole('admin'))

const passwordSchema = z.string().min(8, 'Password must be at least 8 characters.')
const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email address.')
const nameSchema = z.string().trim().min(2, 'Enter a full name.').max(80)

function assertEmailFree(email: string): void {
  if (rows('SELECT id FROM users WHERE email = ?', email).length > 0) {
    throw new HttpError(409, 'An account with that email already exists.')
  }
}

/* ---------------------------------- classes -------------------------------- */

adminRouter.get(
  '/classes',
  wrap((_req, res) => {
    const classes = rows<{
      id: string
      name: string
      section: string
      classTeacher: string | null
      classTeacherId: string | null
      students: number
    }>(
      `SELECT c.id, c.name, c.section, ct.full_name AS classTeacher, c.class_teacher_id AS classTeacherId,
              (SELECT COUNT(*) FROM students st WHERE st.class_id = c.id) AS students
       FROM classes c LEFT JOIN users ct ON ct.id = c.class_teacher_id
       ORDER BY c.name, c.section`,
    )
    const subjects = rows<{ id: string; name: string; code: string; classId: string; teacher: string | null }>(
      `SELECT s.id, s.name, s.code, s.class_id AS classId, u.full_name AS teacher
       FROM subjects s LEFT JOIN users u ON u.id = s.teacher_id
       ORDER BY s.name`,
    )
    res.json({ classes: classes.map((c) => ({ ...c, subjects: subjects.filter((s) => s.classId === c.id) })) })
  }),
)

const classSchema = z.object({
  name: z.string().trim().min(1, 'Enter a class name.').max(40),
  section: z.string().trim().max(8).default(''),
  classTeacherId: z.string().optional().or(z.literal('')),
})

adminRouter.post(
  '/classes',
  wrap((req, res) => {
    const parsed = classSchema.safeParse(req.body)
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? 'Invalid input.')
    const id = newId()
    db.prepare('INSERT INTO classes (id, name, section, class_teacher_id) VALUES (?, ?, ?, ?)').run(
      id,
      parsed.data.name,
      parsed.data.section,
      parsed.data.classTeacherId || null,
    )
    res.status(201).json({ id })
  }),
)

/* --------------------------------- students -------------------------------- */

adminRouter.get(
  '/students',
  wrap((_req, res) => {
    res.json({
      students: rows(
        `SELECT u.id, u.full_name AS name, u.email, c.name || ' ' || c.section AS className,
                s.roll_no AS rollNo, s.admission_no AS admissionNo,
                (SELECT GROUP_CONCAT(p.full_name, ', ')
                 FROM parent_students ps JOIN users p ON p.id = ps.parent_id
                 WHERE ps.student_id = u.id) AS parents
         FROM users u JOIN students s ON s.id = u.id
         LEFT JOIN classes c ON c.id = s.class_id
         ORDER BY c.name, s.roll_no`,
      ),
    })
  }),
)

const studentSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  classId: z.string().min(1, 'Choose a class.'),
  rollNo: z.string().trim().min(1, 'Enter a roll number.').max(12),
  admissionNo: z.string().trim().min(1, 'Enter an admission number.').max(24),
  dateOfBirth: z.string().max(10).default(''),
  bloodGroup: z.string().trim().max(6).default(''),
  address: z.string().trim().max(300).default(''),
  parentId: z.string().optional().or(z.literal('')),
})

adminRouter.post(
  '/students',
  wrap((req, res) => {
    const parsed = studentSchema.safeParse(req.body)
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? 'Invalid input.')
    const data = parsed.data
    assertEmailFree(data.email)
    if (!rows('SELECT id FROM classes WHERE id = ?', data.classId).length) {
      throw new HttpError(400, 'That class does not exist.')
    }
    const id = newId()
    const insert = db.transaction(() => {
      db.prepare(
        `INSERT INTO users (id, email, password_hash, role, full_name, phone, photo_url, created_at)
         VALUES (?, ?, ?, 'student', ?, '', NULL, ?)`,
      ).run(id, data.email, hashPassword(data.password), data.name, new Date().toISOString())
      db.prepare(
        `INSERT INTO students (id, class_id, roll_no, admission_no, date_of_birth, blood_group, address)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).run(id, data.classId, data.rollNo, data.admissionNo, data.dateOfBirth, data.bloodGroup, data.address)
      if (data.parentId) {
        db.prepare('INSERT INTO parent_students (parent_id, student_id, relationship) VALUES (?, ?, ?)').run(
          data.parentId,
          id,
          'Parent',
        )
      }
    })
    insert()
    res.status(201).json({ id })
  }),
)

/* --------------------------------- parents --------------------------------- */

adminRouter.get(
  '/parents',
  wrap((_req, res) => {
    res.json({
      parents: rows(
        `SELECT u.id, u.full_name AS name, u.email, u.phone,
                (SELECT GROUP_CONCAT(s.full_name, ', ')
                 FROM parent_students ps JOIN users s ON s.id = ps.student_id
                 WHERE ps.parent_id = u.id) AS children
         FROM users u WHERE u.role = 'parent' ORDER BY u.full_name`,
      ),
    })
  }),
)

const parentSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  phone: z.string().trim().min(6, 'Enter a phone number.').max(20),
  emergencyName: z.string().trim().max(80).default(''),
  emergencyPhone: z.string().trim().max(20).default(''),
  emergencyRelation: z.string().trim().max(40).default(''),
  children: z
    .array(z.object({ studentId: z.string().min(1), relationship: z.string().trim().max(30).default('Parent') }))
    .default([]),
})

adminRouter.post(
  '/parents',
  wrap((req, res) => {
    const parsed = parentSchema.safeParse(req.body)
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? 'Invalid input.')
    const data = parsed.data
    assertEmailFree(data.email)
    const id = newId()
    const insert = db.transaction(() => {
      db.prepare(
        `INSERT INTO users (id, email, password_hash, role, full_name, phone, photo_url, created_at)
         VALUES (?, ?, ?, 'parent', ?, ?, NULL, ?)`,
      ).run(id, data.email, hashPassword(data.password), data.name, data.phone, new Date().toISOString())
      db.prepare(
        `INSERT INTO parents (id, emergency_name, emergency_phone, emergency_relation) VALUES (?, ?, ?, ?)`,
      ).run(id, data.emergencyName, data.emergencyPhone, data.emergencyRelation)
      for (const child of data.children) {
        db.prepare(
          `INSERT INTO parent_students (parent_id, student_id, relationship) VALUES (?, ?, ?)
           ON CONFLICT (parent_id, student_id) DO NOTHING`,
        ).run(id, child.studentId, child.relationship)
      }
    })
    insert()
    res.status(201).json({ id })
  }),
)

/* --------------------------------- teachers -------------------------------- */

adminRouter.get(
  '/teachers',
  wrap((_req, res) => {
    res.json({
      teachers: rows(
        `SELECT u.id, u.full_name AS name, u.email, u.phone, t.employee_no AS employeeNo,
                (SELECT GROUP_CONCAT(DISTINCT s.name) FROM subjects s WHERE s.teacher_id = u.id) AS subjects
         FROM users u JOIN teachers t ON t.id = u.id
         WHERE u.role = 'teacher' ORDER BY u.full_name`,
      ),
    })
  }),
)

const teacherSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  phone: z.string().trim().max(20).default(''),
  employeeNo: z.string().trim().min(1, 'Enter an employee number.').max(24),
})

adminRouter.post(
  '/teachers',
  wrap((req, res) => {
    const parsed = teacherSchema.safeParse(req.body)
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? 'Invalid input.')
    const data = parsed.data
    assertEmailFree(data.email)
    const id = newId()
    const insert = db.transaction(() => {
      db.prepare(
        `INSERT INTO users (id, email, password_hash, role, full_name, phone, photo_url, created_at)
         VALUES (?, ?, ?, 'teacher', ?, ?, NULL, ?)`,
      ).run(id, data.email, hashPassword(data.password), data.name, data.phone, new Date().toISOString())
      db.prepare('INSERT INTO teachers (id, employee_no) VALUES (?, ?)').run(id, data.employeeNo)
    })
    insert()
    res.status(201).json({ id })
  }),
)
