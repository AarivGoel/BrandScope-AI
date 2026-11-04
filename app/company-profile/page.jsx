'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Navbar from '@/components/Navbar'
import { useAuth } from '@/app/providers'
import { api } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Building2, Globe, Instagram, Linkedin, Facebook, Save, Loader2, CheckCircle2, AlertCircle } from 'lucide-react'

export default function CompanyProfilePage() {
  const { user, company, refreshCompany } = useAuth()
  const router = useRouter()
  const [form, setForm] = useState({ companyName: '', industry: '', website: '', instagram: '', linkedin: '', facebook: '' })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!user) { router.push('/login'); return }
    api.company.get().then(data => {
      if (data.success && data.company) {
        const c = data.company
        setForm({
          companyName: c.companyName || '',
          industry: c.industry || '',
          website: c.website || '',
          instagram: c.socialLinks?.instagram || '',
          linkedin: c.socialLinks?.linkedin || '',
          facebook: c.socialLinks?.facebook || ''
        })
      }
    }).catch(() => {}).finally(() => setLoading(false))
  }, [user, router])

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true); setMessage('')
    try {
      const data = await api.company.update(form)
      if (data.success) {
        setMessage('Profile updated successfully')
        refreshCompany()
        setTimeout(() => setMessage(''), 3000)
      }
    } catch (err) {
      setMessage('Failed to update profile')
    }
    setSaving(false)
  }

  if (loading) return <><Navbar /><div className="pt-28 flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-coral" /></div></>

  return (
    <>
      <Navbar />
      <div className="pt-28 pb-20 px-6 lg:px-12 min-h-screen">
        <div className="max-w-2xl mx-auto">
          <div className="mb-8">
            <div className="text-xs font-bold uppercase tracking-[0.2em] text-coral mb-3">Company Profile</div>
            <h1 className="font-display text-4xl font-bold">Manage Your Company</h1>
            <p className="text-muted mt-2">Update your company information. This data is used across all analyses.</p>
          </div>

          {message && (
            <div className={`flex items-center gap-2 p-4 mb-6 rounded-xl text-sm ${message.includes('success') ? 'bg-green-50 border border-green-100 text-green-700' : 'bg-red-50 border border-red-100 text-red-700'}`}>
              {message.includes('success') ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}{message}
            </div>
          )}

          <Card className="border-border">
            <CardHeader><CardTitle className="flex items-center gap-2"><Building2 className="w-5 h-5 text-coral" /> Company Information</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={handleSave} className="space-y-4">
                <div><Label className="text-sm font-medium">Company Name</Label><Input value={form.companyName} onChange={(e) => setForm({...form, companyName: e.target.value})} className="mt-1.5" required /></div>
                <div><Label className="text-sm font-medium">Industry / Segment</Label><Input value={form.industry} onChange={(e) => setForm({...form, industry: e.target.value})} className="mt-1.5" placeholder={user?.customerSegment || 'Auto-detected'} /></div>
                <div><Label className="text-sm font-medium">Website</Label><div className="relative mt-1.5"><Globe className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><Input value={form.website} onChange={(e) => setForm({...form, website: e.target.value})} placeholder="https://yourcompany.com" className="pl-9" /></div></div>
                <div className="border-t border-border pt-4 mt-4">
                  <Label className="text-sm font-medium mb-3 block">Social Media Links</Label>
                  <div className="space-y-3">
                    <div className="flex items-center gap-2"><Instagram className="w-4 h-4 text-coral shrink-0" /><Input value={form.instagram} onChange={(e) => setForm({...form, instagram: e.target.value})} placeholder="Instagram URL" /></div>
                    <div className="flex items-center gap-2"><Linkedin className="w-4 h-4 text-coral shrink-0" /><Input value={form.linkedin} onChange={(e) => setForm({...form, linkedin: e.target.value})} placeholder="LinkedIn URL" /></div>
                    <div className="flex items-center gap-2"><Facebook className="w-4 h-4 text-coral shrink-0" /><Input value={form.facebook} onChange={(e) => setForm({...form, facebook: e.target.value})} placeholder="Facebook URL" /></div>
                  </div>
                </div>
                <Button type="submit" disabled={saving} className="w-full bg-coral text-white hover:bg-coral-dark h-11">
                  {saving ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Saving...</> : <><Save className="w-4 h-4 mr-2" /> Save Changes</>}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="border-border mt-6">
            <CardHeader><CardTitle className="text-base">Account Info</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-muted">Email</span><span className="font-medium">{user?.email}</span></div>
              <div className="flex justify-between"><span className="text-muted">Segment</span><span className="font-medium">{user?.customerSegment || 'General'}</span></div>
              <div className="flex justify-between"><span className="text-muted">Detected Segment</span><span className="font-medium">{company?.detectedSegment || 'General'}</span></div>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  )
}
