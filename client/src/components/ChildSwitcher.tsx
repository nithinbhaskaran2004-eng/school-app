import { Users } from 'lucide-react'
import { useChild } from '../lib/child'

/** Shown only for parents with more than one child. */
export function ChildSwitcher() {
  const { children, childId, setChildId } = useChild()
  if (children.length === 0) return null

  if (children.length === 1) {
    const only = children[0]
    return (
      <span className="hidden items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2 text-sm sm:inline-flex">
        <Users className="size-4 text-muted" aria-hidden />
        <span className="font-medium text-fg">{only.name}</span>
        <span className="text-muted">
          {only.className}
          {only.section ? `-${only.section}` : ''}
        </span>
      </span>
    )
  }

  return (
    <div className="flex items-center gap-2">
      <label htmlFor="child-switcher" className="sr-only">
        Viewing child
      </label>
      <Users className="size-4 shrink-0 text-muted" aria-hidden />
      <select
        id="child-switcher"
        value={childId ?? ''}
        onChange={(event) => setChildId(event.target.value)}
        className="max-w-[11rem] rounded-xl border border-border bg-surface px-2.5 py-2 text-sm font-medium text-fg focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand"
      >
        {children.map((child) => (
          <option key={child.id} value={child.id}>
            {child.name}
          </option>
        ))}
      </select>
    </div>
  )
}
