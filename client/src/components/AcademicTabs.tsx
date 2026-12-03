import { NavLink } from 'react-router-dom'

const tabs = [
  { to: '/homework', label: 'Homework' },
  { to: '/assignments', label: 'Assignments' },
  { to: '/marks', label: 'Marks' },
  { to: '/notes', label: 'Notes' },
]

export function AcademicTabs() {
  return (
    <div className="mb-5 overflow-x-auto">
      <nav className="inline-flex min-w-full gap-1 rounded-xl border border-border bg-surface p-1 sm:min-w-0" aria-label="Academics sections">
        {tabs.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            className={({ isActive }) =>
              `flex-1 whitespace-nowrap rounded-lg px-3 py-2 text-center text-sm font-semibold transition-colors sm:flex-none ${
                isActive ? 'bg-brandsoft text-brandstrong' : 'text-muted hover:text-fg'
              }`
            }
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
