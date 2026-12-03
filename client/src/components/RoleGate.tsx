import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Role } from '@schoolconnect/shared'
import { useAuth } from '../lib/auth'
import { Button, Card } from './ui'

/**
 * Student-scoped pages need a student id. Staff accounts use Teacher tools
 * instead, so show a helpful pointer rather than an API error.
 */
export function StudentDataGate({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  if (!user) return null
  if (user.role === 'student' || user.role === 'parent') return <>{children}</>

  const allowed: Role[] = ['teacher', 'admin']
  return (
    <Card>
      <h2 className="text-lg font-semibold text-fg">This page shows one student’s data</h2>
      <p className="mt-1 text-sm text-muted">
        {allowed.includes(user.role) ? 'Staff accounts' : 'Your account'} can enter and review records from the
        staff tools.
      </p>
      <Link to="/teacher" className="mt-4 inline-block">
        <Button>Go to Teacher tools</Button>
      </Link>
    </Card>
  )
}
