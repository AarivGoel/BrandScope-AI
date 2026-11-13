'use client'

import { useState } from 'react'
import { adminApi } from '@/lib/adminApi'
import { useAdminData, useDebounced } from '@/components/admin/useAdminData'
import {
  PageHeader, Panel, Loading, ErrorState, Empty, Pagination, SearchBox, SelectBox, SortHeader, Drawer, KV,
  AnalysisList, StatCard, Badge, fmtNum, fmtDate, fmtRelative, titleCase
} from '@/components/admin/ui'

export default function AdminCompaniesPage() {
  const [search, setSearch] = useState('')
  const [segment, setSegment] = useState('all')
  const [usage, setUsage] = useState('all')
  const [sort, setSort] = useState('createdAt')
  const [order, setOrder] = useState('desc')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState(null)
  const q = useDebounced(search)

  const filters = useAdminData(() => adminApi.filters(), [])
  const { data, loading, error, reload } = useAdminData(
    () => adminApi.companies({ search: q, segment, usage, sort, order, page, limit: 20 }),
    [q, segment, usage, sort, order, page]
  )

  const onSort = (field) => {
    if (sort === field) setOrder(order === 'asc' ? 'desc' : 'asc')
    else { setSort(field); setOrder(field === 'companyName' ? 'asc' : 'desc') }
    setPage(1)
  }
  const reset = (setter) => (v) => { setter(v); setPage(1) }
  const segments = filters.data?.segments || []

  return (
    <>
      <PageHeader eyebrow="Companies" title="Registered companies" description="Every company profile on the platform with its account email, segment and real module usage." />

      <Panel>
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <SearchBox value={search} onChange={reset(setSearch)} placeholder="Search company, email, industry, website" />
          <SelectBox label="Segment" value={segment} onChange={reset(setSegment)}
            options={[{ value: 'all', label: 'All segments' }, ...segments.map(s => ({ value: s, label: titleCase(s) }))]} />
          <SelectBox label="Usage" value={usage} onChange={reset(setUsage)}
            options={[{ value: 'all', label: 'All companies' }, { value: 'active', label: 'Has analyses' }, { value: 'inactive', label: 'No analyses yet' }]} />
        </div>

        {loading && !data ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : (
          <>
            <div className="overflow-x-auto -mx-5 md:-mx-6">
              <table className="w-full text-sm min-w-[860px]">
                <thead className="text-left text-xs uppercase tracking-wider text-muted bg-beige">
                  <tr>
                    <SortHeader label="Company" field="companyName" sort={sort} order={order} onSort={onSort} className="pl-5 md:pl-6" />
                    <th className="px-4 py-3 font-semibold">Email</th>
                    <SortHeader label="Segment" field="segment" sort={sort} order={order} onSort={onSort} />
                    <SortHeader label="Registered" field="createdAt" sort={sort} order={order} onSort={onSort} />
                    <SortHeader label="Analyses" field="analyses" sort={sort} order={order} onSort={onSort} />
                    <SortHeader label="Last activity" field="lastActivity" sort={sort} order={order} onSort={onSort} className="pr-5 md:pr-6" />
                  </tr>
                </thead>
                <tbody>
                  {data.companies.map(c => (
                    <tr key={c._id} onClick={() => setSelected(c._id)} className="border-t border-border hover:bg-beige/60 cursor-pointer">
                      <td className="px-4 py-3 pl-5 md:pl-6 font-medium">{c.companyName}</td>
                      <td className="px-4 py-3 text-muted">{c.user?.email || '—'}</td>
                      <td className="px-4 py-3">{titleCase(c.detectedSegment || c.industry)}</td>
                      <td className="px-4 py-3 whitespace-nowrap">{fmtDate(c.createdAt)}</td>
                      <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                        <b>{fmtNum(c.analysisCount)}</b>
                        <span className="text-muted text-xs"> ({fmtNum(c.brandCount)} brand · {fmtNum(c.ctrCount)} CTR)</span>
                      </td>
                      <td className="px-4 py-3 pr-5 md:pr-6 whitespace-nowrap text-muted" title={fmtDate(c.lastActivity, true)}>{c.lastActivity ? fmtRelative(c.lastActivity) : 'Not available'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {data.companies.length === 0 && <Empty>No companies match these filters.</Empty>}
            <Pagination {...data.pagination} onPage={setPage} />
          </>
        )}
      </Panel>

      <CompanyDrawer id={selected} onClose={() => setSelected(null)} />
    </>
  )
}

function CompanyDrawer({ id, onClose }) {
  const { data, loading, error } = useAdminData(() => (id ? adminApi.company(id) : Promise.resolve(null)), [id])
  return (
    <Drawer open={!!id} onClose={onClose} title={data?.company?.companyName || 'Company details'}>
      {loading || !data ? (error ? <ErrorState message={error} /> : <Loading />) : (
        <>
          <div className="grid grid-cols-3 gap-3">
            <StatCard label="Analyses" value={fmtNum(data.usage.analysisCount)} />
            <StatCard label="Brand" value={fmtNum(data.usage.brandCount)} accent="#E67E5F" />
            <StatCard label="CTR" value={fmtNum(data.usage.ctrCount)} accent="#2a78d6" />
          </div>
          <div className="bg-white rounded-2xl border border-border px-5 py-2">
            <KV label="Company">{data.company.companyName}</KV>
            <KV label="Account email">{data.user?.email || '—'}</KV>
            <KV label="Industry">{titleCase(data.company.industry)}</KV>
            <KV label="Detected segment">{titleCase(data.company.detectedSegment)}</KV>
            <KV label="Website">{data.company.website || '—'}</KV>
            <KV label="Registered">{fmtDate(data.company.createdAt, true)}</KV>
            <KV label="Profile updated">{fmtDate(data.company.updatedAt, true)}</KV>
            <KV label="Last login">{data.user?.lastLoginAt ? fmtDate(data.user.lastLoginAt, true) : 'Not tracked yet'}</KV>
            <KV label="Tracked logins">{fmtNum(data.loginCount)}</KV>
            <KV label="Last analysis">{fmtDate(data.usage.lastAnalysisAt, true)}</KV>
          </div>
          {Object.values(data.company.socialLinks || {}).some(Boolean) && (
            <div className="bg-white rounded-2xl border border-border px-5 py-2">
              {Object.entries(data.company.socialLinks).filter(([, v]) => v).map(([k, v]) => <KV key={k} label={titleCase(k)}>{v}</KV>)}
            </div>
          )}
          <div className="bg-white rounded-2xl border border-border p-5">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-semibold">Recent analyses</h3>
              <Badge>{fmtNum(data.recentAnalyses.length)} shown</Badge>
            </div>
            <AnalysisList items={data.recentAnalyses} />
          </div>
        </>
      )}
    </Drawer>
  )
}
