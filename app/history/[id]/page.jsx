'use client'

import { useEffect, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Navbar from '@/components/Navbar'
import { useAuth } from '@/app/providers'
import { api } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Loader2, TrendingUp, Palette, Clock, CheckCircle2, XCircle,
  AlertTriangle, ShieldCheck, Lightbulb, MousePointerClick,
  IndianRupee, Award, ArrowLeft
} from 'lucide-react'
import {
  ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis,
  PolarRadiusAxis, Radar, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid
} from 'recharts'

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api'

export default function AnalysisDetailPage() {
  const { user } = useAuth()
  const router = useRouter()
  const params = useParams()
  const id = params.id
  const [analysis, setAnalysis] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!user) { router.push('/login'); return }
    if (!id) return

    api.history.get(id).then(data => {
      if (data.success) {
        setAnalysis(data.analysis)
      } else {
        setError('Analysis not found')
      }
    }).catch(err => {
      setError(err.message || 'Failed to load analysis')
    }).finally(() => setLoading(false))
  }, [user, id, router])

  if (loading) {
    return (
      <>
        <Navbar />
        <div className="pt-28 flex justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-coral" />
        </div>
      </>
    )
  }

  if (error || !analysis) {
    return (
      <>
        <Navbar />
        <div className="pt-28 pb-20 px-6 lg:px-12 min-h-screen">
          <div className="max-w-3xl mx-auto text-center py-20">
            <div className="text-6xl mb-4">404</div>
            <h1 className="font-display text-2xl font-bold mb-2">Analysis Not Found</h1>
            <p className="text-muted mb-6">{error || 'This analysis may have been deleted or does not exist.'}</p>
            <button onClick={() => router.push('/history')} className="text-coral font-semibold hover:underline inline-flex items-center gap-2">
              <ArrowLeft className="w-4 h-4" /> Back to History
            </button>
          </div>
        </div>
      </>
    )
  }

  const isCTR = analysis.analysisType === 'ctr'
  const result = analysis.result || {}

  return (
    <>
      <Navbar />
      <div className="pt-28 pb-20 px-6 lg:px-12 min-h-screen">
        <div className="max-w-5xl mx-auto">
          <button onClick={() => router.push('/history')} className="text-sm text-muted mb-6 inline-flex items-center gap-2 hover:text-coral transition-colors">
            <ArrowLeft className="w-4 h-4" /> Back to History
          </button>

          <div className="flex items-start gap-4 mb-8">
            <div className={`w-14 h-14 rounded-xl text-white flex items-center justify-center ${isCTR ? 'bg-coral' : 'bg-charcoal'}`}>
              {isCTR ? <TrendingUp className="w-7 h-7" /> : <Palette className="w-7 h-7" />}
            </div>
            <div>
              <h1 className="font-display text-3xl font-bold">
                {isCTR ? 'CTR Strategy Analysis' : 'Brand Consistency Analysis'}
              </h1>
              <div className="flex items-center gap-4 mt-2 text-sm text-muted">
                <span>{analysis.companyName}</span>
                <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{new Date(analysis.createdAt).toLocaleString()}</span>
              </div>
            </div>
          </div>

          {/* Show uploaded poster for brand consistency analyses */}
          {!isCTR && analysis.input?.posterPath && (
            <Card className="border-border mb-6">
              <CardHeader><CardTitle className="text-base">Analyzed Poster</CardTitle></CardHeader>
              <CardContent>
                <img
                  src={`${API_BASE.replace('/api', '')}/uploads/${analysis.input.posterPath}`}
                  alt="Analyzed poster"
                  className="max-h-80 rounded-lg object-contain border border-border"
                />
              </CardContent>
            </Card>
          )}

          {/* CTR Results */}
          {isCTR && <CTRDetail result={result} />}

          {/* Brand Consistency Results */}
          {!isCTR && <BrandDetail result={result} />}
        </div>
      </div>
    </>
  )
}

