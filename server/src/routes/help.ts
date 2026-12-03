import { Router } from 'express'
import { z } from 'zod'
import { HttpError, requireAuth, wrap } from '../lib/auth'
import { requireUser } from '../lib/access'
import { rows } from '../lib/queries'
import { db, newId } from '../lib/db'

export const helpRouter = Router()

helpRouter.get(
  '/faqs',
  requireAuth,
  wrap((_req, res) => {
    res.json({
      faqs: rows<{ id: string; question: string; answer: string; category: string }>(
        'SELECT id, question, answer, category FROM faqs ORDER BY sort_order, question',
      ),
    })
  }),
)

helpRouter.get(
  '/requests',
  requireAuth,
  wrap((req, res) => {
    const user = requireUser(req.user)
    res.json({
      requests: rows<{ id: string; subject: string; message: string; status: string; createdAt: string }>(
        `SELECT id, subject, message, status, created_at AS createdAt
         FROM help_requests WHERE user_id = ? ORDER BY created_at DESC`,
        user.id,
      ),
    })
  }),
)

const requestSchema = z.object({
  subject: z.string().trim().min(3, 'Add a short subject.').max(120),
  message: z.string().trim().min(10, 'Tell us a little more (at least 10 characters).').max(2000),
})

helpRouter.post(
  '/requests',
  requireAuth,
  wrap((req, res) => {
    const user = requireUser(req.user)
    const parsed = requestSchema.safeParse(req.body)
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? 'Invalid input.')
    const id = newId()
    db.prepare(
      'INSERT INTO help_requests (id, user_id, subject, message, status, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    ).run(id, user.id, parsed.data.subject, parsed.data.message, 'open', new Date().toISOString())
    res.status(201).json({ id })
  }),
)
