'use client'

import { useState } from 'react'
import { Palette, TrendingUp, Server } from 'lucide-react'
import { adminApi } from '@/lib/adminApi'
import { useAdminData } from '@/components/admin/useAdminData'
import {
  PageHeader, RangeFilter, StatCard, Panel, Loading, ErrorState, Notice, Badge, Pagination, SelectBox, AnalysisList,
  SERIES, fmtNum, fmtDate, titleCase, RANGES
} from '@/components/admin/ui'
import { TrendChart, GroupedBars, RankBars, ShareBar, SeriesTable } from '@/components/admin/charts'

function ServiceBadge({ service }) {
  if (!service) return null
  if (service.status === 'online') return <Badge tone="green">● CTR service online</Badge>
  if (service.status === 'error') return <Badge tone="amber">▲ CTR service error {service.httpStatus}</Badge>
  return <Badge tone="red">✕ CTR service offline</Badge>
}

export default function AdminModelsPage() {
  const [range, setRange] = useState('30d')
  const { data, loading, error, reload } = useAdminData(() => adminApi.models(range), [range])
  const label = range === 'all' ? 'all time' : `last ${RANGES.find(r => r.key === range)?.label.toLowerCase()}`

  return (
    <>
      <PageHeader
        eyebrow="Model Activity"
        title="ML model executions"
        description="Successful executions of the Brand Consistency analyzer and the CatBoost v5 CTR model, taken from stored analysis results."
        actions={<RangeFilter value={range} onChange={setRange} />}
      />

      {loading && !data ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : data && (
        <div className="space-y-6">
          <Notice>{data.note}</Notice>

          <div className="grid lg:grid-cols-2 gap-6">
            <ModelCard icon={<Palette className="w-5 h-5" />} color={SERIES.brand.color} m={data.brand} label={label}
              extra={[
                ['Average score', data.brand.avgScore ?? '—'],
                ['Score range', data.brand.minScore != null ? `${data.brand.minScore} – ${data.brand.maxScore}` : '—']
              ]} />
            <ModelCard icon={<TrendingUp className="w-5 h-5" />} color={SERIES.ctr.color} m={data.ctr} label={label}
              badge={<ServiceBadge service={data.ctr.service} />}
              extra={[
                ['Avg. best expected CTR', data.ctr.avgBestCtrPercent != null ? `${data.ctr.avgBestCtrPercent}%` : '—'],
                ['Avg. daily budget', data.ctr.avgBudgetInr != null ? `₹${fmtNum(data.ctr.avgBudgetInr)}` : '—']
              ]} />
          </div>

          <div className="grid lg:grid-cols-3 gap-6">
            <Panel title="Usage trend" description={`Successful runs per ${data.granularity}, ${label}`} className="lg:col-span-2">
              <TrendChart data={data.series} keys={['brand', 'ctr']} height={280} />
              <SeriesTable data={data.series} keys={['brand', 'ctr']} />
            </Panel>
            <Panel title="Model comparison" description={label}>
              <ShareBar a={data.brand.inRange} b={data.ctr.inRange} />
              <table className="w-full text-sm mt-6">
                <thead className="text-xs text-muted text-left"><tr><th className="py-1.5"></th><th>Brand</th><th>CTR</th></tr></thead>
                <tbody className="tabular-nums">
                  <tr className="border-t border-border"><td className="py-2 text-muted">Runs in range</td><td>{fmtNum(data.brand.inRange)}</td><td>{fmtNum(data.ctr.inRange)}</td></tr>
                  <tr className="border-t border-border"><td className="py-2 text-muted">Runs all time</td><td>{fmtNum(data.brand.total)}</td><td>{fmtNum(data.ctr.total)}</td></tr>
                  <tr className="border-t border-border"><td className="py-2 text-muted">Active users</td><td>{fmtNum(data.brand.activeUsers)}</td><td>{fmtNum(data.ctr.activeUsers)}</td></tr>
                  <tr className="border-t border-border"><td className="py-2 text-muted">Active companies</td><td>{fmtNum(data.brand.activeCompanies)}</td><td>{fmtNum(data.ctr.activeCompanies)}</td></tr>
                </tbody>
              </table>
            </Panel>
          </div>

          <Panel title="Monthly usage" description="All recorded months">
            <GroupedBars data={data.monthly} keys={['brand', 'ctr']} />
            <SeriesTable data={data.monthly} keys={['brand', 'ctr']} />
          </Panel>

          <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-6">
            <Panel title="Brand status" description={label}>
              <RankBars rows={data.brand.statusBreakdown} labelKey="status" color={SERIES.brand.color} format={titleCase} />
            </Panel>
            <Panel title="CTR: best platform" description={label}>
              <RankBars rows={data.ctr.bestPlatforms} labelKey="platform" color={SERIES.ctr.color} />
            </Panel>
            <Panel title="CTR: campaign goal" description={label}>
              <RankBars rows={data.ctr.goals} labelKey="goal" color={SERIES.ctr.color} format={titleCase} />
            </Panel>
            <Panel title="CTR: customer segment" description={label}>
              <RankBars rows={data.ctr.segments} labelKey="segment" color={SERIES.ctr.color} format={titleCase} />
            </Panel>
          </div>

          <RecentRuns range={range} />
        </div>
      )}
    </>
  )
}

function ModelCard({ icon, color, m, label, extra, badge }) {
  return (
    <div className="bg-white rounded-2xl border border-border p-6 relative overflow-hidden">
      <div className="absolute top-0 left-0 right-0 h-1" style={{ background: color }} />
      <div className="flex items-start justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl flex items-center justify-center text-white" style={{ background: color }}>{icon}</div>
          <div>
            <h2 className="font-display text-xl font-bold">{m.name}</h2>
            <p className="text-xs text-muted">Last run {m.lastRunAt ? fmtDate(m.lastRunAt, true) : 'never'}</p>
          </div>
        </div>
        {badge}
      </div>
      <div className="grid grid-cols-2 2xl:grid-cols-4 gap-3">
        <StatCard label="Total runs" value={fmtNum(m.total)} />
        <StatCard label={`In ${label.replace('last ', '')}`} value={fmtNum(m.inRange)} />
        <StatCard label="Active users" value={fmtNum(m.activeUsers)} />
        <StatCard label="Companies" value={fmtNum(m.activeCompanies)} />
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-1 mt-4 text-sm">
        {extra.map(([k, v]) => <div key={k}><span className="text-muted">{k}: </span><b>{v}</b></div>)}
        <div><span className="text-muted">First run: </span><b>{fmtDate(m.firstRunAt)}</b></div>
      </div>
    </div>
  )
}

function RecentRuns({ range }) {
  const [type, setType] = useState('all')
  const [page, setPage] = useState(1)
  const { data, loading, error } = useAdminData(
    () => adminApi.analyses({ type: type === 'all' ? undefined : type, range, page, limit: 15 }),
    [type, range, page]
  )
  return (
    <Panel
      title="Recent analyses & predictions"
      description="Every successful run, newest first"
      actions={<SelectBox label="Model" value={type} onChange={v => { setType(v); setPage(1) }}
        options={[{ value: 'all', label: 'Both models' }, { value: 'brand_consistency', label: 'Brand Consistency' }, { value: 'ctr', label: 'CTR Prediction' }]} />}
    >
      {loading && !data ? <div className="text-sm text-muted py-6 text-center"><Server className="w-4 h-4 inline mr-1" />Loading…</div>
        : error ? <p className="text-sm text-red-700">{error}</p>
        : <><AnalysisList items={data.analyses} /><Pagination {...data.pagination} onPage={setPage} /></>}
    </Panel>
  )
}
