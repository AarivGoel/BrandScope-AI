'use client'

import { useRouter } from 'next/navigation'
import { TrendingUp, Palette, ArrowRight } from 'lucide-react'

export default function ModulesSection() {
  const router = useRouter()

  return (
    <section id="modules" className="py-24 px-6 lg:px-12">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <div className="text-xs font-bold uppercase tracking-[0.2em] text-coral mb-3">Core Modules</div>
          <h2 className="font-display text-4xl md:text-5xl font-bold mb-4">Two pillars of intelligent marketing</h2>
          <p className="text-muted max-w-xl mx-auto">Modules feed into each other, unified through a shared analytics dashboard.</p>
        </div>
        <div className="grid md:grid-cols-2 gap-6 max-w-5xl mx-auto">
          <button onClick={() => router.push('/ctr-analysis')} className="text-left bg-white rounded-2xl p-8 border border-border card-hover relative overflow-hidden group">
            <div className="absolute top-0 left-0 right-0 h-1 bg-coral opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="flex items-start justify-between mb-6">
              <div className="w-14 h-14 rounded-xl bg-coral/10 text-coral flex items-center justify-center">
                <TrendingUp className="w-7 h-7" />
              </div>
              <ArrowRight className="w-5 h-5 text-muted group-hover:text-coral group-hover:translate-x-1 transition" />
            </div>
            <h2 className="font-display text-2xl font-bold mb-3">CTR Strategy Analyzer</h2>
            <p className="text-muted text-sm leading-relaxed">
              Analyze CTR data across multiple ad platforms. Get a top recommendation, platform comparison, and KPI cards driven by CatBoost v5.
            </p>
            <div className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-coral">
              Open Module <ArrowRight className="w-4 h-4" />
            </div>
          </button>

          <button onClick={() => router.push('/brand-consistency')} className="text-left bg-white rounded-2xl p-8 border border-border card-hover relative overflow-hidden group">
            <div className="absolute top-0 left-0 right-0 h-1 bg-coral opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="flex items-start justify-between mb-6">
              <div className="w-14 h-14 rounded-xl bg-charcoal/8 text-charcoal flex items-center justify-center">
                <Palette className="w-7 h-7" />
              </div>
              <ArrowRight className="w-5 h-5 text-muted group-hover:text-coral group-hover:translate-x-1 transition" />
            </div>
            <h2 className="font-display text-2xl font-bold mb-3">Brand Consistency Analyzer</h2>
            <p className="text-muted text-sm leading-relaxed">
              Upload reference assets and a poster — get an overall brand score, on/off-brand classification, radar diagnostics, strengths and recommendations.
            </p>
            <div className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-coral">
              Open Module <ArrowRight className="w-4 h-4" />
            </div>
          </button>
        </div>
      </div>
    </section>
  )
}
