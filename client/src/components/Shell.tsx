import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { ChevronLeft, GraduationCap, LogOut, Moon, PanelLeft, Sun } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { useTheme } from '../lib/theme'
import { bottomNav, visibleGroups } from '../lib/nav'
import { Avatar, cx } from './ui'
import { ChildSwitcher } from './ChildSwitcher'

const SIDEBAR_KEY = 'schoolconnect.sidebar.collapsed'

export function Shell() {
  const { user, signOut } = useAuth()
  const { resolved, setMode } = useTheme()
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(SIDEBAR_KEY) === '1')

  if (!user) return null
  const groups = visibleGroups(user.role)

  const toggleSidebar = () => {
    setCollapsed((value) => {
      localStorage.setItem(SIDEBAR_KEY, value ? '0' : '1')
      return !value
    })
  }

  return (
    <div className="min-h-dvh bg-bg">
      {/* Sidebar (desktop) */}
      <aside
        className={cx(
          'no-print fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-border bg-surface transition-[width] duration-200 lg:flex',
          collapsed ? 'w-[76px]' : 'w-64',
        )}
        aria-label="Main navigation"
      >
        <div className={cx('flex items-center gap-2 px-4 py-5', collapsed && 'justify-center px-2')}>
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand text-brandfg">
            <GraduationCap className="size-6" aria-hidden />
          </span>
          {!collapsed && (
            <span className="truncate">
              <span className="block text-base font-bold leading-tight text-fg">SchoolConnect</span>
              <span className="block text-xs text-muted">Brightwood School</span>
            </span>
          )}
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-2 pb-4">
          {groups.map((group) => (
            <div key={group.title}>
              {!collapsed && (
                <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted">
                  {group.title}
                </p>
              )}
              <ul className="space-y-0.5">
                {group.items.map((item) => (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.to === '/'}
                      title={item.label}
                      className={({ isActive }) =>
                        cx(
                          'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                          collapsed && 'justify-center px-0',
                          isActive
                            ? 'bg-brandsoft text-brandstrong'
                            : 'text-muted hover:bg-surface2 hover:text-fg',
                        )
                      }
                    >
                      <item.icon className="size-5 shrink-0" aria-hidden />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className={cx('border-t border-border p-3', collapsed && 'px-2')}>
          <div className={cx('flex items-center gap-2', collapsed && 'flex-col')}>
            <Link to="/profile" className="flex min-w-0 flex-1 items-center gap-2 rounded-xl p-1 hover:bg-surface2">
              <Avatar name={user.name} size={36} />
              {!collapsed && (
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-fg">{user.name}</span>
                  <span className="block truncate text-xs capitalize text-muted">{user.role}</span>
                </span>
              )}
            </Link>
            <button
              type="button"
              onClick={signOut}
              title="Sign out"
              className="rounded-xl p-2 text-muted hover:bg-surface2 hover:text-fg"
            >
              <LogOut className="size-5" aria-hidden />
              <span className="sr-only">Sign out</span>
            </button>
          </div>
          <button
            type="button"
            onClick={toggleSidebar}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl px-2 py-2 text-xs font-medium text-muted hover:bg-surface2 hover:text-fg"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeft className="size-4" /> : <ChevronLeft className="size-4" />}
            {!collapsed && 'Collapse'}
          </button>
        </div>
      </aside>

      {/* Top bar */}
      <header
        className={cx(
          'no-print sticky top-0 z-20 border-b border-border bg-bg/90 backdrop-blur lg:ml-0',
          collapsed ? 'lg:pl-[76px]' : 'lg:pl-64',
        )}
      >
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2 lg:hidden">
            <span className="flex size-9 items-center justify-center rounded-lg bg-brand text-brandfg">
              <GraduationCap className="size-5" aria-hidden />
            </span>
            <span className="text-base font-bold text-fg">SchoolConnect</span>
          </Link>
          <div className="hidden lg:block">{user.role === 'parent' && <ChildSwitcher />}</div>
          <div className="flex items-center gap-2">
            <div className="lg:hidden">{user.role === 'parent' && <ChildSwitcher />}</div>
            <button
              type="button"
              onClick={() => setMode(resolved === 'dark' ? 'light' : 'dark')}
              className="rounded-xl border border-border bg-surface p-2.5 text-muted hover:text-fg"
              aria-label={resolved === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {resolved === 'dark' ? <Sun className="size-5" /> : <Moon className="size-5" />}
            </button>
            <Link
              to="/profile"
              className="hidden items-center gap-2 rounded-xl border border-border bg-surface px-2 py-1.5 hover:bg-surface2 sm:flex"
            >
              <Avatar name={user.name} size={28} />
              <span className="max-w-[9rem] truncate text-sm font-medium text-fg">{user.name}</span>
            </Link>
          </div>
        </div>
      </header>

      <main
        className={cx(
          'mx-auto w-full max-w-6xl px-4 pb-28 pt-5 sm:px-6 lg:pb-12 lg:pt-8',
          collapsed ? 'lg:pl-[76px]' : 'lg:pl-64',
        )}
      >
        <div className="lg:mx-auto lg:max-w-5xl">
          <Outlet />
        </div>
      </main>

      {/* Bottom navigation (mobile) */}
      <nav
        className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
        aria-label="Main navigation"
      >
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {bottomNav.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  cx(
                    'flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 py-2 text-[11px] font-medium',
                    isActive ? 'text-brandstrong' : 'text-muted hover:text-fg',
                  )
                }
              >
                <item.icon className="size-5" aria-hidden />
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
