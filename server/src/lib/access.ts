import type { SessionUser } from '@schoolconnect/shared'
import { db, newId } from './db'
import { HttpError } from './auth'

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: SessionUser
    }
  }
}

export function requireUser(user: SessionUser | undefined): SessionUser {
  if (!user) throw new HttpError(401, 'Please sign in to continue.')
  return user
}

/** Student ids linked to a parent account. */
export function childIdsOf(parentId: string): string[] {
  return (
    db.prepare('SELECT student_id FROM parent_students WHERE parent_id = ?').all(parentId) as {
      student_id: string
    }[]
  ).map((r) => r.student_id)
}

/** Classes a teacher is responsible for (class teacher or subject teacher). */
export function teacherClassIds(teacherId: string): string[] {
  return (
    db
      .prepare(
        `SELECT id FROM classes WHERE class_teacher_id = ?
         UNION
         SELECT class_id FROM subjects WHERE teacher_id = ?`,
      )
      .all(teacherId, teacherId) as { id: string }[]
  ).map((r) => r.id)
}

export function isAdmin(user: SessionUser): boolean {
  return user.role === 'admin'
}

/** Student ids whose data this user may read. `null` means "every student". */
export function visibleStudentIds(user: SessionUser): string[] | null {
  switch (user.role) {
    case 'admin':
      return null
    case 'student':
      return [user.id]
    case 'parent':
      return childIdsOf(user.id)
    case 'teacher': {
      const classIds = teacherClassIds(user.id)
      if (classIds.length === 0) return []
      const placeholders = classIds.map(() => '?').join(',')
      return (
        db
          .prepare(`SELECT id FROM students WHERE class_id IN (${placeholders})`)
          .all(...classIds) as { id: string }[]
      ).map((r) => r.id)
    }
  }
}

export function canViewStudent(user: SessionUser, studentId: string): boolean {
  const ids = visibleStudentIds(user)
  return ids === null || ids.includes(studentId)
}

/**
 * Resolves which student a request is about: the caller supplies a studentId
 * (parent child switcher) or we fall back to the student's own id / first child.
 * Throws 404 rather than 403 so a user cannot probe which ids exist.
 */
export function resolveStudentId(user: SessionUser, requested?: unknown): string {
  if (user.role === 'student') return user.id

  if (typeof requested === 'string' && requested.trim() !== '') {
    if (!canViewStudent(user, requested)) {
      throw new HttpError(404, 'Student not found.')
    }
    return requested
  }

  if (user.role === 'parent') {
    const children = childIdsOf(user.id)
    if (children.length === 0) throw new HttpError(404, 'No linked student found.')
    return children[0]
  }

  // Teachers and admins must say which student they mean.
  throw new HttpError(400, 'Choose a student first.')
}

/** Throws unless the user may read this student's data. */
export function assertStudentAccess(user: SessionUser, studentId: string): void {
  if (!canViewStudent(user, studentId)) throw new HttpError(404, 'Student not found.')
}

/** Throws unless the user teaches (or administers) this class. */
export function assertClassAccess(user: SessionUser, classId: string): void {
  if (user.role === 'admin') return
  if (user.role === 'teacher' && teacherClassIds(user.id).includes(classId)) return
  throw new HttpError(404, 'Class not found.')
}

export function createThreadIfMissing(
  parentId: string,
  teacherId: string,
  studentId: string,
): string {
  const existing = db
    .prepare('SELECT id FROM threads WHERE parent_id = ? AND teacher_id = ?')
    .get(parentId, teacherId) as { id: string } | undefined
  if (existing) return existing.id
  const id = newId()
  db.prepare(
    'INSERT INTO threads (id, parent_id, teacher_id, student_id) VALUES (?, ?, ?, ?)',
  ).run(id, parentId, teacherId, studentId)
  return id
}

/** Unread messages addressed to a user across all their threads. */
export function unreadMessageCount(user: SessionUser): number {
  const row = db
    .prepare(
      `SELECT COUNT(*) AS n
       FROM messages m
       JOIN threads t ON t.id = m.thread_id
       WHERE m.sender_id <> ? AND m.read_at IS NULL
         AND (t.parent_id = ? OR t.teacher_id = ?)`,
    )
    .get(user.id, user.id, user.id) as { n: number }
  return row.n
}
