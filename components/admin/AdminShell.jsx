'use client'

import { useEffect, useState, createContext, useContext } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  LayoutDashboard, Building2, Users, BarChart3, Cpu, KeyRound, UsersRound, LogOut, Menu, X, ShieldCheck, ShieldAlert, ShieldAlert, ShieldAlert
} from 'lucide-react'
import { adminApi, getAdminToken, clearAdminToken } from '@/lib/adminApi'
import { Loading } from '@/components/admin/ui'

const NAV = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard },
  { href: '/admin/companies', label: 'Companies', icon: Building2 },
  { href: '/admin/users', label: 'Users', icon: Users },
  { href: '/admin/analytics', label: 'Analytics & Usage', icon: BarChart3 },
  { href: '/admin/models', label: 'Model Activity', icon: Cpu },
  { href: '/admin/sessions', label: 'Login Sessions', icon: KeyRound },
  { href: '/admin/security', label: 'Security', icon: ShieldAlert },
  { href: '/admin/team', label: 'Admin Team', icon: UsersRound }
]

const AdminContext = createContext(null)
export const useAdmin = () => useContext(AdminContext)

function Logo() {
  return (
    <Link href="/admin" className="flex items-center gap-2.5">
      <div className="w-8 h-8 rounded-full bg-coral flex items-center justify-center">
        <ShieldCheck className="w-4 h-4 text-white" />
      </div>
      <div className="leading-tight">
        <div className="font-bold tracking-tight">BrandScope <span className="text-coral">AI</span></div>
        <div className="text-[10px] uppercase tracking-[0.2em] text-white/60 font-semibold">Admin Console</div>
      </div>
    </Link>
  )
}

export default function AdminShell({ children }) {
  const router = useRouter()
  const pathname = usePathname()
  const [admin, setAdmin] = useState(null)
  const [checking, setChecking] = useState(true)
  const [mobileOpen, setMobileOpen] = useState(false)

  // Verify the admin token server-side before rendering anything.
  useEffect(() => {
    if (!getAdminToken()) { router.replace('/admin/login'); return }
    adminApi.me()
      .then(d => setAdmin(d.admin))
      .catch(() => router.replace('/admin/login'))
      .finally(() => setChecking(false))
  }, [router])

  useEffect(() => { setMobileOpen(false) }, [pathname])

  const logout = async () => {
    await adminApi.logout().catch(() => {})
    clearAdminToken()
    router.replace('/admin/login')
  }

  if (checking || !admin) return <div className="min-h-screen bg-beige"><Loading label="Verifying admin access…" /></div>

  const isActive = (href) => (href === '/admin' ? pathname === '/admin' : pathname.startsWith(href))

  const nav = (
    <nav className="flex flex-col h-full">
      <div className="px-5 py-6 border-b border-white/10"><Logo /></div>
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={isActive(href) ? 'page' : undefined}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${isActive(href) ? 'bg-coral text-white' : 'text-white/70 hover:bg-white/10 hover:text-white'}`}
          >
            <Icon className="w-4 h-4" /> {label}
          </Link>
        ))}
      </div>
      <div className="p-3 border-t border-white/10">
        <div className="px-3 pb-3 text-xs text-white/50 truncate" title={admin.email}>Signed in as shared admin<br /><span className="text-white/80">{admin.email}</span></div>
        <button onClick={logout} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-white/70 hover:bg-white/10 hover:text-white transition">
          <LogOut className="w-4 h-4" /> Logout
        </button>
      </div>
    </nav>
  )

  return (
    <AdminContext.Provider value={{ admin, logout }}>
      <div className="min-h-screen bg-beige">
        {/* Desktop sidebar */}
        <aside className="hidden lg:block fixed inset-y-0 left-0 w-64 bg-charcoal text-white z-40">{nav}</aside>

        {/* Mobile top bar + drawer */}
        <header className="lg:hidden sticky top-0 z-40 bg-charcoal text-white flex items-center justify-between px-4 py-3">
          <Logo />
          <button onClick={() => setMobileOpen(true)} aria-label="Open menu" className="p-2"><Menu className="w-5 h-5" /></button>
        </header>
        {mobileOpen && (
          <div className="lg:hidden fixed inset-0 z-50">
            <div className="absolute inset-0 bg-charcoal/50" onClick={() => setMobileOpen(false)} />
            <aside className="absolute inset-y-0 left-0 w-72 bg-charcoal text-white">
              <button onClick={() => setMobileOpen(false)} aria-label="Close menu" className="absolute top-5 right-3 p-1 text-white/70"><X className="w-5 h-5" /></button>
              {nav}
            </aside>
          </div>
        )}

        <main className="lg:pl-64 min-w-0 overflow-x-hidden">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-8 lg:py-10">{children}</div>
        </main>
      </div>
    </AdminContext.Provider>
  )
}
