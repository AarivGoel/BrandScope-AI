'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/app/providers'
import Navbar from '@/components/Navbar'
import { api } from '@/lib/api'
import { TrendingUp, Palette, ArrowRight, BarChart3, Lightbulb, Clock, FileText } from 'lucide-react'

export default function DashboardPage() {
  const { user, company } = useAuth()
  const router = useRouter()
  const [stats, setStats] = useState(null)

  useEffect(() => {
    if (!user) { router.push('/login'); return }
    api.history.list({ limit: 5 }).then(data => {
      if (data.success) setStats(data)
    }).catch(() => {})
  }, [user, router])

  if (!user) return null

  const displayName = company?.companyName || user.companyName || 'User'
  const recentAnalyses = stats?.analyses || []
  const totalAnalyses = stats?.pagination?.total || 0
  const ctrCount = recentAnalyses.filter(a => a.analysisType === 'ctr').length
  const brandCount = recentAnalyses.filter(a => a.analysisType === 'brand_consistency').length

  return (
    <>
      <Navbar />
      <div className="pt-28 pb-20 px-6 lg:px-12 min-h-screen">
        <div className="max-w-6xl mx-auto">
          <div className="mb-12">
            <div className="text-xs font-bold uppercase tracking-[0.2em] text-coral mb-3">Dashboard</div>
            <h1 className="font-display text-4xl md:text-5xl font-bold">Welcome, {displayName}</h1>
            <p className="text-muted mt-3 max-w-xl">Your AI-powered marketing analytics hub. Analyze, optimize, and stay consistent.</p>
          </div>

          {/* STATS ROW */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            <StatCard label="Total Analyses" value={totalAnalyses} icon={<BarChart3 className="w-4 h-4" />} />
            <StatCard label="CTR Analyses" value={ctrCount} icon={<TrendingUp className="w-4 h-4" />} />
            <StatCard label="Brand Checks" value={brandCount} icon={<Palette className="w-4 h-4" />} />
            <StatCard label="Segment" value={user.customerSegment || 'General'} icon={<Lightbulb className="w-4 h-4" />} />
          </div>

          {/* MODULE CARDS */}
          <div className="grid md:grid-cols-2 gap-6 mb-8">
            <button onClick={() => router.push('/ctr-analysis')} className="text-left bg-white rounded-2xl p-8 border border-border card-hover relative overflow-hidden group">
              <div className="absolute top-0 left-0 right-0 h-1 bg-coral" />
              <div className="flex items-start justify-between mb-6">
                <div className="w-14 h-14 rounded-xl bg-coral/10 text-coral flex items-center justify-center">
                  <TrendingUp className="w-7 h-7" />
                </div>
                <ArrowRight className="w-5 h-5 text-muted group-hover:text-coral group-hover:translate-x-1 transition" />
              </div>
              <h2 className="font-display text-2xl font-bold mb-3">CTR Strategy Analyzer</h2>
              <p className="text-muted text-sm leading-relaxed">
                Get AI-powered platform recommendations for your advertising campaigns. Analyze CTR across Instagram, Facebook, LinkedIn, and more.
              </p>
              <div className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-coral">
                Open Module <ArrowRight className="w-4 h-4" />
              </div>
            </button>

            <button onClick={() => router.push('/brand-consistency')} className="text-left bg-white rounded-2xl p-8 border border-border card-hover relative overflow-hidden group">
              <div className="absolute top-0 left-0 right-0 h-1 bg-coral" />
              <div className="flex items-start justify-between mb-6">
                <div className="w-14 h-14 rounded-xl bg-charcoal/8 text-charcoal flex items-center justify-center">
                  <Palette className="w-7 h-7" />
                </div>
                <ArrowRight className="w-5 h-5 text-muted group-hover:text-coral group-hover:translate-x-1 transition" />
              </div>
              <h2 className="font-display text-2xl font-bold mb-3">Brand Consistency Analyzer</h2>
              <p className="text-muted text-sm leading-relaxed">
                Upload brand assets and get visual consistency scoring across typography, colors, layout, and placement. Powered by computer vision.
              </p>
              <div className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-coral">
                Open Module <ArrowRight className="w-4 h-4" />
              </div>
            </button>
          </div>

          {/* QUICK ACTIONS */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            <QuickAction icon={<Lightbulb className="w-5 h-5" />} label="AI Insights" onClick={() => router.push('/ai-insights')} />
            <QuickAction icon={<Clock className="w-5 h-5" />} label="History" onClick={() => router.push('/history')} />
            <QuickAction icon={<FileText className="w-5 h-5" />} label="Company Profile" onClick={() => router.push('/company-profile')} />
            <QuickAction icon={<BarChart3 className="w-5 h-5" />} label="All Reports" onClick={() => router.push('/history')} />
          </div>

          {/* RECENT ANALYSES */}
          {recentAnalyses.length > 0 && (
            <div className="bg-white rounded-2xl border border-border p-6">
              <h3 className="font-display text-xl font-bold mb-4">Recent Analyses</h3>
              <div className="space-y-3">
                {recentAnalyses.map(a => (
                  <div key={a._id} className="flex items-center justify-between p-3 rounded-lg bg-beige border border-border">
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${a.analysisType === 'ctr' ? 'bg-coral/10 text-coral' : 'bg-charcoal/8 text-charcoal'}`}>
                        {a.analysisType === 'ctr' ? <TrendingUp className="w-4 h-4" /> : <Palette className="w-4 h-4" />}
                      </div>
                      <div>
                        <div className="text-sm font-semibold">{a.analysisType === 'ctr' ? 'CTR Strategy Analysis' : 'Brand Consistency Analysis'}</div>
                        <div className="text-xs text-muted">{new Date(a.createdAt).toLocaleDateString()}</div>
                      </div>
                    </div>
                    <button onClick={() => router.push(`/history/${a._id}`)} className="text-xs font-semibold text-coral hover:underline">View</button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  )
}

function StatCard({ label, value, icon }) {
  return (
    <div className="bg-white rounded-xl p-4 border border-border">
      <div className="flex items-center gap-2 text-muted mb-2">{icon}<span className="text-xs font-medium">{label}</span></div>
      <div className="font-display text-2xl font-bold gradient-text">{value}</div>
    </div>
  )
}

function QuickAction({ icon, label, onClick }) {
  return (
    <button onClick={onClick} className="bg-white rounded-xl p-4 border border-border card-hover flex flex-col items-center gap-2 text-center">
      <div className="w-10 h-10 rounded-lg bg-coral/10 text-coral flex items-center justify-center">{icon}</div>
      <span className="text-xs font-semibold">{label}</span>
    </button>
  )
}
