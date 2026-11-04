'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Navbar from '@/components/Navbar'
import { useAuth } from '@/app/providers'
import { api } from '@/lib/api'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Search, Download, Trash2, TrendingUp, Palette, FileText, Clock, Loader2 } from 'lucide-react'

export default function HistoryPage() {
  const { user } = useAuth()
  const router = useRouter()
  const [analyses, setAnalyses] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [type, setType] = useState('all')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)

  useEffect(() => {
    if (!user) { router.push('/login'); return }
    setLoading(true)
    api.history.list({ type, search, page, limit: 10 }).then(data => {
      if (data.success) {
        setAnalyses(data.analyses)
        setTotalPages(data.pagination.pages)
      }
    }).catch(() => {}).finally(() => setLoading(false))
  }, [user, type, search, page, router])

  const handleDelete = async (id) => {
    if (!confirm('Delete this analysis?')) return
    await api.history.delete(id).catch(() => {})
    setAnalyses(prev => prev.filter(a => a._id !== id))
  }

  const getToken = () => typeof window !== 'undefined' ? localStorage.getItem('bs_token') : null

  return (
    <>
      <Navbar />
      <div className="pt-28 pb-20 px-6 lg:px-12 min-h-screen">
        <div className="max-w-5xl mx-auto">
          <div className="mb-8">
            <div className="text-xs font-bold uppercase tracking-[0.2em] text-coral mb-3">History</div>
            <h1 className="font-display text-4xl font-bold">Analysis History</h1>
            <p className="text-muted mt-2">View, search, and download your previous analyses.</p>
          </div>

          <div className="flex flex-wrap gap-4 mb-6">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} placeholder="Search by company name..." className="pl-9" />
            </div>
            <Select value={type} onValueChange={(v) => { setType(v); setPage(1) }}>
              <SelectTrigger className="w-[180px]"><SelectValue placeholder="Filter type" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="ctr">CTR Analysis</SelectItem>
                <SelectItem value="brand_consistency">Brand Consistency</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-coral" /></div>
          ) : analyses.length === 0 ? (
            <Card className="border-dashed border-border"><CardContent className="py-16 text-center text-muted"><FileText className="w-12 h-12 mx-auto mb-3 opacity-40" /><div className="font-medium">No analyses found</div><div className="text-sm mt-1">Run your first analysis from the dashboard.</div></CardContent></Card>
          ) : (
            <div className="space-y-4">
              {analyses.map(a => (
                <Card key={a._id} className="border-border card-hover">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${a.analysisType === 'ctr' ? 'bg-coral/10 text-coral' : 'bg-charcoal/8 text-charcoal'}`}>
                          {a.analysisType === 'ctr' ? <TrendingUp className="w-6 h-6" /> : <Palette className="w-6 h-6" />}
                        </div>
                        <div>
                          <div className="font-semibold">{a.analysisType === 'ctr' ? 'CTR Strategy Analysis' : 'Brand Consistency Analysis'}</div>
                          <div className="text-sm text-muted mt-0.5">{a.companyName}</div>
                          <div className="flex items-center gap-2 text-xs text-muted mt-1"><Clock className="w-3 h-3" />{new Date(a.createdAt).toLocaleString()}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button onClick={() => router.push(`/history/${a._id}`)} className="p-2 rounded-lg hover:bg-beige transition-colors" title="View Details">
                          <FileText className="w-4 h-4 text-coral" />
                        </button>
                        <a href={`${api.pdf.getReportUrl(a._id)}?token=${getToken()}`} target="_blank" rel="noopener noreferrer" className="p-2 rounded-lg hover:bg-beige transition-colors" title="Download PDF">
                          <Download className="w-4 h-4 text-muted" />
                        </a>
                        <button onClick={() => handleDelete(a._id)} className="p-2 rounded-lg hover:bg-red-50 transition-colors" title="Delete">
                          <Trash2 className="w-4 h-4 text-red-400" />
                        </button>
                      </div>
                    </div>
                    {a.analysisType === 'ctr' && a.result?.best_overall && (
                      <div className="mt-4 p-3 rounded-lg bg-beige border border-border flex flex-wrap gap-4 text-sm">
                        <span className="font-medium">Best: {a.result.best_overall.platform}</span>
                        <span className="text-muted">Score: {a.result.best_overall.final_recommendation_score}</span>
                        <span className="text-muted">Clicks: {a.result.best_overall.estimated_clicks?.toLocaleString()}</span>
                      </div>
                    )}
                    {a.analysisType === 'brand_consistency' && a.result && (
                      <div className="mt-4 p-3 rounded-lg bg-beige border border-border flex flex-wrap gap-4 text-sm">
                        <span className="font-medium">Score: {a.result.overall_score}%</span>
                        <span className={`font-semibold ${a.result.status === 'ON BRAND' ? 'text-green-600' : a.result.status === 'PARTIALLY CONSISTENT' ? 'text-amber-600' : 'text-red-600'}`}>{a.result.status}</span>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
              {totalPages > 1 && (
                <div className="flex justify-center gap-2 pt-4">
                  <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="px-4 py-2 rounded-lg border border-border text-sm disabled:opacity-50">Previous</button>
                  <span className="px-4 py-2 text-sm text-muted">Page {page} of {totalPages}</span>
                  <button disabled={page >= totalPages} onClick={() => setPage(page + 1)} className="px-4 py-2 rounded-lg border border-border text-sm disabled:opacity-50">Next</button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  )
}
