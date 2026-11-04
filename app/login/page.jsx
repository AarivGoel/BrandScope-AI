'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/app/providers'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowRight, Sparkles, Loader2, AlertCircle } from 'lucide-react'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const { login } = useAuth()
  const router = useRouter()

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!email || !password) return
    setLoading(true)
    setError('')
    try {
      await login(email, password)
      router.push('/dashboard')
    } catch (err) {
      setError(err.message || 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="pt-24 min-h-screen bg-radial-coral flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-md">
        <Card className="border-border glow-shadow">
          <CardHeader className="text-center">
            <div className="flex items-center justify-center gap-2.5 mb-4">
              <div className="w-8 h-8 rounded-full bg-coral flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <div className="font-bold text-xl">BrandScope <span className="text-coral">AI</span></div>
            </div>
            <CardTitle className="font-display text-2xl">Welcome back</CardTitle>
            <p className="text-sm text-muted">Sign in to your dashboard</p>
          </CardHeader>
          <CardContent>
            {error && (
              <div className="flex items-center gap-2 p-3 mb-4 rounded-lg bg-red-50 border border-red-100 text-red-700 text-sm">
                <AlertCircle className="w-4 h-4 shrink-0" />{error}
              </div>
            )}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label className="text-sm font-medium">Email</Label>
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" className="mt-1.5" required />
              </div>
              <div>
                <Label className="text-sm font-medium">Password</Label>
                <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="mt-1.5" required />
              </div>
              <Button type="submit" disabled={loading} className="w-full bg-coral text-white hover:bg-coral-dark h-11">
                {loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Signing in...</> : <>Log In <ArrowRight className="w-4 h-4 ml-2" /></>}
              </Button>
            </form>
            <div className="text-center text-sm text-muted mt-6">
              Don&apos;t have an account?{' '}
              <button onClick={() => router.push('/register')} className="text-coral font-semibold hover:underline">Sign up</button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
