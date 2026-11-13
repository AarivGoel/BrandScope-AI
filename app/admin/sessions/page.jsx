'use client'

import { useState } from 'react'
import { adminApi } from '@/lib/adminApi'
import { useAdminData, useDebounced } from '@/components/admin/useAdminData'
import {
  PageHeader, Panel, StatCard, Loading, ErrorState, Empty, Notice, Badge, Pagination, SearchBox, SelectBox, RangeFilter,
  STATUS_TONE, fmtNum, fmtDate, fmtRelative, titleCase
} from '@/components/admin/ui'

function shortAgent(ua) {
  if (!ua) return '—'
  const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Other'
  const os = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : ''
  return os ? `${browser} · ${os}` : browser
}

function duration(s) {
  const end = s.logoutAt || s.lastActivityAt
  const ms = new Date(end) - new Date(s.loginAt)
  if (!(ms > 0)) return '< 1 min'
  const min = Math.round(ms / 60000)
  if (min < 60) return `${Math.max(min, 1)} min`
  const h = Math.floor(min / 60)
  return h < 48 ? `${h} h ${min % 60} m` : `${Math.round(h / 24)} d`
}

export default function AdminSessionsPage() {
  const [role, setRole] = useState('user')
  const [status, setStatus] = useState('all')
  const [range, setRange] = useState('30d')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const q = useDebounced(search)

  const { data, loading, error, reload } = useAdminData(
    () => adminApi.sessions({ role, status: status === 'all' ? undefined : status, range, search: q, page, limit: 25 }),
    [role, status, range, q, page]
  )
  const reset = (setter) => (v) => { setter(v); setPage(1) }

  return (
    <>
      <PageHeader
        eyebrow="Login Sessions"
        title="Authentication activity"
        description="Successful logins and registrations, logout events and session status. Passwords, tokens and secrets are never stored or shown."
        actions={<RangeFilter value={range} onChange={reset(setRange)} />}
      />

      {data && (
        <div className="space-y-4 mb-6">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <StatCard label="Active now" value={fmtNum(data.summary.active)} sub={`Activity within ${data.activeWindowMinutes} min`} accent="#1baf7a" />
            <StatCard label="Idle" value={fmtNum(data.summary.idle)} sub="Token valid, no recent activity" />
            <StatCard label="Logged out" value={fmtNum(data.summary.ended)} sub="Explicit logout recorded" />
            <StatCard label="Expired" value={fmtNum(data.summary.expired)} sub="Token lifetime passed" />
            <StatCard label="Logins (24 h)" value={fmtNum(data.summary.logins24h)} sub={`${fmtNum(data.summary.total)} sessions tracked`} accent="#6250d6" />
          </div>
          <Notice>
            <b>How status is determined:</b> sessions are recorded at each successful login or registration (since {data.loginTrackingSince ? fmtDate(data.loginTrackingSince, true) : 'deployment of the admin dashboard; none recorded yet'}).
            “Active” means an authenticated API request was seen in the last {data.activeWindowMinutes} minutes. Closing the browser without logging out cannot be detected,
            so such sessions show as “Idle” until their token expires.
            {role === 'admin' && <> All five administrators share one account, so admin sessions <b>cannot</b> be attributed to an individual team member.</>}
          </Notice>
        </div>
      )}

      <Panel>
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <SearchBox value={search} onChange={reset(setSearch)} placeholder="Search email or company" />
          <SelectBox label="Status" value={status} onChange={reset(setStatus)}
            options={[{ value: 'all', label: 'All statuses' }, { value: 'active', label: 'Active' }, { value: 'idle', label: 'Idle' }, { value: 'ended', label: 'Logged out' }, { value: 'expired', label: 'Expired' }]} />
          <SelectBox label="Account type" value={role} onChange={reset(setRole)}
            options={[{ value: 'user', label: 'User sessions' }, { value: 'admin', label: 'Shared admin sessions' }]} />
        </div>

        {loading && !data ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : (
          <>
            <div className="overflow-x-auto -mx-5 md:-mx-6">
              <table className="w-full text-sm min-w-[900px]">
                <thead className="text-left text-xs uppercase tracking-wider text-muted bg-beige">
                  <tr>
                    <th className="px-4 py-3 pl-5 md:pl-6 font-semibold">Account</th>
                    <th className="px-4 py-3 font-semibold">Login time</th>
                    <th className="px-4 py-3 font-semibold">Last activity</th>
                    <th className="px-4 py-3 font-semibold">Logout</th>
                    <th className="px-4 py-3 font-semibold">Duration</th>
                    <th className="px-4 py-3 font-semibold">Client</th>
                    <th className="px-4 py-3 pr-5 md:pr-6 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.sessions.map(s => (
                    <tr key={s._id} className="border-t border-border">
                      <td className="px-4 py-3 pl-5 md:pl-6">
                        <div className="font-medium">{s.companyName || '—'}</div>
                        <div className="text-xs text-muted">{s.email}{s.method === 'register' ? ' · via registration' : ''}</div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">{fmtDate(s.loginAt, true)}</td>
                      <td className="px-4 py-3 whitespace-nowrap text-muted" title={fmtDate(s.lastActivityAt, true)}>{fmtRelative(s.lastActivityAt)}</td>
                      <td className="px-4 py-3 whitespace-nowrap text-muted">{s.logoutAt ? fmtDate(s.logoutAt, true) : '—'}</td>
                      <td className="px-4 py-3 whitespace-nowrap text-muted">{duration(s)}</td>
                      <td className="px-4 py-3 whitespace-nowrap text-muted">{shortAgent(s.userAgent)}</td>
                      <td className="px-4 py-3 pr-5 md:pr-6"><Badge tone={STATUS_TONE[s.status]}>{s.status === 'ended' ? 'Logged out' : titleCase(s.status)}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {data.sessions.length === 0 && <Empty>No sessions recorded for these filters.</Empty>}
            <Pagination {...data.pagination} onPage={setPage} />
          </>
        )}
      </Panel>
    </>
  )
}
