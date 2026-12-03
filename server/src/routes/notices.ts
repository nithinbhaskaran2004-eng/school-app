import { Router } from 'express'
import { z } from 'zod'
import { NOTICE_CATEGORIES, type NoticeItem } from '@schoolconnect/shared'
import { HttpError, requireAuth, requireRole, wrap } from '../lib/auth'
import { requireUser } from '../lib/access'
import { noticesForUser, rows } from '../lib/queries'
import { db, newId } from '../lib/db'

export const noticesRouter = Router()

noticesRouter.get(
  '/',
  requireAuth,
  wrap((req, res) => {
    const user = requireUser(req.user)
    res.json({ notices: noticesForUser(user.id) })
  }),
)

noticesRouter.post(
  '/:id/read',
  requireAuth,
  wrap((req, res) => {
    const user = requireUser(req.user)
    const exists = rows<{ id: string }>('SELECT id FROM notices WHERE id = ?', req.params.id).length > 0
    if (!exists) throw new HttpError(404, 'Notice not found.')
    db.prepare(
      `INSERT INTO notice_reads (notice_id, user_id, read_at) VALUES (?, ?, ?)
       ON CONFLICT (notice_id, user_id) DO NOTHING`,
    ).run(req.params.id, user.id, new Date().toISOString())
    res.json({ ok: true })
  }),
)

const noticeSchema = z.object({
  title: z.string().trim().min(3, 'Give the notice a title.').max(140),
  body: z.string().trim().min(1, 'Write the notice.').max(4000),
  category: z.enum(NOTICE_CATEGORIES),
})

noticesRouter.post(
  '/',
  requireRole('admin'),
  wrap((req, res) => {
    const user = requireUser(req.user)
    const parsed = noticeSchema.safeParse(req.body)
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? 'Invalid input.')
    const id = newId()
    db.prepare(
      'INSERT INTO notices (id, title, body, category, author_id, published_at) VALUES (?, ?, ?, ?, ?, ?)',
    ).run(id, parsed.data.title, parsed.data.body, parsed.data.category, user.id, new Date().toISOString())
    const created: NoticeItem = {
      id,
      title: parsed.data.title,
      body: parsed.data.body,
      category: parsed.data.category,
      publishedAt: new Date().toISOString(),
      author: user.name,
      read: false,
    }
    res.status(201).json({ notice: created })
  }),
)
