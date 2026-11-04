'use client'

import { useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Navbar from '@/components/Navbar'
import { useAuth } from '@/app/providers'
import { api } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Sparkles, Upload, Loader2, BarChart3, CheckCircle2, XCircle, AlertTriangle, ImageIcon, X, Palette, Type, LayoutGrid, Move, Layers, Lightbulb, TrendingUp, ShieldCheck } from 'lucide-react'
import { ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar } from 'recharts'

export default function BrandConsistencyPage() {
  const { user, company } = useAuth()
  const [refs, setRefs] = useState([])
  const [poster, setPoster] = useState(null)
  const [websiteUrl, setWebsiteUrl] = useState('')
  const [instagramUrl, setInstagramUrl] = useState('')
  const [linkedinUrl, setLinkedinUrl] = useState('')
  const [facebookUrl, setFacebookUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [data, setData] = useState(null)
  const [dragActive, setDragActive] = useState(false)
  const fileInputRef = useRef(null)
  const router = useRouter()

  const canRun = refs.length >= 1 && poster

  const addRefFiles = (files) => { const newFiles = Array.from(files).filter(f => f.type.startsWith('image/')); setRefs(prev => [...prev, ...newFiles]) }
  const removeRef = (i) => setRefs(arr => arr.filter((_, idx) => idx !== i))

  const handleDrag = (e) => { e.preventDefault(); e.stopPropagation(); if (e.type === 'dragenter' || e.type === 'dragover') setDragActive(true); else if (e.type === 'dragleave') setDragActive(false) }
  const handleDrop = (e) => { e.preventDefault(); e.stopPropagation(); setDragActive(false); if (e.dataTransfer.files?.length) addRefFiles(e.dataTransfer.files) }

  const run = async () => {
    if (!canRun) return
    setLoading(true); setData(null)
    try {
      const formData = new FormData()
      refs.forEach(f => formData.append('references', f))
      formData.append('poster', poster)
      formData.append('posterName', poster.name)
      formData.append('companyName', company?.companyName || user?.companyName || '')
      formData.append('companyId', user?._id || '')
      formData.append('websiteUrl', websiteUrl)
      formData.append('instagramUrl', instagramUrl)
      formData.append('linkedinUrl', linkedinUrl)
      formData.append('facebookUrl', facebookUrl)
      const result = await api.brand.analyze(formData)
      if (result.success) setData(result)
    } catch {}
    setLoading(false)
  }

  return (
    <>
      <Navbar />
      <div className="pt-28 pb-20 px-6 lg:px-12 min-h-screen">
        <div className="max-w-6xl mx-auto">
          <button onClick={() => router.push('/dashboard')} className="text-sm text-muted mb-6 inline-flex items-center gap-2 hover:text-coral transition-colors">← Back to Dashboard</button>
          <div className="flex items-start gap-4 mb-10">
            <div className="w-14 h-14 rounded-xl bg-coral text-white flex items-center justify-center glow-shadow"><Palette className="w-7 h-7" /></div>
            <div><h1 className="font-display text-4xl font-bold">Brand Consistency Analyzer</h1><p className="text-muted mt-2">Upload brand assets and URLs — get a full visual consistency diagnostic.</p></div>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <Card className="border-border">
              <CardHeader><CardTitle className="text-lg flex items-center gap-2"><Upload className="w-5 h-5 text-coral" /> Upload Assets</CardTitle></CardHeader>
              <CardContent>
                <div className="space-y-4 mb-6">
                  <div><Label className="text-sm font-medium">Website URL</Label><Input value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} placeholder="https://yourcompany.com" className="mt-1.5" /></div>
                  <div className="grid grid-cols-3 gap-3">
                    <div><Label className="text-xs font-medium">Instagram</Label><Input value={instagramUrl} onChange={(e) => setInstagramUrl(e.target.value)} placeholder="URL" className="mt-1" /></div>
                    <div><Label className="text-xs font-medium">LinkedIn</Label><Input value={linkedinUrl} onChange={(e) => setLinkedinUrl(e.target.value)} placeholder="URL" className="mt-1" /></div>
                    <div><Label className="text-xs font-medium">Facebook</Label><Input value={facebookUrl} onChange={(e) => setFacebookUrl(e.target.value)} placeholder="URL" className="mt-1" /></div>
                  </div>
                </div>

                <Label className="text-sm font-medium">Reference Images ({refs.length})</Label>
                <div onDragEnter={handleDrag} onDragLeave={handleDrag} onDragOver={handleDrag} onDrop={handleDrop} onClick={() => fileInputRef.current?.click()} className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all mb-4 ${dragActive ? 'border-coral bg-coral/5' : 'border-border bg-beige hover:border-coral/50'}`}>
                  <ImageIcon className={`w-8 h-8 mx-auto mb-2 ${dragActive ? 'text-coral' : 'text-muted opacity-50'}`} />
                  <div className="font-semibold text-sm">Drag & drop reference images</div>
                  <div className="text-xs text-muted mt-1">Upload as many as you need</div>
                  <input ref={fileInputRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { addRefFiles(e.target.files); e.target.value = '' }} />
                </div>

                {refs.length > 0 && (
                  <div className="grid grid-cols-5 gap-2 mb-4">
                    {refs.map((f, i) => (<div key={i} className="relative aspect-square rounded-lg overflow-hidden border border-border group"><img src={URL.createObjectURL(f)} alt={`ref-${i}`} className="w-full h-full object-cover" /><button onClick={() => removeRef(i)} className="absolute top-1 right-1 w-5 h-5 rounded-full bg-charcoal/70 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"><X className="w-3 h-3" /></button></div>))}
                  </div>
                )}

                <Label className="text-sm font-medium">Poster to Analyze</Label>
                <PosterUpload file={poster} onChange={setPoster} />

                <Button onClick={run} disabled={!canRun || loading} className="w-full bg-coral text-white hover:bg-coral-dark h-11 mt-4">
                  {loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Analyzing...</> : <><Sparkles className="w-4 h-4 mr-2" /> Analyze Brand Consistency</>}
                </Button>
              </CardContent>
            </Card>

            <div className="space-y-6">
              {!data && !loading && (<Card className="border-dashed border-border bg-white/50"><CardContent className="py-20 text-center text-muted"><BarChart3 className="w-12 h-12 mx-auto mb-3 opacity-40" /><div className="font-medium">Results will appear here</div></CardContent></Card>)}
              {loading && (<Card className="border-border"><CardContent className="py-20 text-center"><Loader2 className="w-10 h-10 mx-auto animate-spin text-coral" /><div className="mt-4 text-muted">Extracting features & comparing...</div></CardContent></Card>)}
              {data && <BrandResults data={data} />}
            </div>
          </div>
          {data && <BrandReport data={data} />}
        </div>
      </div>
    </>
  )
}

function PosterUpload({ file, onChange }) {
  const ref = useRef(null); const url = file ? URL.createObjectURL(file) : null
  return (
    <button type="button" onClick={() => ref.current?.click()} className="w-full mt-2 rounded-xl border-2 border-dashed border-border bg-white hover:border-coral transition overflow-hidden">
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={(e) => onChange(e.target.files?.[0] || null)} />
      {url ? <img src={url} alt="poster" className="w-full h-40 object-cover" /> : <div className="py-8 text-center text-muted"><Upload className="w-8 h-8 mx-auto mb-2 opacity-60" /><div className="text-sm font-semibold">Upload your poster</div></div>}
    </button>
  )
}

function BrandResults({ data }) {
  const { overall_score, status, metrics, platform_breakdown } = data
  const circumference = 2 * Math.PI * 45; const offset = circumference - (overall_score / 100) * circumference
  const radarData = Object.entries(metrics).map(([key, score]) => ({ axis: key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()), score }))

  // Display status EXACTLY as returned by the model — no frontend override
  const statusStyle = status === 'ON BRAND'
    ? 'bg-green-100 text-green-700'
    : status === 'PARTIALLY CONSISTENT'
      ? 'bg-amber-100 text-amber-700'
      : 'bg-red-100 text-red-700'

  const statusIcon = status === 'ON BRAND'
    ? <CheckCircle2 className="w-5 h-5" />
    : status === 'PARTIALLY CONSISTENT'
      ? <AlertTriangle className="w-5 h-5" />
      : <XCircle className="w-5 h-5" />

  return (
    <>
      <Card className="border-border relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1 bg-coral" />
        <CardContent className="pt-6 grid grid-cols-2 gap-4 items-center">
          <div className="flex flex-col items-center">
            <div className="relative w-32 h-32"><svg className="w-full h-full" viewBox="0 0 100 100"><circle cx="50" cy="50" r="45" fill="none" stroke="#F0EDE8" strokeWidth="8" /><circle cx="50" cy="50" r="45" fill="none" stroke="#E67E5F" strokeWidth="8" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={offset} transform="rotate(-90 50 50)" className="gauge-circle" /></svg><div className="absolute inset-0 flex flex-col items-center justify-center"><div className="font-display text-3xl font-bold gradient-text">{overall_score}</div><div className="text-[10px] text-muted">out of 100</div></div></div>
          </div>
          <div className="flex flex-col items-center"><div className={`px-5 py-3 rounded-full font-bold text-sm flex items-center gap-2 ${statusStyle}`}>{statusIcon} {status}</div></div>
        </CardContent>
      </Card>

      <Card className="border-border"><CardHeader><CardTitle className="text-base">Diagnostic Radar</CardTitle></CardHeader>
        <CardContent><div className="h-72"><ResponsiveContainer width="100%" height="100%"><RadarChart data={radarData}><PolarGrid stroke="#e0d5cf" /><PolarAngleAxis dataKey="axis" tick={{ fontSize: 10 }} /><PolarRadiusAxis angle={90} domain={[0, 100]} tick={{ fontSize: 10 }} /><Radar name="Score" dataKey="score" stroke="#E67E5F" fill="#E67E5F" fillOpacity={0.35} /></RadarChart></ResponsiveContainer></div></CardContent>
      </Card>

      {platform_breakdown && (
        <Card className="border-border"><CardHeader><CardTitle className="text-base">Platform-wise Breakdown</CardTitle></CardHeader>
          <CardContent><div className="space-y-3">{Object.entries(platform_breakdown).map(([platform, score]) => (<div key={platform} className="flex items-center justify-between"><span className="text-sm font-medium">{platform}</span><div className="flex items-center gap-3"><div className="w-32 h-2 rounded-full bg-beige-dark overflow-hidden"><div className="h-full rounded-full bg-coral" style={{ width: `${score}%` }} /></div><span className="text-sm font-bold w-12 text-right">{score}%</span></div></div>))}</div></CardContent>
        </Card>
      )}
    </>
  )
}

function BrandReport({ data }) {
  const { executive_summary, strengths, deviations, recommendations } = data
  return (
    <div className="mt-8 space-y-6">
      <Card className="border-border relative overflow-hidden"><div className="absolute top-0 left-0 right-0 h-1 bg-coral" /><CardHeader><CardTitle className="text-base flex items-center gap-2"><TrendingUp className="w-5 h-5 text-coral" /> Executive Summary</CardTitle></CardHeader><CardContent><p className="text-charcoal leading-relaxed">{executive_summary}</p></CardContent></Card>
      <div className="grid md:grid-cols-2 gap-6">
        <Card className="border-border"><CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><ShieldCheck className="w-5 h-5 text-green-600" /> Strengths</CardTitle></CardHeader><CardContent className="space-y-3">{strengths?.map((s, i) => (<div key={i} className="p-3 rounded-lg bg-green-50 border border-green-100"><div className="font-semibold text-sm">{s.metric} — {s.score}/100</div><div className="text-xs text-muted mt-1">{s.detail}</div></div>))}</CardContent></Card>
        <Card className="border-border"><CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><AlertTriangle className="w-5 h-5 text-amber-600" /> Areas of Deviation</CardTitle></CardHeader><CardContent className="space-y-3">{deviations?.map((s, i) => (<div key={i} className="p-3 rounded-lg bg-amber-50 border border-amber-100"><div className="font-semibold text-sm">{s.metric} — {s.score}/100</div><div className="text-xs text-muted mt-1">{s.detail}</div></div>))}</CardContent></Card>
      </div>
      <Card className="border-border"><CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><Lightbulb className="w-5 h-5 text-coral" /> Strategic Recommendations</CardTitle></CardHeader><CardContent><ul className="space-y-3">{recommendations?.map((r, i) => (<li key={i} className="flex items-start gap-3 text-sm"><span className="w-6 h-6 rounded-full bg-coral text-white flex items-center justify-center shrink-0 text-xs font-bold">{i + 1}</span><span className="text-charcoal leading-relaxed">{r}</span></li>))}</ul></CardContent></Card>
    </div>
  )
}
