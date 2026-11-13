'use client'

import { useState } from 'react'
import { adminApi } from '@/lib/adminApi'
import { useAdminData } from '@/components/admin/useAdminData'
import {
  PageHeader, RangeFilter, StatCard, Panel, Loading, ErrorState, Notice, SERIES, fmtNum, fmtDate, titleCase, RANGES
} from '@/components/admin/ui'
import { TrendChart, GroupedBars, RankBars, ShareBar, SeriesTable } from '@/components/admin/charts'

export default function AdminAnalyticsPage() {
  const [range, setRange] = useState('30d')
  const { data, loading, error, reload } = useAdminData(() => adminApi.analytics(range), [range])
  const label = range === 'all' ? 'all time' : `last ${RANGES.find(r => r.key === range)?.label.toLowerCase()}`

  return (
    <>
      <PageHeader
        eyebrow="Analytics & Usage"
        title="Growth and usage trends"
        description="Registrations, logins and module usage over time. Daily buckets for 7/30/90 days; monthly buckets for all time."
        actions={<RangeFilter value={range} onChange={setRange} />}
      />

      {loading && !data ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : data && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <StatCard label="User registrations" value={fmtNum(data.totals.users)} sub={label} accent={SERIES.users.color} />
            <StatCard label="Company registrations" value={fmtNum(data.totals.companies)} sub={label} accent={SERIES.companies.color} />
            <StatCard label="Successful logins" value={fmtNum(data.totals.logins)} sub={label} accent={SERIES.logins.color} />
            <StatCard label="Brand analyses" value={fmtNum(data.totals.brand)} sub={`${fmtNum(data.totals.activeBrandUsers)} user(s)`} accent={SERIES.brand.color} />
            <StatCard label="CTR predictions" value={fmtNum(data.totals.ctr)} sub={`${fmtNum(data.totals.activeCtrUsers)} user(s)`} accent={SERIES.ctr.color} />
          </div>

          <Notice>
            Login activity is counted from {data.loginTrackingSince ? fmtDate(data.loginTrackingSince, true) : 'the first login after the admin dashboard was deployed'}.
            Earlier logins were never stored and are not estimated. Registrations and analyses are complete historical records.
          </Notice>

          <div className="grid lg:grid-cols-2 gap-6">
            <Panel title="User & company registrations" description={`Per ${data.granularity}`}>
              <TrendChart data={data.series} keys={['users', 'companies']} />
              <SeriesTable data={data.series} keys={['users', 'companies']} />
            </Panel>
            <Panel title="Login activity" description={`Successful logins per ${data.granularity}`}>
              <TrendChart data={data.series} keys={['logins']} />
              <SeriesTable data={data.series} keys={['logins']} />
            </Panel>
          </div>

          <Panel title="Module usage — Brand Consistency vs CTR" description={`Successful runs per ${data.granularity}`}>
            <TrendChart data={data.series} keys={['brand', 'ctr']} height={280} />
            <SeriesTable data={data.series} keys={['brand', 'ctr']} />
          </Panel>

          <div className="grid lg:grid-cols-3 gap-6">
            <Panel title="Monthly activity" description="Registrations, logins and model runs per month" className="lg:col-span-2">
              <GroupedBars data={data.monthly} keys={['users', 'logins', 'brand', 'ctr']} />
              <SeriesTable data={data.monthly} keys={['users', 'logins', 'brand', 'ctr']} />
            </Panel>
            <Panel title="Module comparison" description={label}>
              <ShareBar a={data.totals.brand} b={data.totals.ctr} />
              <div className="mt-6">
                <div className="text-xs font-semibold uppercase tracking-wider text-muted mb-3">Analyses by weekday</div>
                <RankBars rows={data.weekdayActivity} labelKey="day" color="#6250d6" />
              </div>
            </Panel>
          </div>

          <Panel title="Users by customer segment" description="All registered users">
            <div className="grid md:grid-cols-2 gap-x-10">
              <RankBars rows={data.segments.slice(0, Math.ceil(data.segments.length / 2))} labelKey="segment" color="#1baf7a" format={titleCase} />
              <RankBars rows={data.segments.slice(Math.ceil(data.segments.length / 2))} labelKey="segment" color="#1baf7a" format={titleCase} />
            </div>
          </Panel>
        </div>
      )}
    </>
  )
}
