import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Brain,
  ClipboardList,
  FilePlus2,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';

interface DashboardLayoutProps {
  title: string;
  breadcrumb: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}

export function DashboardLayout({
  title,
  breadcrumb,
  action,
  children,
}: DashboardLayoutProps) {
  const { profile, demoMode, demoRole, enableDemoMode, disableDemoMode, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const isAdmin = profile?.role === 'admin';

  const navItems = isAdmin
    ? [
        { to: '/admin', label: 'Admin Dashboard', icon: LayoutDashboard },
        { to: '/all-reports', label: 'All Campus Reports', icon: ClipboardList },
        { to: '/intelligence', label: 'Campus Intelligence', icon: Brain },
        { to: '/submit-report', label: 'Submit Issue', icon: FilePlus2 },
      ]
    : [
        { to: '/student', label: 'Student Dashboard', icon: LayoutDashboard },
        { to: '/submit-report', label: 'Submit Report', icon: FilePlus2 },
        { to: '/my-reports', label: 'My Reports', icon: ClipboardList },
      ];

  const handleSignOut = async () => {
    await logout();
    navigate('/');
  };

  const handleSwitchDemoRole = () => {
    const nextRole = demoRole === 'admin' ? 'student' : 'admin';
    enableDemoMode(nextRole);
    navigate(nextRole === 'admin' ? '/admin' : '/student');
  };

  const renderNavContent = () => (
    <div className="flex flex-col h-full">
      <div className="h-16 px-6 flex items-center justify-between border-b border-slate-800">
        <Link
          to="/"
          className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap"
        >
          CampusPulse
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-md"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-4 py-5 flex-1 overflow-y-auto">
        <p className="px-3 mb-2 text-xs font-medium text-slate-400">
          {isAdmin ? 'Administration' : 'Student Portal'}
        </p>
        <nav className="space-y-1" aria-label="Workspace navigation">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        {isAdmin && (
          <div className="mt-8 pt-6 border-t border-slate-800 px-3">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0" />
              <span>Verified Admin Access</span>
            </div>
            <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
              Role permissions are enforced via Firestore security rules.
            </p>
          </div>
        )}
      </div>

      <div className="p-4 border-t border-slate-800">
        <div className="px-2 mb-3">
          <p className="text-sm font-medium text-white truncate">{profile?.name || 'User'}</p>
          <p className="text-xs text-slate-400 truncate">{profile?.email}</p>
          <p className="text-xs text-blue-300 mt-0.5 capitalize">{profile?.role} account</p>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>{demoMode ? 'Exit Demo Mode' : 'Sign Out'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 bg-slate-900 text-slate-100 shrink-0 fixed inset-y-0 left-0 z-30">
        {renderNavContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[80vw] bg-slate-900 text-slate-100 h-full z-10">
            {renderNavContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {demoMode && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                <strong>Sample Demonstration Mode:</strong> Viewing isolated sample campus records (not stored in Firestore or mixed with real student reports).
              </span>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={handleSwitchDemoRole}
                className="font-medium text-blue-800 hover:text-blue-950 underline underline-offset-2 whitespace-nowrap"
              >
                Switch to {demoRole === 'admin' ? 'Student' : 'Admin'} Demo
              </button>
              <button
                type="button"
                onClick={() => {
                  disableDemoMode();
                  navigate('/login');
                }}
                className="px-2.5 py-1 bg-white border border-amber-300 rounded text-amber-950 hover:bg-amber-100 font-medium whitespace-nowrap"
              >
                Use Live Account
              </button>
            </div>
          </div>
        )}

        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-xs text-slate-500 truncate">{breadcrumb}</p>
              <h1 className="text-base sm:text-lg font-semibold text-slate-900 truncate">{title}</h1>
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {action && <div>{action}</div>}
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{demoMode ? 'Exit Demo' : 'Logout'}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
