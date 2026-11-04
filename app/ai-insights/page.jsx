'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Navbar from '@/components/Navbar'
import { useAuth } from '@/app/providers'
import { api } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Lightbulb, TrendingUp, Clock, Target, MessageSquare, Users, Loader2 } from 'lucide-react'

export default function AIInsightsPage() {
  const { user } = useAuth()
  const router = useRouter()
  const [insights, setInsights] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) { router.push('/login'); return }
    api.insights.get().then(data => {
      if (data.success) setInsights(data)
    }).catch(() => {}).finally(() => setLoading(false))
  }, [user, router])

  return (
    <>
      <Navbar />
      <div className="pt-28 pb-20 px-6 lg:px-12 min-h-screen">
        <div className="max-w-6xl mx-auto">
          <div className="mb-10">
            <div className="text-xs font-bold uppercase tracking-[0.2em] text-coral mb-3">AI Insights</div>
            <h1 className="font-display text-4xl font-bold">Marketing Intelligence</h1>
            <p className="text-muted mt-2">AI-generated recommendations based on your brand, industry, and past analyses.</p>
          </div>

          {loading ? (
            <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-coral" /></div>
          ) : !insights ? (
            <Card className="border-dashed border-border"><CardContent className="py-16 text-center text-muted"><div className="font-medium">No insights available yet</div><div className="text-sm mt-1">Run some analyses first to generate insights.</div></CardContent></Card>
          ) : (
            <div className="space-y-6">
              {/* BEST PLATFORMS */}
              <Card className="border-border relative overflow-hidden">
                <div className="absolute top-0 left-0 right-0 h-1 bg-coral" />
                <CardHeader><CardTitle className="flex items-center gap-2"><TrendingUp className="w-5 h-5 text-coral" /> Best Platforms for {insights.companyName}</CardTitle></CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {insights.best_platforms.map((p, i) => (
                      <div key={i} className="bg-beige rounded-xl p-4 border border-border text-center">
                        <div className="text-2xl font-bold gradient-text">#{i + 1}</div>
                        <div className="font-semibold text-sm mt-1">{p}</div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <div className="grid md:grid-cols-2 gap-6">
                {/* CAMPAIGN STRATEGY */}
                <Card className="border-border">
                  <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Target className="w-5 h-5 text-coral" /> Suggested Campaign Strategy</CardTitle></CardHeader>
                  <CardContent><p className="text-sm text-muted leading-relaxed">{insights.campaign_strategy}</p></CardContent>
                </Card>

                {/* POSTING TIME */}
                <Card className="border-border">
                  <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Clock className="w-5 h-5 text-coral" /> Suggested Posting Time</CardTitle></CardHeader>
                  <CardContent><p className="text-sm text-muted leading-relaxed">{insights.suggested_posting_time}</p></CardContent>
                </Card>
              </div>

              {/* CONTENT DIRECTION */}
              <Card className="border-border">
                <CardHeader><CardTitle className="flex items-center gap-2"><MessageSquare className="w-5 h-5 text-coral" /> Suggested Content Direction</CardTitle></CardHeader>
                <CardContent>
                  <div className="grid md:grid-cols-2 gap-3">
                    {insights.content_direction.map((c, i) => (
                      <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-beige border border-border">
                        <span className="w-6 h-6 rounded-full bg-coral/10 text-coral flex items-center justify-center shrink-0 text-xs font-bold">{i + 1}</span>
                        <span className="text-sm leading-relaxed">{c}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* COMPETITOR SUGGESTIONS */}
              <Card className="border-border">
                <CardHeader><CardTitle className="flex items-center gap-2"><Users className="w-5 h-5 text-coral" /> Competitor Suggestions</CardTitle></CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {insights.competitor_suggestions.map((c, i) => (
                      <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-beige border border-border">
                        <Lightbulb className="w-4 h-4 text-coral shrink-0 mt-0.5" />
                        <span className="text-sm leading-relaxed">{c}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
