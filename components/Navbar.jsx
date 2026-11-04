'use client'

import Link from 'next/link'
import { useAuth } from '@/app/providers'
import { Button } from '@/components/ui/button'
import { LogOut, Sparkles } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

const Logo = () => (
  <Link href="/" className="flex items-center gap-2.5">
    <div className="relative w-8 h-8 rounded-full bg-coral flex items-center justify-center">
      <div className="w-3.5 h-3.5 bg-coral rounded-full absolute" style={{
        boxShadow: '0 -7px 0 -3px #E67E5F, 0 7px 0 -3px #E67E5F, 7px 0 0 -3px #E67E5F, -7px 0 0 -3px #E67E5F, 5px -5px 0 -3px #E67E5F, -5px 5px 0 -3px #E67E5F, 5px 5px 0 -3px #E67E5F, -5px -5px 0 -3px #E67E5F'
      }} />
    </div>
    <div className="font-bold text-xl tracking-tight">
      BrandScope <span className="text-coral">AI</span>
    </div>
  </Link>
)

export default function Navbar() {
  const { user, logout } = useAuth()
  const router = useRouter()
  const [mobileOpen, setMobileOpen] = useState(false)

  const handleLogout = () => {
    logout()
    router.push('/')
  }

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 backdrop-blur-md bg-white/90 border-b border-border">
      <div className="max-w-7xl mx-auto px-6 lg:px-12 py-4 flex items-center justify-between">
        <Logo />

        <div className="hidden md:flex gap-8 items-center text-sm font-medium text-muted">
          <Link href="/#features" className="hover:text-charcoal transition-colors">Features</Link>
          <Link href="/#about" className="hover:text-charcoal transition-colors">About</Link>
          <Link href="/#team" className="hover:text-charcoal transition-colors">Team</Link>
          <Link href="/contact" className="hover:text-charcoal transition-colors">Contact</Link>
          {user && (
            <>
              <Link href="/history" className="hover:text-charcoal transition-colors">History</Link>
              <Link href="/ai-insights" className="hover:text-charcoal transition-colors">AI Insights</Link>
            </>
          )}
        </div>

        <div className="flex items-center gap-3">
          {user ? (
            <>
              <Button onClick={() => router.push('/dashboard')} className="bg-charcoal text-white hover:bg-charcoal-light hidden sm:flex">
                Dashboard
              </Button>
              <Button variant="ghost" size="icon" onClick={handleLogout}>
                <LogOut className="w-4 h-4" />
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" onClick={() => router.push('/login')}>Log In</Button>
              <Button onClick={() => router.push('/register')} className="bg-coral text-white hover:bg-coral-dark">
                Get Started
              </Button>
            </>
          )}
        </div>
      </div>
    </nav>
  )
}
