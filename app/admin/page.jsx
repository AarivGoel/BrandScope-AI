'use client'

import { useState } from 'react'
import { Users, Building2, UserPlus, LogIn, Activity, Palette, TrendingUp, Layers } from 'lucide-react'
import { adminApi } from '@/lib/adminApi'
import { useAdminData } from '@/components/admin/useAdminData'
import {
  PageHeader, RangeFilter, StatCard, Panel, Loading, ErrorState, Notice, Empty, Badge, SERIES,
  fmtNum, fmtDate, fmtRelative, RANGES
} from '@/components/admin/ui'
import { TrendChart, ShareBar, SeriesTable } from '@/components/admin/charts'

const ACTIVITY_TONE = { brand_analysis: 'coral', ctr_prediction: 'blue', registration: 'green', login: 'gray' }
const ACTIVITY_LABEL = { brand_analysis: 'Brand', ctr_prediction: 'CTR', registration: 'Signup', login: 'Login' }

export default function AdminOverviewPage() {
  const [range, setRange] = useState('30d')
  const { data, loading, error, reload } = useAdminData(() => adminApi.overview(range), [range])
  const rangeLabel = RANGES.find(r => r.key === range)?.label.toLowerCase()

  return (
    <>
      <PageHeader
        eyebrow="Overview"
        title="Platform overview"
        description="Live figures from the BrandScope database: registered users and companies, authentication events and successful model executions."
        actions={<RangeFilter value={range} onChange={setRange} />}
      />

      {loading && !data ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : data && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Registered users" value={fmtNum(data.stats.totalUsers)} icon={<Users className="w-4 h-4" />} sub="All time (excludes admin)" />
            <StatCard label="Registered companies" value={fmtNum(data.stats.totalCompanies)} icon={<Building2 className="w-4 h-4" />} sub="Company profiles" />
            <StatCard label="New registrations" value={fmtNum(data.stats.newUsers)} icon={<UserPlus className="w-4 h-4" />} sub={range === 'all' ? 'All time' : `Last ${rangeLabel}`} accent={SERIES.registrations.color} />
            <StatCard label="Successful logins" value={fmtNum(data.stats.loginsInRange)} icon={<LogIn className="w-4 h-4" />} sub={data.loginTrackingSince ? `Tracked since ${fmtDate(data.loginTrackingSince)}` : 'Tracking starts with the next login'} accent={SERIES.logins.color} />
            <StatCard label="Active sessions" value={fmtNum(data.stats.activeSessions)} icon={<Activity className="w-4 h-4" />} sub={`Activity in last ${data.activeWindowMinutes} min, not logged out`} />
            <StatCard label="Brand analyses" value={fmtNum(data.stats.brandTotal)} icon={<Palette className="w-4 h-4" />} sub={`${fmtNum(data.stats.brandInRange)} in ${range === 'all' ? 'total' : rangeLabel}`} accent={SERIES.brand.color} />
            <StatCard label="CTR predictions" value={fmtNum(data.stats.ctrTotal)} icon={<TrendingUp className="w-4 h-4" />} sub={`${fmtNum(data.stats.ctrInRange)} in ${range === 'all' ? 'total' : rangeLabel}`} accent={SERIES.ctr.color} />
            <StatCard label="Platform usage" value={fmtNum(data.stats.totalAnalyses)} icon={<Layers className="w-4 h-4" />} sub={`${fmtNum(data.stats.activeUsersInRange)} active user(s) in range`} />
          </div>

          {!data.loginTrackingSince && (
            <Notice tone="warn">
              Login and session tracking was added with the admin dashboard. Logins that happened before it was deployed were never stored and cannot be recovered; counts start from the first login after deployment.
            </Notice>
          )}

          <div className="grid lg:grid-cols-3 gap-6">
            <Panel title="Model executions" description={`Successful runs per ${data.granularity}`} className="lg:col-span-2">
              <TrendChart data={data.series} keys={['brand', 'ctr']} />
              <SeriesTable data={data.series} keys={['brand', 'ctr']} />
            </Panel>
            <Panel title="Module share" description={range === 'all' ? 'All time' : `Last ${rangeLabel}`}>
              <ShareBar a={data.stats.brandInRange} b={data.stats.ctrInRange} />
              <div className="mt-6 grid grid-cols-2 gap-3 text-center">
                <div className="rounded-xl bg-beige p-3"><div className="text-xs text-muted">Analyses in range</div><div className="font-display text-2xl font-bold">{fmtNum(data.stats.analysesInRange)}</div></div>
                <div className="rounded-xl bg-beige p-3"><div className="text-xs text-muted">New companies</div><div className="font-display text-2xl font-bold">{fmtNum(data.stats.newCompanies)}</div></div>
              </div>
            </Panel>
          </div>

          <div className="grid lg:grid-cols-3 gap-6">
            <Panel title="Registrations & logins" description={`Per ${data.granularity}`} className="lg:col-span-2">
              <TrendChart data={data.series} keys={['registrations', 'logins']} />
              <SeriesTable data={data.series} keys={['registrations', 'logins']} />
            </Panel>
            <Panel title="Recent activity" description="Latest real events">
              {data.activity.length === 0 ? <Empty>No activity recorded yet.</Empty> : (
                <ul className="divide-y divide-border -my-2">
                  {data.activity.map((a, i) => (
                    <li key={i} className="py-2.5 flex gap-3 items-start">
                      <Badge tone={ACTIVITY_TONE[a.type]}>{ACTIVITY_LABEL[a.type]}</Badge>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium truncate">{a.subject || '—'}</div>
                        <div className="text-xs text-muted truncate">{a.title}{a.detail ? ` · ${a.detail}` : ''}</div>
                      </div>
                      <span className="text-[11px] text-muted whitespace-nowrap" title={fmtDate(a.at, true)}>{fmtRelative(a.at)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </div>
      )}
    </>
  )
}
