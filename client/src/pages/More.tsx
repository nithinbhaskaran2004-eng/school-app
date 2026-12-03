import { Link } from 'react-router-dom'
import { LogOut } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { visibleGroups } from '../lib/nav'
import { Avatar, Button, Card, PageHeader } from '../components/ui'

/** Mobile hub: every section of the app in one place. */
export function More() {
  const { user, signOut } = useAuth()
  if (!user) return null
  const groups = visibleGroups(user.role)

  return (
    <div>
      <PageHeader title="More" subtitle="Everything else, in one place." />

      <Card className="mb-5 flex items-center gap-3">
        <Avatar name={user.name} size={48} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-fg">{user.name}</p>
          <p className="truncate text-sm text-muted">{user.email}</p>
        </div>
        <Button variant="secondary" size="sm" onClick={signOut}>
          <LogOut className="size-4" aria-hidden /> Sign out
        </Button>
      </Card>

      <div className="space-y-5">
        {groups.map((group) => (
          <div key={group.title}>
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">{group.title}</h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {group.items.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="flex min-h-20 flex-col justify-between gap-2 rounded-2xl border border-border bg-surface p-3 hover:border-brandstrong/50"
                >
                  <item.icon className="size-5 text-brandstrong" aria-hidden />
                  <span>
                    <span className="block text-sm font-semibold text-fg">{item.label}</span>
                    {item.description && <span className="block text-xs text-muted">{item.description}</span>}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
