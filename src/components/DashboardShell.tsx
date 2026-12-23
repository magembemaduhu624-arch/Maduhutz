import { useState, type ReactNode } from 'react';
import { BookOpen, LogOut, Menu, UserCircle2, X } from 'lucide-react';
import type { User } from '../types.ts';

export interface NavItem {
  id: string;
  label: string;
  icon: ReactNode;
  badge?: number;
}

interface DashboardShellProps {
  user: User;
  navItems: NavItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  onLogout: () => void;
  onProfileClick?: () => void;
  children: ReactNode;
}

const ROLE_LABEL: Record<User['role'], string> = {
  admin: 'Admin',
  librarian: 'Librarian',
  student: 'Student',
};

export function DashboardShell({
  user,
  navItems,
  activeTab,
  onSelectTab,
  onLogout,
  onProfileClick,
  children,
}: DashboardShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleSelect = (id: string) => {
    setSidebarOpen(false);
    onSelectTab(id);
  };

  return (
    <div className="min-h-screen flex bg-[#f3f6fa] text-[#0f1f38]">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Deep Navy Sidebar — reproduces Screens 3, 4, 5, 6 */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-60 bg-[#0b2241] text-white flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 shrink-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <BookOpen className="w-6 h-6 text-white shrink-0" />
            <div className="leading-tight min-w-0">
              <p className="font-display font-bold text-base tracking-tight truncate">Library</p>
              <p className="font-display font-medium text-xs text-sky-200 truncate">System</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-md text-white/80 hover:text-white hover:bg-white/10"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Sidebar navigation">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-md text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#1565d8] text-white shadow-sm'
                    : 'text-white/80 hover:text-white hover:bg-white/10'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="shrink-0">{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`text-xs font-semibold px-1.5 py-0.5 rounded tabular-nums ${
                      active ? 'bg-white/25 text-white' : 'bg-[#1565d8] text-white'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10">
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-md text-sm font-medium text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar matching reference screenshot */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 shrink-0">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden p-2 -ml-2 rounded-md text-slate-600 hover:bg-slate-100 cursor-pointer"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="hidden lg:block text-sm text-slate-500">
            {ROLE_LABEL[user.role]} Workspace · <span className="font-mono text-xs">{user.memberCode}</span>
          </div>

          <div className="flex items-center gap-3 ml-auto">
            <span className="text-sm font-medium text-slate-700 truncate max-w-[240px] sm:max-w-none">
              Welcome, {user.fullName} ({ROLE_LABEL[user.role]})
            </span>
            <button
              type="button"
              onClick={onProfileClick}
              disabled={!onProfileClick}
              className="w-9 h-9 rounded-full bg-[#ebf2fa] text-[#0b2241] flex items-center justify-center shrink-0 hover:bg-[#d9e5f3] disabled:cursor-default transition-colors cursor-pointer"
              aria-label="Account profile"
            >
              <UserCircle2 className="w-6 h-6" />
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
