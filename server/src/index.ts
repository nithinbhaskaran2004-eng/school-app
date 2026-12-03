import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express, { type NextFunction, type Request, type Response } from 'express'
import { HttpError } from './lib/auth'
import { authRouter } from './routes/auth'
import { dashboardRouter } from './routes/dashboard'
import { attendanceRouter } from './routes/attendance'
import { homeworkRouter } from './routes/homework'
import { marksRouter } from './routes/marks'
import { notesRouter } from './routes/notes'
import { noticesRouter } from './routes/notices'
import { calendarRouter } from './routes/calendar'
import { studentsRouter } from './routes/students'
import { helpRouter } from './routes/help'
import { meetingsRouter } from './routes/meetings'
import { chatRouter } from './routes/chat'
import { adminRouter } from './routes/admin'
import { subjectsRouter, classesRouter } from './routes/subjects'

const here = path.dirname(fileURLToPath(import.meta.url))
// Some shells export PORT=0; fall back to the port the Vite proxy expects.
const PORT = Number.parseInt(process.env.PORT ?? '', 10) || 4000
const HOST = process.env.HOST ?? '127.0.0.1'

export const app = express()
app.disable('x-powered-by')
app.use(express.json({ limit: '1mb' }))

app.get('/api/health', (_req, res) => {
  res.json({ ok: true })
})

app.use('/api/auth', authRouter)
app.use('/api/dashboard', dashboardRouter)
app.use('/api/attendance', attendanceRouter)
app.use('/api/homework', homeworkRouter)
app.use('/api/marks', marksRouter)
app.use('/api/notes', notesRouter)
app.use('/api/notices', noticesRouter)
app.use('/api/calendar', calendarRouter)
app.use('/api/students', studentsRouter)
app.use('/api/help', helpRouter)
app.use('/api/meetings', meetingsRouter)
app.use('/api/chat', chatRouter)
app.use('/api/admin', adminRouter)
app.use('/api/subjects', subjectsRouter)
app.use('/api/classes', classesRouter)

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found.' })
})

// Serve the built client when it exists (single-process production preview).
const clientDist = path.resolve(here, '../../client/dist')
if (fs.existsSync(path.join(clientDist, 'index.html'))) {
  app.use(express.static(clientDist))
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'))
  })
}

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message })
    return
  }
  console.error('[SchoolConnect] Unhandled error:', err)
  res.status(500).json({ error: 'Something went wrong. Please try again.' })
})

app.listen(PORT, HOST, () => {
  console.log(`SchoolConnect API listening on http://${HOST}:${PORT}`)
})
