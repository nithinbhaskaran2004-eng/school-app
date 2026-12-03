import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Contact, IdCard, Mail, MapPin, Phone, User } from 'lucide-react'
import type { ParentContact, StudentProfile } from '@schoolconnect/shared'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useChild } from '../lib/child'
import { useAsync } from '../lib/useAsync'
import { formatDate } from '../lib/format'
import { classLabel } from '../lib/school'
import { Avatar, Button, Card, ErrorNote, PageHeader, Spinner } from '../components/ui'
import { StudentDataGate } from '../components/RoleGate'

export function Profile() {
  return (
    <StudentDataGate>
      <ProfileBody />
    </StudentDataGate>
  )
}

function ProfileBody() {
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
  if (loading && !data) return <Spinner label="Loading profile…" />
  if (!data) return null

  const profile = data.profile
  const primary = data.parents[0]

  return (
    <div>
      <PageHeader
        title="Student profile"
        subtitle="Personal and class details on record with the school office."
        actions={
          <>
            <Link to="/profile/id-card">
              <Button variant="secondary" size="sm">
                <IdCard className="size-4" aria-hidden /> ID card
              </Button>
            </Link>
            <Link to="/profile/parent">
              <Button variant="secondary" size="sm">
                <Contact className="size-4" aria-hidden /> Parent info
              </Button>
            </Link>
          </>
        }
      />

      <Card>
        <div className="flex flex-wrap items-center gap-4">
          <Avatar name={profile.name} src={profile.photoUrl} size={72} />
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-fg">{profile.name}</h2>
            <p className="text-sm text-muted">
              {classLabel(profile.className, profile.section)} · Roll {profile.rollNo}
            </p>
            <p className="mt-0.5 text-xs text-muted">Admission no. {profile.admissionNo}</p>
          </div>
        </div>

        <dl className="mt-5 grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
          <Detail icon={<User className="size-4" />} label="Date of birth" value={formatDate(profile.dateOfBirth)} />
          <Detail icon={<User className="size-4" />} label="Blood group" value={profile.bloodGroup || '—'} />
          <Detail icon={<User className="size-4" />} label="Class teacher" value={profile.classTeacher ?? 'Not assigned'} />
          <Detail icon={<Mail className="size-4" />} label="School email" value={profile.email} />
          <Detail icon={<MapPin className="size-4" />} label="Address" value={profile.address || '—'} />
          <Detail
            icon={<Phone className="size-4" />}
            label="Primary contact"
            value={primary ? `${primary.name} (${primary.relationship}) · ${primary.phone}` : '—'}
          />
        </dl>
      </Card>
    </div>
  )
}

function Detail({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 text-muted">{icon}</span>
      <div>
        <dt className="text-xs uppercase tracking-wide text-muted">{label}</dt>
        <dd className="mt-0.5 font-medium text-fg">{value}</dd>
      </div>
    </div>
  )
}
