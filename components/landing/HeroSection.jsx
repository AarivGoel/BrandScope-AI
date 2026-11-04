'use client'

import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { ArrowRight, Play } from 'lucide-react'

export default function HeroSection() {
  const router = useRouter()

  return (
    <section className="relative min-h-screen flex items-center justify-center py-32 px-6 lg:px-12 bg-radial-coral overflow-hidden">
      <div className="absolute top-[-100px] right-[-100px] w-[600px] h-[600px] rounded-full" style={{ background: 'radial-gradient(circle, rgba(230,126,95,0.08) 0%, transparent 70%)' }} />
      <div className="absolute bottom-[-200px] left-[-150px] w-[500px] h-[500px] rounded-full" style={{ background: 'radial-gradient(circle, rgba(230,126,95,0.05) 0%, transparent 70%)' }} />

      <div className="max-w-4xl mx-auto text-center relative z-10">
        <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white border border-border text-xs font-semibold text-muted mb-8 animate-in">
          <span className="w-1.5 h-1.5 rounded-full bg-coral" />
          Capstone Project 2026 — Thapar Institute
        </div>

        <h1 className="font-display text-5xl md:text-7xl font-bold leading-tight tracking-tight mb-6 animate-in delay-1">
          Analyze. Optimize. <span className="gradient-text">Stay Consistent.</span>
        </h1>

        <p className="text-lg text-muted max-w-2xl mx-auto mb-10 leading-relaxed animate-in delay-2">
          AI-powered platform that helps brands optimize advertising campaigns and maintain visual brand consistency.
        </p>

        <div className="flex flex-wrap gap-4 justify-center animate-in delay-3">
          <Button size="lg" onClick={() => router.push('/register')} className="bg-coral text-white hover:bg-coral-dark px-8 h-12 glow-shadow">
            Get Started <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
          <Button size="lg" variant="outline" className="h-12 px-8 border-border hover:border-charcoal">
            <Play className="w-4 h-4 mr-2" /> View Demo
          </Button>
        </div>
      </div>
    </section>
  )
}
