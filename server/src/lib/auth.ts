import type { NextFunction, Request, RequestHandler, Response } from 'express'
import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'
import type { Role } from '@schoolconnect/shared'
import { db } from './db'

const JWT_SECRET = process.env.JWT_SECRET ?? 'schoolconnect-dev-secret-change-me'
const TOKEN_TTL = '7d'

export const DEMO_SCHOOL_YEAR = '2026-27'

export function hashPassword(plain: string): string {
  return bcrypt.hashSync(plain, 10)
}

export function verifyPassword(plain: string, hash: string): boolean {
  return bcrypt.compareSync(plain, hash)
}

export function signToken(userId: string): string {
  return jwt.sign({}, JWT_SECRET, { subject: userId, expiresIn: TOKEN_TTL })
}

/** Attaches the signed-in user to the request or answers 401. */
export const requireAuth: RequestHandler = (req, res, next) => {
  const header = req.headers.authorization
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Please sign in to continue.' })
    return
  }
  try {
    const payload = jwt.verify(header.slice(7), JWT_SECRET)
    const userId = typeof payload === 'string' ? '' : String(payload.sub ?? '')
    const row = db
      .prepare('SELECT id, email, role, full_name FROM users WHERE id = ?')
      .get(userId) as { id: string; email: string; role: Role; full_name: string } | undefined
    if (!row) {
      res.status(401).json({ error: 'Your session has expired. Please sign in again.' })
      return
    }
    const studentIds =
      row.role === 'parent'
        ? (db
            .prepare('SELECT student_id FROM parent_students WHERE parent_id = ?')
            .all(row.id) as { student_id: string }[]).map((r) => r.student_id)
        : undefined
    req.user = { id: row.id, email: row.email, name: row.full_name, role: row.role, studentIds }
    next()
  } catch {
    res.status(401).json({ error: 'Your session has expired. Please sign in again.' })
  }
}

export function requireRole(...roles: Role[]): RequestHandler {
  // Run authentication here too: many staff routes use requireRole alone, so
  // without this they would see no user and answer 401.
  return (req, res, next) => {
    requireAuth(req, res, () => {
      if (!req.user) return
      if (!roles.includes(req.user.role)) {
        res.status(403).json({ error: 'You do not have access to this page.' })
        return
      }
      next()
    })
  }
}

/** Wraps an async handler so rejected promises reach the error middleware. */
export function wrap(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown> | unknown,
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next)
  }
}

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}
