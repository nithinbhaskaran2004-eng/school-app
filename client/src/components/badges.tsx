import type {
  AttendanceStatus,
  EventType,
  HomeworkStatus,
  MeetingStatus,
  NoticeCategory,
} from '@schoolconnect/shared'
import { Badge, type Tone } from './ui'

const attendanceTones: Record<AttendanceStatus, Tone> = {
  present: 'success',
  absent: 'danger',
  late: 'warning',
  leave: 'info',
}

export function AttendanceBadge({ status }: { status: AttendanceStatus }) {
  return (
    <Badge tone={attendanceTones[status]}>
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </Badge>
  )
}

const homeworkTones: Record<HomeworkStatus, Tone> = {
  pending: 'warning',
  submitted: 'success',
  overdue: 'danger',
}

export function HomeworkBadge({ status }: { status: HomeworkStatus }) {
  return <Badge tone={homeworkTones[status]}>{status}</Badge>
}

const noticeTones: Record<NoticeCategory, Tone> = {
  urgent: 'danger',
  general: 'neutral',
  event: 'brand',
}

export function NoticeBadge({ category }: { category: NoticeCategory }) {
  return <Badge tone={noticeTones[category]}>{category}</Badge>
}

const eventTones: Record<EventType, Tone> = {
  exam: 'warning',
  holiday: 'success',
  event: 'brand',
}

export function EventBadge({ type }: { type: EventType }) {
  return <Badge tone={eventTones[type]}>{type}</Badge>
}

const meetingTones: Record<MeetingStatus, Tone> = {
  requested: 'warning',
  confirmed: 'success',
  cancelled: 'danger',
}

export function MeetingBadge({ status }: { status: MeetingStatus }) {
  return <Badge tone={meetingTones[status]}>{status}</Badge>
}

/** Solid dot colour used by the attendance calendar. */
export const attendanceDot: Record<AttendanceStatus, string> = {
  present: 'bg-success',
  absent: 'bg-danger',
  late: 'bg-warning',
  leave: 'bg-info',
}
