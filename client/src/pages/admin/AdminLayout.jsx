
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  Users,
  ClipboardCheck,
  ScrollText,
  FileSpreadsheet,
  ShieldCheck,
  LogOut,
  ChevronDown,
  Menu,
} from 'lucide-react'

const navigationItems = [
  {
    label: 'Overview',
    path: '/admin/overview',
    icon: LayoutDashboard,
  },
 {
  label: 'Provider Directory',
  path: '/admin/providers',
  icon: Users,
},
  {
    label: 'Review Queue',
    path: '/admin/review-queue',
    icon: ClipboardCheck,
  },
  {
    label: 'Audit Logs',
    path: '/admin/audit-logs',
    icon: ScrollText,
  },
  {
    label: 'Bulk Onboarding',
    path: '/admin/bulk-onboarding',
    icon: FileSpreadsheet,
  },
]

function AdminLayout() {
  const navigate = useNavigate()

  let admin = {}

  try {
    admin = JSON.parse(
      sessionStorage.getItem('workcred_admin_profile') || '{}'
    )
  } catch {
    admin = {}
  }

  const handleLogout = () => {
    sessionStorage.removeItem('workcred_admin_access_token')
    sessionStorage.removeItem('workcred_admin_profile')
    navigate('/admin/login', { replace: true })
  }

  const getInitials = (name) => {
    if (!name) return 'AD'

    return name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase()
  }

  return (
    <div className="min-h-screen bg-[#F4F7F6] text-[#172B2A]">
      {/* Mobile Header */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#E1E9E6] bg-white px-5 lg:hidden">
        <div className="flex items-center gap-2">
          <ShieldCheck size={25} className="text-[#176B63]" />
          <span className="text-lg font-bold tracking-tight">
            WORKCRED
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            document
              .getElementById('admin-sidebar')
              ?.classList.toggle('hidden')
          }}
          className="rounded-lg p-2 text-[#425653] hover:bg-[#F4F7F6]"
          aria-label="Toggle navigation"
        >
          <Menu size={22} />
        </button>
      </header>

      <div className="flex min-h-screen">
        {/* Sidebar */}
        <aside
          id="admin-sidebar"
          className="hidden w-64 shrink-0 border-r border-[#E1E9E6] bg-white lg:fixed lg:inset-y-0 lg:flex lg:flex-col"
        >
          {/* Brand */}
          <div className="flex h-20 items-center gap-3 border-b border-[#E1E9E6] px-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E5F3F0]">
              <ShieldCheck size={25} className="text-[#176B63]" />
            </div>

            <div>
              <h1 className="text-lg font-bold tracking-tight text-[#123B3A]">
                WORKCRED
              </h1>
              <p className="text-[11px] font-medium tracking-wide text-[#687B77]">
                OPERATIONS CONSOLE
              </p>
            </div>
          </div>

          {/* Navigation */}
          <div className="flex-1 px-4 py-7">
            <p className="mb-4 px-3 text-[10px] font-bold uppercase tracking-[0.15em] text-[#91A19C]">
              Workspace
            </p>

            <nav className="space-y-1.5">
              {navigationItems.map((item) => {
                const Icon = item.icon

                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${
                        isActive
                          ? 'bg-[#E5F3F0] text-[#176B63]'
                          : 'text-[#687B77] hover:bg-[#F4F7F6] hover:text-[#123B3A]'
                      }`
                    }
                  >
                    <Icon size={19} />
                    <span>{item.label}</span>
                  </NavLink>
                )
              })}
            </nav>
          </div>

          {/* Sidebar Footer */}
          <div className="border-t border-[#E1E9E6] p-4">
            <div className="mb-3 flex items-center gap-3 rounded-xl bg-[#F4F7F6] p-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#D8EBE6] text-xs font-bold text-[#176B63]">
                {getInitials(admin.name)}
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-[#172B2A]">
                  {admin.name || 'Admin Reviewer'}
                </p>
                <p className="truncate text-xs text-[#687B77]">
                  {admin.role?.replaceAll('_', ' ') || 'Operations'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-[#687B77] transition hover:bg-red-50 hover:text-red-600"
            >
              <LogOut size={18} />
              Sign Out
            </button>
          </div>
        </aside>

        {/* Main Application Area */}
        <main className="min-w-0 flex-1 lg:ml-64">
          {/* Desktop Topbar */}
          <header className="hidden h-20 items-center justify-between border-b border-[#E1E9E6] bg-white px-8 lg:flex">
            <div>
              <p className="text-sm text-[#687B77]">
                WORKCRED / Administration
              </p>
              <h2 className="mt-1 text-lg font-bold text-[#123B3A]">
                Operations Console
              </h2>
            </div>

            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-sm font-semibold text-[#172B2A]">
                  {admin.name || 'Admin Reviewer'}
                </p>
                <p className="text-xs text-[#687B77]">
                  {admin.role?.replaceAll('_', ' ') || 'Operations'}
                </p>
              </div>

              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E5F3F0] text-sm font-bold text-[#176B63]">
                {getInitials(admin.name)}
              </div>

              <ChevronDown size={16} className="text-[#687B77]" />
            </div>
          </header>

          {/* Nested Admin Pages */}
          <div className="p-5 sm:p-7 lg:p-8">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}

export default AdminLayout
