'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/app/providers'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { ArrowRight, Sparkles, Loader2, AlertCircle, Wand2 } from 'lucide-react'
import { api } from '@/lib/api'

const SEGMENTS = ['Health','Home','Technology','Food','Fashion','Education','Entertainment','Finance','Travel','E-Commerce','B2B','Real Estate']

export default function RegisterPage() {
  const [form, setForm] = useState({ company: '', email: '', password: '', segment: '' })
  const [loading, setLoading] = useState(false)
  const [detecting, setDetecting] = useState(false)
  const [error, setError] = useState('')
  const [otpStep, setOtpStep] = useState(false)
  const [otpCode, setOtpCode] = useState('')
  const { register, verifyRegisterOtp } = useAuth()
  const router = useRouter()

  const set = (k, v) => setForm(s => ({ ...s, [k]: v }))

  const detectSegment = async () => {
    if (!form.company) return
    setDetecting(true)
    try {
      const data = await api.company.detectSegment({ companyName: form.company, website: '' })
      if (data.success) {
        const seg = SEGMENTS.find(s => s.toLowerCase() === data.detectedSegment.toLowerCase()) || ''
        if (seg) set('segment', seg.toLowerCase().replace(/\s+/g, '-'))
      }
    } catch {}
    setDetecting(false)
  }

  useEffect(() => {
    if (form.company.length > 2) {
      const timer = setTimeout(detectSegment, 800)
      return () => clearTimeout(timer)
    }
  }, [form.company])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.company || !form.email || !form.password || !form.segment) return
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters long')
      return
    }
    setLoading(true)
    setError('')
    try {
      const data = await register(form.company, form.email, form.password, form.segment)
      if (data.otpRequired) {
        setOtpStep(true)
      }
    } catch (err) {
      setError(err.message || 'Registration failed')
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyOtp = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      await verifyRegisterOtp(form.email, otpCode)
      router.push('/dashboard')
    } catch (err) {
      setError(err.message || 'Could not verify code')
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
            <CardTitle className="font-display text-2xl">
              {otpStep ? 'Verify your email' : 'Create your account'}
            </CardTitle>
            <p className="text-sm text-muted">
              {otpStep ? `Enter the code we sent to ${form.email}` : 'Start analyzing your brand in seconds'}
            </p>
          </CardHeader>
          <CardContent>
            {error && (
              <div className="flex items-center gap-2 p-3 mb-4 rounded-lg bg-red-50 border border-red-100 text-red-700 text-sm">
                <AlertCircle className="w-4 h-4 shrink-0" />{error}
              </div>
            )}

            {otpStep ? (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div>
                  <Label className="text-sm font-medium">Verification code</Label>
                  <Input
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="000000"
                    maxLength={6}
                    className="mt-1.5 tracking-widest text-center text-lg"
                    required
                  />
                  <p className="text-xs text-muted mt-1">Code expires in 10 minutes</p>
                </div>
                <Button type="submit" disabled={loading} className="w-full bg-coral text-white hover:bg-coral-dark h-11">
                  {loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Verifying...</> : <>Verify &amp; Create Account <ArrowRight className="w-4 h-4 ml-2" /></>}
                </Button>
                <button
                  type="button"
                  onClick={() => { setOtpStep(false); setOtpCode(''); setError('') }}
                  className="w-full text-center text-sm text-muted hover:underline"
                >
                  Back to edit details
                </button>
              </form>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <Label className="text-sm font-medium">Company Name</Label>
                  <div className="relative mt-1.5">
                    <Input value={form.company} onChange={(e) => set('company', e.target.value)} placeholder="Acme Inc." className="pr-10" required />
                    {detecting && <Loader2 className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-coral" />}
                    {!detecting && form.segment && form.company.length > 2 && <Wand2 className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-green-500" />}
                  </div>
                </div>
                <div>
                  <Label className="text-sm font-medium">Email</Label>
                  <Input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="you@company.com" className="mt-1.5" required />
                </div>
                <div>
                  <Label className="text-sm font-medium">Password</Label>
                  <Input type="password" value={form.password} onChange={(e) => set('password', e.target.value)} placeholder="••••••••" className="mt-1.5" required minLength={6} />
                  <p className="text-xs text-muted mt-1">At least 6 characters</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">Customer Segment {detecting && <span className="text-coral text-xs">(auto-detecting...)</span>}</Label>
                  <Select value={form.segment} onValueChange={(v) => set('segment', v)}>
                    <SelectTrigger className="mt-1.5"><SelectValue placeholder="Select your industry" /></SelectTrigger>
                    <SelectContent>
                      {SEGMENTS.map(s => <SelectItem key={s} value={s.toLowerCase().replace(/\s+/g, '-')}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <Button type="submit" disabled={loading} className="w-full bg-coral text-white hover:bg-coral-dark h-11">
                  {loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Sending code...</> : <>Create Account <ArrowRight className="w-4 h-4 ml-2" /></>}
                </Button>
              </form>
            )}

            {!otpStep && (
              <div className="text-center text-sm text-muted mt-6">
                Already have an account?{' '}
                <button onClick={() => router.push('/login')} className="text-coral font-semibold hover:underline">Log in</button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}