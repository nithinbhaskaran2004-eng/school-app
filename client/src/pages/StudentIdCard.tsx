import { Printer } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import type { StudentProfile } from '@schoolconnect/shared'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useChild } from '../lib/child'
import { useAsync } from '../lib/useAsync'
import { formatDate } from '../lib/format'
import { ACADEMIC_YEAR, SCHOOL, classLabel } from '../lib/school'
import { Avatar, Button, ErrorNote, PageHeader, Spinner } from '../components/ui'

export function StudentIdCard() {
  const { user } = useAuth()
  const { childId } = useChild()
  const studentId = user?.role === 'student' ? user.id : childId

  const { data, error, loading } = useAsync(
    () => (studentId ? api<{ profile: StudentProfile }>(`/students/${studentId}`) : Promise.resolve(null)),
    [studentId],
  )

  if (!studentId) return <ErrorNote>No student is linked to this account yet.</ErrorNote>
  if (error) return <ErrorNote>{error}</ErrorNote>
  if (loading && !data) return <Spinner label="Preparing card…" />
  if (!data) return null

  const profile = data.profile
  const qrValue = `schoolconnect://student/${profile.id}`

  return (
    <div>
      <div className="no-print">
        <PageHeader
          title="Student ID card"
          subtitle="Print it or save as PDF from the print dialog. Carry it on exam days."
          actions={
            <Button onClick={() => window.print()}>
              <Printer className="size-4" aria-hidden /> Print card
            </Button>
          }
        />
      </div>

      <div className="print-area mx-auto max-w-md overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
        <div className="flex items-center justify-between gap-3 bg-brand px-5 py-4 text-brandfg">
          <div>
            <p className="text-base font-bold leading-tight">{SCHOOL.name}</p>
            <p className="text-xs opacity-80">{SCHOOL.tagline}</p>
          </div>
          <p className="text-right text-[11px] font-semibold uppercase tracking-wide opacity-90">
            Student ID
            <span className="block font-normal normal-case">{ACADEMIC_YEAR}</span>
          </p>
        </div>

        <div className="flex gap-4 p-5">
          <Avatar name={profile.name} src={profile.photoUrl} size={88} />
          <div className="min-w-0 flex-1">
            <p className="text-lg font-bold leading-tight text-fg">{profile.name}</p>
            <p className="text-sm text-muted">{classLabel(profile.className, profile.section)}</p>
            <dl className="mt-2 space-y-1 text-xs">
              <div className="flex gap-2">
                <dt className="w-20 shrink-0 text-muted">Roll no.</dt>
                <dd className="font-semibold text-fg">{profile.rollNo}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="w-20 shrink-0 text-muted">Admission</dt>
                <dd className="font-semibold text-fg">{profile.admissionNo}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="w-20 shrink-0 text-muted">Blood group</dt>
                <dd className="font-semibold text-fg">{profile.bloodGroup || '—'}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="w-20 shrink-0 text-muted">Date of birth</dt>
                <dd className="font-semibold text-fg">{formatDate(profile.dateOfBirth)}</dd>
              </div>
            </dl>
          </div>
          <div className="hidden shrink-0 self-end sm:block">
            <QRCodeSVG value={qrValue} size={72} bgColor="transparent" fgColor="currentColor" className="text-fg" />
          </div>
        </div>

        <div className="flex items-end justify-between gap-3 border-t border-border px-5 py-3 text-[11px] text-muted">
          <div>
            <p>{SCHOOL.address}</p>
            <p>
              {SCHOOL.phone} · {SCHOOL.email}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <p className="font-semibold text-fg">Valid until</p>
            <p>{SCHOOL.idValidUntil}</p>
          </div>
        </div>
      </div>

      <p className="no-print mx-auto mt-3 max-w-md text-center text-xs text-muted">
        The QR code holds only the student ID — no personal details — so it can be scanned at the gate.
      </p>
    </div>
  )
}
