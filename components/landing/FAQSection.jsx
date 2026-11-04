'use client'

import { useState } from 'react'
import { ChevronDown } from 'lucide-react'

const FAQ_DATA = [
  {
    q: 'What is BrandScope AI?',
    a: 'BrandScope AI is an AI-powered platform that helps brands optimize their advertising campaigns through CTR prediction and maintain visual brand consistency through automated analysis. It combines intelligent analytics with predictive recommendations in a single integrated system.',
  },
  {
    q: 'How does CTR prediction work?',
    a: 'Our CTR Strategy Analyzer uses the CatBoost v5 model trained on historical click-through rate data. It analyzes your campaign goal, daily budget, and target audience to predict performance across platforms like Instagram, Facebook, Google Display, and LinkedIn — then recommends the optimal platform and strategy.',
  },
  {
    q: 'How does Brand Consistency Analysis work?',
    a: 'Upload multiple reference brand assets and a poster to analyze. Our system extracts visual features including typography, color palette, layout patterns, text placement, and object placement. It then compares the poster against your reference set and generates a consistency score with detailed breakdowns and recommendations.',
  },
  {
    q: 'Can multiple users use the platform?',
    a: 'Yes, BrandScope AI supports multi-user access. Each user registers with their company name and customer segment. Teams can collaborate on campaigns and brand analysis while maintaining separate workspaces and analytics dashboards.',
  },
  {
    q: 'How accurate are the recommendations?',
    a: 'Our recommendations are powered by ML models trained on real marketing data. CTR predictions use CatBoost v5 with platform-specific fit scoring. Brand consistency analysis uses computer vision feature extraction. While no system is perfect, our models provide data-driven insights that significantly outperform guesswork.',
  },
  {
    q: 'What file formats are supported?',
    a: 'For Brand Consistency Analysis, we support PNG, JPG, JPEG, and WebP image formats. You can upload unlimited reference images and a single poster image. For CTR Analysis, no file uploads are needed — just configure your campaign parameters.',
  },
]

export default function FAQSection() {
  const [open, setOpen] = useState(null)

  const toggle = (i) => setOpen(open === i ? null : i)

  return (
    <section id="faq" className="py-24 px-6 lg:px-12 bg-charcoal text-white">
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-14">
          <div className="text-xs font-bold uppercase tracking-[0.2em] text-coral-light mb-3">FAQ</div>
          <h2 className="font-display text-4xl font-bold text-white">Frequently Asked Questions</h2>
          <p className="text-white/60 mt-3 max-w-lg mx-auto">Everything you need to know about BrandScope AI.</p>
        </div>
        <div className="space-y-3">
          {FAQ_DATA.map((item, i) => (
            <div key={i} className="rounded-xl border border-white/10 bg-white/5 overflow-hidden">
              <button
                onClick={() => toggle(i)}
                className="w-full flex items-center justify-between px-6 py-5 text-left hover:bg-white/5 transition-colors"
              >
                <span className="font-semibold text-sm pr-4">{item.q}</span>
                <ChevronDown className={`w-5 h-5 text-coral-light shrink-0 transition-transform ${open === i ? 'rotate-180' : ''}`} />
              </button>
              <div className={`accordion-content ${open === i ? 'expanded' : 'collapsed'}`}>
                <div className="px-6 pb-5 text-sm text-white/60 leading-relaxed">
                  {item.a}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
