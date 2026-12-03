import { Router } from 'express'
import { z } from 'zod'
import { randomBytes } from 'node:crypto'
import type { SessionUser } from '@schoolconnect/shared'
import { db } from '../lib/db'
import { hashPassword, HttpError, requireAuth, signToken, verifyPassword, wrap } from '../lib/auth'
import { childIdsOf, requireUser } from '../lib/access'
import { row } from '../lib/queries'

export const authRouter = Router()

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
})

authRouter.post(
  '/login',
  wrap((req, res) => {
    const parsed = loginSchema.safeParse(req.body)
    if (!parsed.success) {
      throw new HttpError(400, parsed.error.issues[0]?.message ?? 'Invalid input.')
    }
    const user = row<{
      id: string
      email: string
      password_hash: string
      role: SessionUser['role']
      full_name: string
    }>('SELECT id, email, password_hash, role, full_name FROM users WHERE email = ?', parsed.data.email)

    // Same message for unknown email and wrong password so accounts cannot be enumerated.
    if (!user || !verifyPassword(parsed.data.password, user.password_hash)) {
      throw new HttpError(401, 'Email or password is incorrect.')
    }

    const payload: SessionUser = {
      id: user.id,
      email: user.email,
      name: user.full_name,
      role: user.role,
    }
    if (user.role === 'parent') payload.studentIds = childIdsOf(user.id)
    res.json({ token: signToken(user.id), user: payload })
  }),
)

const forgotSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
})

authRouter.post(
  '/forgot-password',
  wrap((req, res) => {
    const parsed = forgotSchema.safeParse(req.body)
    if (!parsed.success) {
      throw new HttpError(400, parsed.error.issues[0]?.message ?? 'Invalid input.')
    }
    const user = row<{ id: string }>('SELECT id FROM users WHERE email = ?', parsed.data.email)
    if (user) {
      const token = randomBytes(24).toString('hex')
      const expires = new Date(Date.now() + 1000 * 60 * 60).toISOString()
      db.prepare('INSERT INTO password_resets (token, user_id, expires_at) VALUES (?, ?, ?)').run(
        token,
        user.id,
        expires,
      )
      // No mail service in this demo: the token is printed so an admin can hand
      // it to the family. Never returned in the HTTP response.
      console.info(`[SchoolConnect] Password reset token for ${parsed.data.email}: ${token}`)
    }
    res.json({
      message:
        'If that email is registered, the school office has been notified and will help you reset your password.',
    })
  }),
)

authRouter.get(
  '/me',
  requireAuth,
  wrap((req, res) => {
    res.json({ user: requireUser(req.user) })
  }),
)

