import { Mail, Phone, ShieldAlert } from 'lucide-react'
import type { ParentContact, StudentProfile } from '@schoolconnect/shared'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useChild } from '../lib/child'
import { useAsync } from '../lib/useAsync'
import { Avatar, Card, ErrorNote, PageHeader, Spinner } from '../components/ui'

export function ParentInfo() {
  const { user } = useAuth()
  const { childId } = useChild()
  const studentId = user?.role === 'student' ? user.id : childId

  const { data, error, loading } = useAsync(
    () =>
      studentId
        ? api<{ profile: StudentProfile; parents: ParentContact[] }>(`/students/${studentId}`)
        : Promise.resolve(null),
    [studentId],
  )

  if (!studentId) return <ErrorNote>No student is linked to this account yet.</ErrorNote>
  if (error) return <ErrorNote>{error}</ErrorNote>
  if (loading && !data) return <Spinner label="Loading guardian details…" />
  if (!data) return null

  return (
    <div>
      <PageHeader
        title="Parent info"
        subtitle={`Guardians and emergency contacts for ${data.profile.name}.`}
      />

      <div className="space-y-4">
        {data.parents.length === 0 && <p className="text-sm text-muted">No guardian is linked to this student yet.</p>}

        {data.parents.map((parent) => (
          <Card key={parent.id}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Avatar name={parent.name} size={52} />
                <div>
                  <p className="font-semibold text-fg">{parent.name}</p>
                  <p className="text-sm text-muted">{parent.relationship}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href={`tel:${parent.phone.replace(/\s/g, '')}`}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-border px-3 text-sm font-medium text-fg hover:bg-surface2"
                >
                  <Phone className="size-4" aria-hidden /> Call
                </a>
                <a
                  href={`mailto:${parent.email}`}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-border px-3 text-sm font-medium text-fg hover:bg-surface2"
                >
                  <Mail className="size-4" aria-hidden /> Email
                </a>
              </div>
            </div>
            <dl className="mt-4 grid gap-3 border-t border-border pt-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted">Phone</dt>
                <dd className="mt-0.5 font-medium text-fg">{parent.phone || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted">Email</dt>
                <dd className="mt-0.5 break-all font-medium text-fg">{parent.email}</dd>
              </div>
            </dl>
          </Card>
        ))}

        {data.parents[0] && (
          <Card className="border-warning/40 bg-warningsoft">
            <div className="flex items-start gap-3">
              <ShieldAlert className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden />
              <div>
                <p className="font-semibold text-fg">Emergency contact</p>
                <p className="mt-0.5 text-sm text-fg">
                  {data.parents[0].emergencyName || 'Not recorded'}
                  {data.parents[0].emergencyRelation ? ` (${data.parents[0].emergencyRelation})` : ''}
                </p>
                <p className="text-sm text-muted">{data.parents[0].emergencyPhone || 'No number on file'}</p>
                <p className="mt-2 text-xs text-muted">
                  To change these details, contact the school office so the record can be verified.
                </p>
              </div>
            </div>
          </Card>
        )}
      </div>
    </div>
  )
}
