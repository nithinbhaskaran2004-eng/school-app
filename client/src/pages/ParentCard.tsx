import { Printer, ShieldCheck } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import type { ParentContact, StudentProfile } from '@schoolconnect/shared'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useChild } from '../lib/child'
import { useAsync } from '../lib/useAsync'
import { classLabel, SCHOOL } from '../lib/school'
import { Avatar, Button, ErrorNote, PageHeader, Spinner } from '../components/ui'

/**
 * Gate pickup card for a parent. The QR encodes the parent and child ids so
 * the office can verify a collection without reading personal details.
 */
export function ParentCard() {
  const { user } = useAuth()
  const { childId } = useChild()

  const { data, error, loading } = useAsync(
    () =>
      childId
        ? api<{ profile: StudentProfile; parents: ParentContact[] }>(`/students/${childId}`)
        : Promise.resolve(null),
    [childId],
  )

  if (!childId) return <ErrorNote>No student is linked to this account yet.</ErrorNote>
  if (error) return <ErrorNote>{error}</ErrorNote>
  if (loading && !data) return <Spinner label="Preparing card…" />
  if (!data || !user) return null

  const profile = data.profile
  const contact = data.parents.find((p) => p.email === user.email) ?? data.parents[0]
  const qrValue = `schoolconnect://pickup/${user.id}/${profile.id}`

  return (
    <div>
      <div className="no-print">
        <PageHeader
          title="Parent card"
          subtitle="Show this card at the gate when collecting your child."
          actions={
            <Button onClick={() => window.print()}>
              <Printer className="size-4" aria-hidden /> Print card
            </Button>
          }
        />
      </div>

      <div className="print-area mx-auto max-w-md overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
        <div className="flex items-center justify-between gap-3 bg-fg px-5 py-4 text-bg">
          <div>
            <p className="text-base font-bold leading-tight">{SCHOOL.name}</p>
            <p className="text-xs opacity-80">Authorised pickup card</p>
          </div>
          <ShieldCheck className="size-8 opacity-80" aria-hidden />
        </div>

        <div className="flex gap-4 p-5">
          <Avatar name={user.name} size={72} />
          <div className="min-w-0 flex-1">
            <p className="text-lg font-bold leading-tight text-fg">{user.name}</p>
            <p className="text-sm text-muted">{contact?.relationship ?? 'Parent / guardian'}</p>
            <p className="mt-2 text-xs text-muted">Authorised to collect</p>
            <p className="font-semibold text-fg">{profile.name}</p>
            <p className="text-sm text-muted">
              {classLabel(profile.className, profile.section)} · Roll {profile.rollNo}
            </p>
          </div>
          <div className="hidden shrink-0 self-end sm:block">
            <QRCodeSVG value={qrValue} size={72} bgColor="transparent" fgColor="currentColor" className="text-fg" />
          </div>
        </div>

        <div className="border-t border-border px-5 py-3 text-[11px] text-muted">
          <p>
            {SCHOOL.phone} · {SCHOOL.email}
          </p>
          <p className="mt-1">
            If this card is lost, inform the school office. Anyone collecting a child must be listed on the student
            record.
          </p>
        </div>
      </div>

      <p className="no-print mx-auto mt-3 max-w-md text-center text-xs text-muted">
        The QR code contains only account ids, which the office verifies against its records.
      </p>
    </div>
  )
}
