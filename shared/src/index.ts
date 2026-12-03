/**
 * Types and constants shared by the SchoolConnect client and server.
 * Keep this file dependency-free so it can be imported from either side.
 */

export const ROLES = ['student', 'parent', 'teacher', 'admin'] as const
export type Role = (typeof ROLES)[number]

export const ATTENDANCE_STATUSES = ['present', 'absent', 'late', 'leave'] as const
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number]

export const NOTICE_CATEGORIES = ['urgent', 'general', 'event'] as const
export type NoticeCategory = (typeof NOTICE_CATEGORIES)[number]

export const EVENT_TYPES = ['event', 'exam', 'holiday'] as const
export type EventType = (typeof EVENT_TYPES)[number]

export const MEETING_STATUSES = ['requested', 'confirmed', 'cancelled'] as const
export type MeetingStatus = (typeof MEETING_STATUSES)[number]

export const MARK_TYPES = ['test', 'quiz'] as const
export type MarkType = (typeof MARK_TYPES)[number]

export type HomeworkStatus = 'pending' | 'submitted' | 'overdue'

export interface SessionUser {
  id: string
  email: string
  name: string
  role: Role
  /** Only for parents: ids of the children they may view. */
  studentIds?: string[]
}

export interface ChildSummary {
  id: string
  name: string
  className: string
  section: string
  rollNo: string
  photoUrl: string | null
}

export interface ClassSummary {
  id: string
  name: string
  section: string
}

export interface SubjectSummary {
  id: string
  name: string
}

export interface AttendanceDay {
  date: string
  status: AttendanceStatus
}

export interface AttendanceSummary {
  month: string
  studentId: string
  days: AttendanceDay[]
  counts: Record<AttendanceStatus, number>
  percentage: number
  schoolDays: number
}

export interface HomeworkItem {
  id: string
  title: string
  description: string
  subjectId: string
  subject: string
  teacher: string
  dueDate: string
  createdAt: string
  status: HomeworkStatus
  submittedAt: string | null
}

export interface MarkItem {
  id: string
  title: string
  subjectId: string
  subject: string
  type: MarkType
  score: number
  total: number
  percentage: number
  date: string
}

export interface SubjectProgress {
  subjectId: string
  subject: string
  points: { label: string; percentage: number }[]
  average: number
}

export interface NoteItem {
  id: string
  title: string
  body: string
  subjectId: string
  subject: string
  teacher: string
  resourceUrl: string | null
  createdAt: string
}

export interface NoticeItem {
  id: string
  title: string
  body: string
  category: NoticeCategory
  publishedAt: string
  author: string
  read: boolean
}

export interface CalendarEventItem {
  id: string
  title: string
  description: string
  type: EventType
  startDate: string
  endDate: string | null
  className: string | null
}

export interface StudentProfile {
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
}

export interface ParentContact {
  id: string
  name: string
  relationship: string
  phone: string
  email: string
  emergencyName: string
  emergencyPhone: string
  emergencyRelation: string
}

export interface StudentParents {
  studentId: string
  parents: ParentContact[]
}

export interface TeacherOption {
  id: string
  name: string
  subjects: string[]
}

export interface MeetingItem {
  id: string
  parentId: string
  parentName: string
  teacherId: string
  teacherName: string
  studentId: string
  studentName: string
  date: string
  timeSlot: string
  status: MeetingStatus
  note: string
  createdAt: string
}

export interface ThreadSummary {
  id: string
  parentId: string
  teacherId: string
  teacherName: string
  parentName: string
  studentName: string
  lastMessage: string | null
  lastMessageAt: string | null
  unreadCount: number
}

export interface ChatMessage {
  id: string
  threadId: string
  senderId: string
  senderName: string
  mine: boolean
  body: string
  createdAt: string
}

export interface FaqItem {
  id: string
  question: string
  answer: string
  category: string
}

export interface HelpRequestItem {
  id: string
  subject: string
  message: string
  status: 'open' | 'resolved'
  createdAt: string
}

export interface DashboardData {
  user: SessionUser
  student: ChildSummary | null
  attendanceToday: AttendanceStatus | null
  attendancePercentage: number
  dueHomework: HomeworkItem[]
  pendingHomeworkCount: number
  overdueCount: number
  upcomingEvents: CalendarEventItem[]
  latestNotice: NoticeItem | null
  unreadNotices: number
  unreadMessages: number
  upcomingMeetings: MeetingItem[]
  latestMarks: MarkItem[]
  teacher: { classes: { id: string; name: string; section: string; students: number }[]; pendingMeetings: number } | null
  admin: { students: number; teachers: number; parents: number; classes: number } | null
}

export interface SchoolInfo {
  name: string
  tagline: string
  address: string
  phone: string
  email: string
  idValidUntil: string
}

export interface ApiError {
  error: string
}
