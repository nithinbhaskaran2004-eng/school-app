import type {
  AttendanceStatus,
  CalendarEventItem,
  ChildSummary,
  HomeworkItem,
  HomeworkStatus,
  MarkItem,
  MeetingItem,
  NoticeItem,
  ParentContact,
  StudentProfile,
  SubjectProgress,
  ThreadSummary,
} from '@schoolconnect/shared'
import { db } from './db'

type Bind = string | number | null

/** Typed wrappers around better-sqlite3 to keep the routes readable. */
export function rows<T>(sql: string, ...params: Bind[]): T[] {
  return db.prepare(sql).all(...params) as T[]
}

export function row<T>(sql: string, ...params: Bind[]): T | undefined {
  return db.prepare(sql).get(...params) as T | undefined
}

export interface StudentRow {
  id: string
  name: string
  photoUrl: string | null
  className: string
  section: string
  rollNo: string
  classId: string | null
}

export function studentCard(studentId: string): StudentRow | undefined {
  return row<StudentRow>(
    `SELECT u.id, u.full_name AS name, u.photo_url AS photoUrl,
            COALESCE(c.name, 'Unassigned') AS className, COALESCE(c.section, '') AS section,
            s.roll_no AS rollNo, s.class_id AS classId
     FROM users u
     JOIN students s ON s.id = u.id
     LEFT JOIN classes c ON c.id = s.class_id
     WHERE u.id = ?`,
    studentId,
  )
}

export function toChildSummary(s: StudentRow): ChildSummary {
  return {
    id: s.id,
    name: s.name,
    className: s.className,
    section: s.section,
    rollNo: s.rollNo,
    photoUrl: s.photoUrl,
  }
}

export function classIdOfStudent(studentId: string): string | null {
  return row<{ class_id: string | null }>('SELECT class_id FROM students WHERE id = ?', studentId)
    ?.class_id ?? null
}

interface HomeworkRow {
  id: string
  title: string
  description: string
  subjectId: string
  subject: string
  teacher: string | null
  dueDate: string
  createdAt: string
  submittedAt: string | null
}

/**
 * Homework visible to one student. Status is derived: a submission wins,
 * otherwise the due date decides between pending and overdue.
 */
export function homeworkForStudent(
  studentId: string,
  opts: { subjectId?: string; onlyPending?: boolean } = {},
): HomeworkItem[] {
  const params: Bind[] = [studentId, studentId]
  let sql = `
    SELECT h.id, h.title, h.description, h.subject_id AS subjectId, s.name AS subject,
           t.full_name AS teacher, h.due_date AS dueDate, h.created_at AS createdAt,
           (SELECT hs.submitted_at FROM homework_submissions hs
              WHERE hs.homework_id = h.id AND hs.student_id = ?) AS submittedAt
    FROM homework h
    JOIN subjects s ON s.id = h.subject_id
    LEFT JOIN users t ON t.id = h.teacher_id
    JOIN students st ON st.id = ? AND st.class_id = h.class_id`
  if (opts.subjectId) {
    sql += ' WHERE h.subject_id = ?'
    params.push(opts.subjectId)
  }
  sql += ' ORDER BY h.due_date ASC, h.created_at ASC'

  const today = new Date().toISOString().slice(0, 10)
  return rows<HomeworkRow>(sql, ...params).map((r) => {
    const status: HomeworkStatus = r.submittedAt
      ? 'submitted'
      : r.dueDate < today
        ? 'overdue'
        : 'pending'
    return { ...r, teacher: r.teacher ?? 'School staff', status }
  }).filter((h) => (opts.onlyPending ? h.status !== 'submitted' : true))
}

interface MarkRow {
  id: string
  title: string
  subjectId: string
  subject: string
  type: 'test' | 'quiz'
  score: number
  total: number
  date: string
}

