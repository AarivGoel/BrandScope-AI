'use client'

import { useState } from 'react'
import { adminApi } from '@/lib/adminApi'
import { useAdminData, useDebounced } from '@/components/admin/useAdminData'
import {
  PageHeader, Panel, Loading, ErrorState, Empty, Pagination, SearchBox, SelectBox, SortHeader, Drawer, KV,
  AnalysisList, StatCard, Badge, STATUS_TONE, fmtNum, fmtDate, fmtRelative, titleCase
} from '@/components/admin/ui'

export default function AdminUsersPage() {
  const [search, setSearch] = useState('')
  const [segment, setSegment] = useState('all')
  const [module, setModule] = useState('all')
  const [sort, setSort] = useState('createdAt')
  const [order, setOrder] = useState('desc')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState(null)
  const q = useDebounced(search)

  const filters = useAdminData(() => adminApi.filters(), [])
  const { data, loading, error, reload } = useAdminData(
    () => adminApi.users({ search: q, segment, module, sort, order, page, limit: 20 }),
    [q, segment, module, sort, order, page]
  )

  const onSort = (field) => {
    if (sort === field) setOrder(order === 'asc' ? 'desc' : 'asc')
    else { setSort(field); setOrder(['email', 'companyName'].includes(field) ? 'asc' : 'desc') }
    setPage(1)
  }
  const reset = (setter) => (v) => { setter(v); setPage(1) }

  return (
    <>
      <PageHeader eyebrow="Users" title="Registered users" description="User accounts (the shared admin account is excluded). Last login is available for logins after tracking was deployed." />

      <Panel>
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <SearchBox value={search} onChange={reset(setSearch)} placeholder="Search name, email or company" />
          <SelectBox label="Segment" value={segment} onChange={reset(setSegment)}
            options={[{ value: 'all', label: 'All segments' }, ...(filters.data?.segments || []).map(s => ({ value: s, label: titleCase(s) }))]} />
          <SelectBox label="Module usage" value={module} onChange={reset(setModule)}
            options={[
              { value: 'all', label: 'Any usage' },
              { value: 'any', label: 'Used at least one module' },
              { value: 'brand', label: 'Used Brand Consistency' },
              { value: 'ctr', label: 'Used CTR Prediction' },
              { value: 'both', label: 'Used both modules' },
              { value: 'none', label: 'No analyses yet' }
            ]} />
        </div>

        {loading && !data ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : (
          <>
            <div className="overflow-x-auto -mx-5 md:-mx-6">
              <table className="w-full text-sm min-w-[900px]">
                <thead className="text-left text-xs uppercase tracking-wider text-muted bg-beige">
                  <tr>
                    <SortHeader label="Name" field="companyName" sort={sort} order={order} onSort={onSort} className="pl-5 md:pl-6" />
                    <SortHeader label="Email" field="email" sort={sort} order={order} onSort={onSort} />
                    <th className="px-4 py-3 font-semibold">Company</th>
                    <SortHeader label="Registered" field="createdAt" sort={sort} order={order} onSort={onSort} />
                    <SortHeader label="Module usage" field="analyses" sort={sort} order={order} onSort={onSort} />
                    <SortHeader label="Last login" field="lastLoginAt" sort={sort} order={order} onSort={onSort} className="pr-5 md:pr-6" />
                  </tr>
                </thead>
                <tbody>
                  {data.users.map(u => (
                    <tr key={u._id} onClick={() => setSelected(u._id)} className="border-t border-border hover:bg-beige/60 cursor-pointer">
                      <td className="px-4 py-3 pl-5 md:pl-6 font-medium">{u.companyName}</td>
                      <td className="px-4 py-3 text-muted">{u.email}</td>
                      <td className="px-4 py-3">{u.company?.companyName || '—'}<div className="text-xs text-muted">{titleCase(u.customerSegment)}</div></td>
                      <td className="px-4 py-3 whitespace-nowrap">{fmtDate(u.createdAt)}</td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1.5 flex-wrap">
                          {u.brandCount > 0 && <Badge tone="coral">Brand · {fmtNum(u.brandCount)}</Badge>}
                          {u.ctrCount > 0 && <Badge tone="blue">CTR · {fmtNum(u.ctrCount)}</Badge>}
                          {u.analysisCount === 0 && <span className="text-xs text-muted">None yet</span>}
                        </div>
                      </td>
                      <td className="px-4 py-3 pr-5 md:pr-6 whitespace-nowrap text-muted" title={fmtDate(u.lastLoginAt, true)}>{u.lastLoginAt ? fmtRelative(u.lastLoginAt) : 'Not tracked yet'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {data.users.length === 0 && <Empty>No users match these filters.</Empty>}
            <Pagination {...data.pagination} onPage={setPage} />
          </>
        )}
      </Panel>

      <UserDrawer id={selected} onClose={() => setSelected(null)} />
    </>
  )
}

function UserDrawer({ id, onClose }) {
  const { data, loading, error } = useAdminData(() => (id ? adminApi.user(id) : Promise.resolve(null)), [id])
  return (
    <Drawer open={!!id} onClose={onClose} title={data?.user?.companyName || 'User details'}>
      {loading || !data ? (error ? <ErrorState message={error} /> : <Loading />) : (
        <>
          <div className="grid grid-cols-3 gap-3">
            <StatCard label="Analyses" value={fmtNum(data.usage.analysisCount)} />
            <StatCard label="Brand" value={fmtNum(data.usage.brandCount)} accent="#E67E5F" />
            <StatCard label="CTR" value={fmtNum(data.usage.ctrCount)} accent="#2a78d6" />
          </div>
          <div className="bg-white rounded-2xl border border-border px-5 py-2">
            <KV label="Name">{data.user.companyName}</KV>
            <KV label="Email">{data.user.email}</KV>
            <KV label="Customer segment">{titleCase(data.user.customerSegment)}</KV>
            <KV label="Company profile">{data.company?.companyName || '—'}</KV>
            <KV label="Industry">{titleCase(data.company?.industry)}</KV>
            <KV label="Registered">{fmtDate(data.user.createdAt, true)}</KV>
            <KV label="Last login">{data.user.lastLoginAt ? fmtDate(data.user.lastLoginAt, true) : 'Not tracked yet'}</KV>
            <KV label="Last activity">{data.user.lastActivityAt ? fmtDate(data.user.lastActivityAt, true) : 'Not tracked yet'}</KV>
            <KV label="Tracked logins">{fmtNum(data.loginCount)}</KV>
            <KV label="First / last analysis">{fmtDate(data.usage.firstAnalysisAt)} / {fmtDate(data.usage.lastAnalysisAt)}</KV>
          </div>
          <div className="bg-white rounded-2xl border border-border p-5">
            <h3 className="font-semibold mb-2">Recent analyses</h3>
            <AnalysisList items={data.recentAnalyses} />
          </div>
          <div className="bg-white rounded-2xl border border-border p-5">
            <h3 className="font-semibold mb-2">Recent sessions</h3>
            {data.recentSessions.length === 0 ? <Empty>No tracked sessions yet.</Empty> : (
              <ul className="divide-y divide-border">
                {data.recentSessions.map(s => (
                  <li key={s._id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                    <div>
                      <div>{fmtDate(s.loginAt, true)} <span className="text-xs text-muted">({s.method})</span></div>
                      <div className="text-xs text-muted">Last activity {fmtRelative(s.lastActivityAt)}{s.logoutAt ? ` · logged out ${fmtDate(s.logoutAt, true)}` : ''}</div>
                    </div>
                    <Badge tone={STATUS_TONE[s.status]}>{titleCase(s.status)}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </Drawer>
  )
}
