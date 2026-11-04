'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Navbar from '@/components/Navbar'
import { useAuth } from '@/app/providers'
import { api } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Target, IndianRupee, Rocket, Loader2, BarChart3, Zap, TrendingUp, MousePointerClick, Clock, Award, Lightbulb, AlertCircle } from 'lucide-react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, Cell } from 'recharts'

const GOALS = [
  { label: 'Product Launch', value: 'product_launch' },
  { label: 'Market Expansion', value: 'market_expansion' },
  { label: 'Increase Sales', value: 'increase_sales' },
  { label: 'Brand Awareness', value: 'brand_awareness' }
]
const COLORS = ['#E67E5F', '#F4A98A', '#1A1A1A', '#666666', '#999999', '#CCCCCC']

export default function CTRAnalysisPage() {
  const { user, company } = useAuth()
  const [goal, setGoal] = useState('')
  const [budget, setBudget] = useState('')
  const [segment, setSegment] = useState('')
  const [loading, setLoading] = useState(false)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const router = useRouter()

  useEffect(() => {
    if (user?.customerSegment) setSegment(user.customerSegment.toLowerCase())
  }, [user])

  const run = async (e) => {
    e.preventDefault()
    if (!goal || !budget || !segment) return
    setLoading(true)
    setData(null)
    setError('')
    try {
      const result = await api.ctr.recommend({
        customer_segment: segment,
        campaign_goal: goal,
        daily_budget_inr: Number(budget)
      })
      if (result.success) setData(result)
    } catch (err) {
      setError(err.message || 'Analysis failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <Navbar />
      <div className="pt-28 pb-20 px-6 lg:px-12 min-h-screen">
        <div className="max-w-6xl mx-auto">
          <button onClick={() => router.push('/dashboard')} className="text-sm text-muted mb-6 inline-flex items-center gap-2 hover:text-coral transition-colors">
            ← Back to Dashboard
          </button>

          <div className="flex items-start gap-4 mb-10">
            <div className="w-14 h-14 rounded-xl bg-coral text-white flex items-center justify-center glow-shadow">
              <TrendingUp className="w-7 h-7" />
            </div>
            <div>
              <h1 className="font-display text-4xl font-bold">CTR Strategy Analyzer</h1>
              <p className="text-muted mt-2">AI-powered platform recommendations for your campaigns.</p>
            </div>
          </div>

          <div className="grid lg:grid-cols-3 gap-6 mb-8">
            <Card className="lg:col-span-1 border-border">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2"><Target className="w-5 h-5 text-coral" /> Campaign Inputs</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={run} className="space-y-4">
                  <div>
                    <Label className="text-sm font-medium">Company</Label>
                    <Input value={company?.companyName || user?.companyName || ''} disabled className="mt-1.5 bg-beige" />
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Customer Segment</Label>
                    <Select value={segment} onValueChange={setSegment}>
                      <SelectTrigger className="mt-1.5"><SelectValue placeholder="Select segment" /></SelectTrigger>
                      <SelectContent>
                        {['health','home','technology','food','fashion','education','entertainment','finance','travel','ecommerce','b2b','real_estate'].map(s => (
                          <SelectItem key={s} value={s}>{s.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Campaign Goal</Label>
                    <Select value={goal} onValueChange={setGoal}>
                      <SelectTrigger className="mt-1.5"><SelectValue placeholder="Choose goal" /></SelectTrigger>
                      <SelectContent>{GOALS.map(g => <SelectItem key={g.value} value={g.value}>{g.label}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Daily Budget (INR)</Label>
                    <div className="relative mt-1.5">
                      <IndianRupee className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                      <Input type="number" min="0" value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="5000" className="pl-9" required />
                    </div>
                  </div>
                  <Button type="submit" disabled={!goal || !budget || !segment || loading} className="w-full bg-coral text-white hover:bg-coral-dark h-11">
                    {loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Analyzing...</> : <><Rocket className="w-4 h-4 mr-2" /> Run Analysis</>}
                  </Button>
                </form>
              </CardContent>
            </Card>

            <div className="lg:col-span-2 space-y-6">
              {error && (
                <div className="flex items-center gap-2 p-4 rounded-xl bg-red-50 border border-red-100 text-red-700 text-sm">
                  <AlertCircle className="w-4 h-4 shrink-0" />{error}
                </div>
              )}
              {!data && !loading && !error && (
                <Card className="border-dashed border-border bg-white/50">
                  <CardContent className="py-20 text-center text-muted">
                    <BarChart3 className="w-12 h-12 mx-auto mb-3 opacity-40" />
                    <div className="font-medium">Configure your campaign to view recommendations</div>
                  </CardContent>
                </Card>
              )}
              {loading && (
                <Card className="border-border"><CardContent className="py-20 text-center"><Loader2 className="w-10 h-10 mx-auto animate-spin text-coral" /><div className="mt-4 text-muted">Running CatBoost v5 predictions...</div></CardContent></Card>
              )}
              {data && <CTRResults data={data} budget={budget} />}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

function CTRResults({ data, budget }) {
  const { platforms, best_overall } = data
  const budgetAllocation = platforms.map(p => ({ name: p.platform, value: Math.round((p.final_recommendation_score / platforms.reduce((s, x) => s + x.final_recommendation_score, 0)) * 100) }))

  return (
    <>
      <Card className="border-border relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1 bg-coral" />
        <CardHeader>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-coral"><Zap className="w-4 h-4" /> Top Recommendation</div>
          <CardTitle className="font-display text-3xl mt-1">{best_overall.platform}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div className="bg-beige rounded-xl p-4"><div className="text-xs text-muted font-medium">Recommendation Score</div><div className="text-2xl font-bold gradient-text mt-1">{best_overall.final_recommendation_score}</div></div>
            <div className="bg-beige rounded-xl p-4"><div className="text-xs text-muted font-medium">Campaign Duration</div><div className="text-2xl font-bold text-charcoal mt-1">{best_overall.recommended_campaign_days} days</div></div>
          </div>
          <p className="text-muted text-sm leading-relaxed">Based on your inputs, our CatBoost v5 model recommends <span className="font-semibold text-coral">{best_overall.platform}</span> with ~{best_overall.estimated_clicks.toLocaleString()} clicks and ₹{best_overall.estimated_cpc_inr} CPC.</p>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard icon={<MousePointerClick className="w-4 h-4" />} label="Estimated Clicks" value={best_overall.estimated_clicks.toLocaleString()} />
        <KpiCard icon={<IndianRupee className="w-4 h-4" />} label="Estimated CPC" value={`₹${best_overall.estimated_cpc_inr}`} />
        <KpiCard icon={<Clock className="w-4 h-4" />} label="Best Time" value={best_overall.recommended_time} />
        <KpiCard icon={<Award className="w-4 h-4" />} label="Duration" value={`${best_overall.recommended_campaign_days} days`} />
      </div>

      <Card className="border-border"><CardHeader><CardTitle className="text-base">Platform Comparison — Recommendation Scores</CardTitle></CardHeader>
        <CardContent><div className="h-72"><ResponsiveContainer width="100%" height="100%"><BarChart data={platforms} barSize={42}><CartesianGrid strokeDasharray="3 3" stroke="#eee" /><XAxis dataKey="platform" tick={{ fontSize: 11 }} /><YAxis tick={{ fontSize: 12 }} /><Tooltip cursor={{ fill: '#FAF8F5' }} /><Bar dataKey="final_recommendation_score" fill="#E67E5F" radius={[8,8,0,0]} /></BarChart></ResponsiveContainer></div></CardContent>
      </Card>

      <Card className="border-border"><CardHeader><CardTitle className="text-base">Budget Allocation</CardTitle></CardHeader>
        <CardContent><div className="h-72"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={budgetAllocation} cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={4} dataKey="value" label={({ name, value }) => `${name}: ${value}%`} labelLine={false}>{budgetAllocation.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer></div></CardContent>
      </Card>

      <Card className="border-border"><CardHeader><CardTitle className="text-base">Platform Rankings</CardTitle></CardHeader>
        <CardContent><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b border-border"><th className="text-left py-3 font-semibold">Rank</th><th className="text-left py-3 font-semibold">Platform</th><th className="text-right py-3 font-semibold">Time</th><th className="text-right py-3 font-semibold">Clicks</th><th className="text-right py-3 font-semibold">CPC</th><th className="text-right py-3 font-semibold">Score</th></tr></thead>
        <tbody>{platforms.map((p, i) => (<tr key={p.platform} className={`border-b border-border ${i === 0 ? 'bg-coral/5' : ''}`}><td className="py-3 font-medium">{i === 0 ? '🏆' : `#${p.rank}`}</td><td className="py-3 font-medium">{p.platform}</td><td className="text-right py-3">{p.recommended_time}</td><td className="text-right py-3">{p.estimated_clicks.toLocaleString()}</td><td className="text-right py-3">₹{p.estimated_cpc_inr}</td><td className="text-right py-3 font-semibold">{p.final_recommendation_score}</td></tr>))}</tbody></table></div></CardContent>
      </Card>

      <Card className="border-border relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1 bg-coral" />
        <CardContent className="pt-6"><div className="flex items-start gap-4"><div className="w-10 h-10 rounded-lg bg-coral/10 text-coral flex items-center justify-center shrink-0"><Lightbulb className="w-5 h-5" /></div><div><div className="text-xs font-bold uppercase tracking-wider text-coral mb-2">AI Recommendation</div><p className="text-charcoal leading-relaxed"><span className="font-semibold">{best_overall.platform}</span> is the optimal platform for your campaign. With a recommendation score of <span className="font-semibold">{best_overall.final_recommendation_score}</span>, it delivers the best estimated {best_overall.estimated_clicks.toLocaleString()} clicks at ₹{best_overall.estimated_cpc_inr} CPC. Recommended posting time: <span className="font-semibold">{best_overall.recommended_time}</span> for a campaign duration of <span className="font-semibold">{best_overall.recommended_campaign_days} days</span>.</p></div></div></CardContent>
      </Card>
    </>
  )
}

function KpiCard({ icon, label, value }) {
  return (
    <div className="bg-white rounded-xl p-4 border border-border">
      <div className="flex items-center gap-2 text-muted mb-2">{icon}<span className="text-xs font-medium">{label}</span></div>
      <div className="font-display text-xl font-bold gradient-text">{value}</div>
    </div>
  )
}