export function marksForStudent(studentId: string): {
  marks: MarkItem[]
  progress: SubjectProgress[]
} {
  const raw = rows<MarkRow>(
    `SELECT m.id, m.title, m.subject_id AS subjectId, s.name AS subject, m.type,
            m.score, m.total, m.date
     FROM marks m
     JOIN subjects s ON s.id = m.subject_id
     WHERE m.student_id = ?
     ORDER BY m.date ASC`,
    studentId,
  )

  const marks: MarkItem[] = raw.map((m) => ({
    ...m,
    percentage: m.total > 0 ? Math.round((m.score / m.total) * 1000) / 10 : 0,
  }))

  const bySubject = new Map<string, { subject: string; points: { label: string; percentage: number }[] }>()
  for (const m of marks) {
    const entry = bySubject.get(m.subjectId) ?? { subject: m.subject, points: [] }
    entry.points.push({ label: m.title, percentage: m.percentage })
    bySubject.set(m.subjectId, entry)
  }
  const progress: SubjectProgress[] = [...bySubject.entries()].map(([subjectId, v]) => ({
    subjectId,
    subject: v.subject,
    points: v.points,
    average:
      v.points.length === 0
        ? 0
        : Math.round((v.points.reduce((a, p) => a + p.percentage, 0) / v.points.length) * 10) / 10,
  }))

  return { marks, progress }
}

interface NoticeRow {
  id: string
  title: string
  body: string
  category: 'urgent' | 'general' | 'event'
  publishedAt: string
  author: string | null
  read: number
}

export function noticesForUser(userId: string): NoticeItem[] {
  return rows<NoticeRow>(
    `SELECT n.id, n.title, n.body, n.category, n.published_at AS publishedAt,
            u.full_name AS author,
            EXISTS (SELECT 1 FROM notice_reads r WHERE r.notice_id = n.id AND r.user_id = ?) AS read
     FROM notices n
     LEFT JOIN users u ON u.id = n.author_id
     ORDER BY n.published_at DESC`,
    userId,
  ).map((n) => ({
    id: n.id,
    title: n.title,
    body: n.body,
    category: n.category,
    publishedAt: n.publishedAt,
    author: n.author ?? 'School office',
    read: Boolean(n.read),
  }))
}

export interface EventRow {
  id: string
  title: string
  description: string
  type: 'event' | 'exam' | 'holiday'
  startDate: string
  endDate: string | null
  className: string | null
}

/**
 * Events that are school-wide or targeted at one class, optionally limited to
 * a month (events spanning into the month are included via their end date).
 */
export function eventsFor(
  opts: { month?: string; classId?: string | null; from?: string; limit?: number } = {},
): CalendarEventItem[] {
  const params: Bind[] = []
  const where: string[] = []
  if (opts.classId) {
    where.push('(e.class_id IS NULL OR e.class_id = ?)')
    params.push(opts.classId)
  }
  if (opts.month) {
    where.push('e.start_date <= ? AND COALESCE(e.end_date, e.start_date) >= ?')
    params.push(`${opts.month}-31`, `${opts.month}-01`)
  }
  if (opts.from) {
    where.push('COALESCE(e.end_date, e.start_date) >= ?')
    params.push(opts.from)
  }
  let sql = `SELECT e.id, e.title, e.description, e.type, e.start_date AS startDate,
                    e.end_date AS endDate, c.name AS className
             FROM events e LEFT JOIN classes c ON c.id = e.class_id`
  if (where.length > 0) sql += ` WHERE ${where.join(' AND ')}`
  sql += ' ORDER BY e.start_date ASC'
  if (opts.limit) sql += ` LIMIT ${Math.max(1, Math.min(50, opts.limit))}`
  return rows<EventRow>(sql, ...params).map((e) => ({ ...e, className: e.className ?? null }))
}

interface MeetingRow {
  id: string
  parentId: string
  parentName: string
  teacherId: string
  teacherName: string
  studentId: string
  studentName: string
  date: string
  timeSlot: string
  status: 'requested' | 'confirmed' | 'cancelled'
  note: string
  createdAt: string
}

const MEETING_SELECT = `
  SELECT m.id, m.parent_id AS parentId, p.full_name AS parentName,
         m.teacher_id AS teacherId, t.full_name AS teacherName,
         m.student_id AS studentId, s.full_name AS studentName,
         m.date, m.time_slot AS timeSlot, m.status, m.note, m.created_at AS createdAt
  FROM meetings m
  JOIN users p ON p.id = m.parent_id
  JOIN users t ON t.id = m.teacher_id
  JOIN users s ON s.id = m.student_id`

export function meetingsForParent(parentId: string): MeetingItem[] {
  return rows<MeetingRow>(
    `${MEETING_SELECT} WHERE m.parent_id = ? ORDER BY m.date DESC, m.time_slot ASC`,
    parentId,
  )
}

