'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ShieldCheck, Loader2 } from 'lucide-react'
import { adminApi, getAdminToken, ADMIN_TOKEN_KEY } from '@/lib/adminApi'

export default function AdminLoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (getAdminToken()) {
      adminApi.me().then(() => router.replace('/admin')).catch(() => {})
    }
  }, [router])

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const data = await adminApi.login(email, password)
      localStorage.setItem(ADMIN_TOKEN_KEY, data.token)
      router.replace('/admin')
    } catch (err) {
      setError(err.message || 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-beige">
      <div className="hidden lg:flex flex-col justify-between bg-charcoal text-white p-12">
        <Link href="/" className="font-bold text-xl">BrandScope <span className="text-coral">AI</span></Link>
        <div>
          <div className="text-xs font-bold uppercase tracking-[0.2em] text-coral-light mb-4">Admin Console</div>
          <h1 className="font-display text-5xl font-bold leading-tight">Platform-wide insight,<br />one secure console.</h1>
          <p className="text-white/60 mt-4 max-w-md">Monitor registrations, logins and real model activity across Brand Consistency and CTR Prediction.</p>
        </div>
        <div className="text-xs text-white/40">Restricted area · authorised project administrators only</div>
      </div>

      <div className="flex items-center justify-center p-6">
        <form onSubmit={submit} className="w-full max-w-sm bg-white rounded-2xl border border-border p-8">
          <div className="w-12 h-12 rounded-xl bg-coral/10 text-coral flex items-center justify-center mb-5">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h2 className="font-display text-2xl font-bold">Admin sign in</h2>
          <p className="text-sm text-muted mt-1 mb-6">Use the shared BrandScope admin account.</p>

          <label className="block text-sm font-medium mb-1.5" htmlFor="email">Email</label>
          <input id="email" type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)}
            className="w-full h-11 rounded-lg border border-border px-3 text-sm mb-4 focus:outline-none focus:ring-2 focus:ring-coral" />

          <label className="block text-sm font-medium mb-1.5" htmlFor="password">Password</label>
          <input id="password" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)}
            className="w-full h-11 rounded-lg border border-border px-3 text-sm mb-4 focus:outline-none focus:ring-2 focus:ring-coral" />

          {error && <p className="text-sm text-red-700 mb-4" role="alert">{error}</p>}

          <button type="submit" disabled={loading}
            className="w-full h-11 rounded-lg bg-coral text-white font-semibold hover:bg-coral-dark transition disabled:opacity-60 inline-flex items-center justify-center gap-2">
            {loading && <Loader2 className="w-4 h-4 animate-spin" />} Sign in
          </button>
          <p className="text-xs text-muted mt-6 text-center"><Link href="/" className="hover:text-coral">← Back to BrandScope AI</Link></p>
        </form>
      </div>
    </div>
  )
}