function CTRDetail({ result }) {
  const { best_overall, platforms } = result
  if (!best_overall) return <div className="text-muted">No CTR results available.</div>

  return (
    <div className="space-y-6">
      <Card className="border-border relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1 bg-coral" />
        <CardHeader>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-coral">Top Recommendation</div>
          <CardTitle className="font-display text-3xl mt-1">{best_overall.platform}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <MetricBox label="Recommendation Score" value={best_overall.final_recommendation_score} />
            <MetricBox label="Estimated Clicks" value={best_overall.estimated_clicks?.toLocaleString()} />
            <MetricBox label="Estimated CPC" value={`₹${best_overall.estimated_cpc_inr}`} />
            <MetricBox label="Best Time" value={best_overall.recommended_time} />
            <MetricBox label="Campaign Duration" value={`${best_overall.recommended_campaign_days} days`} />
            <MetricBox label="Platform Fit Score" value={best_overall.platform_fit_score} />
          </div>
        </CardContent>
      </Card>

      {platforms && platforms.length > 0 && (
        <Card className="border-border">
          <CardHeader><CardTitle className="text-base">All Platform Rankings</CardTitle></CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-3 font-semibold">Rank</th>
                    <th className="text-left py-3 font-semibold">Platform</th>
                    <th className="text-right py-3 font-semibold">Time</th>
                    <th className="text-right py-3 font-semibold">Clicks</th>
                    <th className="text-right py-3 font-semibold">CPC</th>
                    <th className="text-right py-3 font-semibold">Score</th>
                  </tr>
                </thead>
                <tbody>
                  {platforms.map((p, i) => (
                    <tr key={p.platform} className={`border-b border-border ${i === 0 ? 'bg-coral/5' : ''}`}>
                      <td className="py-3 font-medium">#{p.rank}</td>
                      <td className="py-3 font-medium">{p.platform}</td>
                      <td className="text-right py-3">{p.recommended_time}</td>
                      <td className="text-right py-3">{p.estimated_clicks?.toLocaleString()}</td>
                      <td className="text-right py-3">₹{p.estimated_cpc_inr}</td>
                      <td className="text-right py-3 font-semibold">{p.final_recommendation_score}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function BrandDetail({ result }) {
  const { overall_score, status, metrics, platform_breakdown, strengths, deviations, recommendations, executive_summary } = result

  if (!overall_score && overall_score !== 0) {
    return <div className="text-muted">No brand consistency results available.</div>
  }

  const circumference = 2 * Math.PI * 45
  const offset = circumference - (overall_score / 100) * circumference
  const radarData = metrics ? Object.entries(metrics).map(([key, score]) => ({
    axis: key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
    score
  })) : []

  // Display status EXACTLY as returned by the model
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
    <div className="space-y-6">
      {/* Score + Status */}
      <Card className="border-border relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1 bg-coral" />
        <CardContent className="pt-6 grid grid-cols-2 gap-4 items-center">
          <div className="flex flex-col items-center">
            <div className="relative w-32 h-32">
              <svg className="w-full h-full" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="45" fill="none" stroke="#F0EDE8" strokeWidth="8" />
                <circle cx="50" cy="50" r="45" fill="none" stroke="#E67E5F" strokeWidth="8" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={offset} transform="rotate(-90 50 50)" className="gauge-circle" />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <div className="font-display text-3xl font-bold gradient-text">{overall_score}</div>
                <div className="text-[10px] text-muted">out of 100</div>
              </div>
            </div>
          </div>
          <div className="flex flex-col items-center">
            <div className={`px-5 py-3 rounded-full font-bold text-sm flex items-center gap-2 ${statusStyle}`}>
              {statusIcon} {status}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Radar Chart */}
      {metrics && (
        <Card className="border-border">
          <CardHeader><CardTitle className="text-base">Diagnostic Radar</CardTitle></CardHeader>
          <CardContent>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData}>
                  <PolarGrid stroke="#e0d5cf" />
                  <PolarAngleAxis dataKey="axis" tick={{ fontSize: 10 }} />
                  <PolarRadiusAxis angle={90} domain={[0, 100]} tick={{ fontSize: 10 }} />
                  <Radar name="Score" dataKey="score" stroke="#E67E5F" fill="#E67E5F" fillOpacity={0.35} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Platform Breakdown */}
      {platform_breakdown && (
        <Card className="border-border">
          <CardHeader><CardTitle className="text-base">Platform-wise Breakdown</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-3">
              {Object.entries(platform_breakdown).map(([platform, score]) => (
                <div key={platform} className="flex items-center justify-between">
                  <span className="text-sm font-medium">{platform}</span>
                  <div className="flex items-center gap-3">
                    <div className="w-32 h-2 rounded-full bg-beige-dark overflow-hidden">
                      <div className="h-full rounded-full bg-coral" style={{ width: `${score}%` }} />
                    </div>
                    <span className="text-sm font-bold w-12 text-right">{score}%</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Executive Summary */}
      {executive_summary && (
        <Card className="border-border relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-coral" />
          <CardHeader><CardTitle className="text-base flex items-center gap-2"><Lightbulb className="w-5 h-5 text-coral" /> Executive Summary</CardTitle></CardHeader>
          <CardContent><p className="text-charcoal leading-relaxed">{executive_summary}</p></CardContent>
        </Card>
      )}

      {/* Strengths & Deviations */}
      <div className="grid md:grid-cols-2 gap-6">
        {strengths && strengths.length > 0 && (
          <Card className="border-border">
            <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><ShieldCheck className="w-5 h-5 text-green-600" /> Strengths</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {strengths.map((s, i) => (
                <div key={i} className="p-3 rounded-lg bg-green-50 border border-green-100">
                  <div className="font-semibold text-sm">{s.metric} — {s.score}/100</div>
                  <div className="text-xs text-muted mt-1">{s.detail}</div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
        {deviations && deviations.length > 0 && (
          <Card className="border-border">
            <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><AlertTriangle className="w-5 h-5 text-amber-600" /> Areas of Deviation</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {deviations.map((s, i) => (
                <div key={i} className="p-3 rounded-lg bg-amber-50 border border-amber-100">
                  <div className="font-semibold text-sm">{s.metric} — {s.score}/100</div>
                  <div className="text-xs text-muted mt-1">{s.detail}</div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Recommendations */}
      {recommendations && recommendations.length > 0 && (
        <Card className="border-border">
          <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><Lightbulb className="w-5 h-5 text-coral" /> Strategic Recommendations</CardTitle></CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {recommendations.map((r, i) => (
                <li key={i} className="flex items-start gap-3 text-sm">
                  <span className="w-6 h-6 rounded-full bg-coral text-white flex items-center justify-center shrink-0 text-xs font-bold">{i + 1}</span>
                  <span className="text-charcoal leading-relaxed">{r}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function MetricBox({ label, value }) {
  return (
    <div className="bg-beige rounded-xl p-4">
      <div className="text-xs text-muted font-medium">{label}</div>
      <div className="text-xl font-bold gradient-text mt-1">{value}</div>
    </div>
  )
}