export function meetingsForTeacher(teacherId: string): MeetingItem[] {
  return rows<MeetingRow>(
    `${MEETING_SELECT} WHERE m.teacher_id = ? ORDER BY m.date ASC, m.time_slot ASC`,
    teacherId,
  )
}

export function meetingsForActive(teacherId: string): MeetingItem[] {
  return rows<MeetingRow>(
    `${MEETING_SELECT} WHERE m.teacher_id = ? AND m.status = 'requested'
     ORDER BY m.date ASC, m.time_slot ASC`,
    teacherId,
  )
}

interface ThreadRow {
  id: string
  parentId: string
  parentName: string
  teacherId: string
  teacherName: string
  studentName: string
  lastMessage: string | null
  lastMessageAt: string | null
  unreadCount: number
}

export function threadsFor(userId: string): ThreadSummary[] {
  return rows<ThreadRow>(
    `SELECT t.id, t.parent_id AS parentId, p.full_name AS parentName,
            t.teacher_id AS teacherId, te.full_name AS teacherName,
            s.full_name AS studentName,
            (SELECT body FROM messages m WHERE m.thread_id = t.id
              ORDER BY m.created_at DESC, m.rowid DESC LIMIT 1) AS lastMessage,
            COALESCE((SELECT created_at FROM messages m WHERE m.thread_id = t.id
              ORDER BY m.created_at DESC, m.rowid DESC LIMIT 1), t.last_message_at) AS lastMessageAt,
            (SELECT COUNT(*) FROM messages m
              WHERE m.thread_id = t.id AND m.sender_id <> ? AND m.read_at IS NULL) AS unreadCount
     FROM threads t
     JOIN users p ON p.id = t.parent_id
     JOIN users te ON te.id = t.teacher_id
     JOIN users s ON s.id = t.student_id
     WHERE t.parent_id = ? OR t.teacher_id = ?
     ORDER BY COALESCE(lastMessageAt, '') DESC`,
    userId,
    userId,
    userId,
  )
}

export function studentProfile(studentId: string): StudentProfile | undefined {
  const base = row<{
    id: string
    name: string
    email: string
    photoUrl: string | null
    className: string
    section: string
    rollNo: string
    admissionNo: string
    dateOfBirth: string
    bloodGroup: string
    address: string
    classTeacher: string | null
  }>(
    `SELECT u.id, u.full_name AS name, u.email, u.photo_url AS photoUrl,
            COALESCE(c.name, 'Unassigned') AS className, COALESCE(c.section, '') AS section,
            st.roll_no AS rollNo, st.admission_no AS admissionNo,
            st.date_of_birth AS dateOfBirth, st.blood_group AS bloodGroup, st.address,
            ct.full_name AS classTeacher
     FROM users u
     JOIN students st ON st.id = u.id
     LEFT JOIN classes c ON c.id = st.class_id
     LEFT JOIN users ct ON ct.id = c.class_teacher_id
     WHERE u.id = ?`,
    studentId,
  )
  return base
}

export function parentsOfStudent(studentId: string): ParentContact[] {
  return rows<ParentContact>(
    `SELECT u.id, u.full_name AS name, ps.relationship, u.phone, u.email,
            p.emergency_name AS emergencyName, p.emergency_phone AS emergencyPhone,
            p.emergency_relation AS emergencyRelation
     FROM parent_students ps
     JOIN users u ON u.id = ps.parent_id
     JOIN parents p ON p.id = ps.parent_id
     WHERE ps.student_id = ?
     ORDER BY ps.relationship = 'Father', u.full_name`,
    studentId,
  )
}

export function attendanceCounts(
  studentId: string,
  from: string,
  to: string,
): { counts: Record<AttendanceStatus, number>; total: number } {
  const counts: Record<AttendanceStatus, number> = {
    present: 0,
    absent: 0,
    late: 0,
    leave: 0,
  }
  const data = rows<{ status: AttendanceStatus; n: number }>(
    `SELECT status, COUNT(*) AS n FROM attendance
     WHERE student_id = ? AND date BETWEEN ? AND ? GROUP BY status`,
    studentId,
    from,
    to,
  )
  for (const d of data) counts[d.status] = d.n
  const total = Object.values(counts).reduce((a, b) => a + b, 0)
  return { counts, total }
}
