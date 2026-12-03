import { Router } from 'express'
import { z } from 'zod'
import { EVENT_TYPES } from '@schoolconnect/shared'
import { HttpError, requireAuth, requireRole, wrap } from '../lib/auth'
import { requireUser, resolveStudentId } from '../lib/access'
import { classIdOfStudent, eventsFor } from '../lib/queries'
import { isValidISODate, isValidMonth, monthOf, todayISO } from '../lib/dates'
import { db, newId } from '../lib/db'

export const calendarRouter = Router()

calendarRouter.get(
  '/',
  requireAuth,
  wrap((req, res) => {
    const user = requireUser(req.user)
    const monthRaw = typeof req.query.month === 'string' ? req.query.month : monthOf(todayISO())
    if (!isValidMonth(monthRaw)) throw new HttpError(400, 'Month must look like 2026-11.')

    let classId: string | null = null
    if (user.role === 'student' || user.role === 'parent') {
      try {
        classId = classIdOfStudent(resolveStudentId(user, req.query.studentId))
      } catch {
        classId = null
      }
    }

    res.json({
      month: monthRaw,
      events: eventsFor({ month: monthRaw, classId }),
      upcoming: eventsFor({ from: todayISO(), classId, limit: 6 }),
    })
  }),
)

const eventSchema = z
  .object({
    title: z.string().trim().min(3, 'Give the event a title.').max(140),
    description: z.string().trim().max(1000).default(''),
    type: z.enum(EVENT_TYPES),
    startDate: z.string().refine(isValidISODate, 'Choose a start date.'),
    endDate: z.string().refine(isValidISODate, 'Choose a valid end date.').optional().or(z.literal('')),
    classId: z.string().optional().or(z.literal('')),
  })
  .refine((v) => !v.endDate || v.endDate >= v.startDate, {
    message: 'The end date cannot be before the start date.',
    path: ['endDate'],
  })

calendarRouter.post(
  '/',
  requireRole('admin'),
  wrap((req, res) => {
    const parsed = eventSchema.safeParse(req.body)
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? 'Invalid input.')
    const { title, description, type, startDate, endDate, classId } = parsed.data
    const id = newId()
    db.prepare(
      `INSERT INTO events (id, title, description, type, start_date, end_date, class_id, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      title,
      description,
      type,
      startDate,
      endDate || null,
      classId || null,
      requireUser(req.user).id,
    )
    res.status(201).json({ id })
  }),
)
