import { Link } from 'react-router-dom'
import { LogOut, Monitor, Moon, Sun } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { useTheme, type ThemeMode } from '../lib/theme'
import { ACADEMIC_YEAR, SCHOOL } from '../lib/school'
import { Avatar, Button, Card, PageHeader } from '../components/ui'

const THEME_OPTIONS: { value: ThemeMode; label: string; icon: typeof Sun; hint: string }[] = [
  { value: 'light', label: 'Light', icon: Sun, hint: 'Always use the light theme' },
  { value: 'dark', label: 'Dark', icon: Moon, hint: 'Always use the dark theme' },
  { value: 'system', label: 'System', icon: Monitor, hint: 'Follow this device setting' },
]

export function SettingsPage() {
  const { user, signOut } = useAuth()
  const { mode, setMode } = useTheme()

  if (!user) return null

  return (
    <div>
      <PageHeader title="Settings" subtitle="Appearance and account details." />

      <div className="space-y-4">
        <Card>
          <h2 className="text-base font-semibold text-fg">Appearance</h2>
          <p className="mt-1 text-sm text-muted">Your choice is saved on this device.</p>
          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            {THEME_OPTIONS.map((option) => {
              const Icon = option.icon
              const active = mode === option.value
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setMode(option.value)}
                  aria-pressed={active}
                  className={`flex items-start gap-3 rounded-xl border p-3 text-left transition-colors ${
                    active ? 'border-brandstrong bg-brandsoft' : 'border-border hover:bg-surface2'
                  }`}
                >
                  <Icon className={`mt-0.5 size-5 ${active ? 'text-brandstrong' : 'text-muted'}`} aria-hidden />
                  <span>
                    <span className={`block text-sm font-semibold ${active ? 'text-brandstrong' : 'text-fg'}`}>
                      {option.label}
                    </span>
                    <span className="block text-xs text-muted">{option.hint}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-semibold text-fg">Account</h2>
          <div className="mt-3 flex items-center gap-3">
            <Avatar name={user.name} size={48} />
            <div className="min-w-0">
              <p className="font-semibold text-fg">{user.name}</p>
              <p className="truncate text-sm text-muted">{user.email}</p>
              <p className="text-xs capitalize text-muted">{user.role} account</p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link to="/help">
              <Button variant="secondary" size="sm">
                Need help?
              </Button>
            </Link>
            <Button variant="danger" size="sm" onClick={signOut}>
              <LogOut className="size-4" aria-hidden /> Sign out
            </Button>
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-semibold text-fg">About</h2>
          <p className="mt-1 text-sm text-muted">
            {SCHOOL.name} · SchoolConnect {ACADEMIC_YEAR}. For account changes, contact the school office at{' '}
            {SCHOOL.phone} or {SCHOOL.email}.
          </p>
          <p className="mt-2 text-xs text-muted">
            Theme colours, school name and contact details live in <code>client/src/styles.css</code> and{' '}
            <code>client/src/lib/school.ts</code>.
          </p>
        </Card>
      </div>
    </div>
  )
}
