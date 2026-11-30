'use client'

import { useState } from 'react'
import { adminApi } from '@/lib/adminApi'
import { useAdminData, useDebounced } from '@/components/admin/useAdminData'
import {
  PageHeader, Panel, StatCard, Loading, ErrorState, Empty, Notice, Badge, Pagination, SearchBox, SelectBox, RangeFilter,
  fmtNum, fmtDate, fmtRelative
} from '@/components/admin/ui'

function shortAgent(ua) {
  if (!ua) return '—'
  const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Other'
  const os = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : ''
  return os ? `${browser} · ${os}` : browser
}

const TYPE_TONE = { login_success: 'green', login_failed: 'amber', lockout: 'red' }
const FLAG_LABEL = { new_ip: 'New IP for this account', unusual_time: 'Unusual time of day' }

export default function AdminSecurityPage() {
  const [role, setRole] = useState('all')
  const [type, setType] = useState('all')
  const [flaggedOnly, setFlaggedOnly] = useState('all')
  const [range, setRange] = useState('7d')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const q = useDebounced(search)

  const { data, loading, error, reload } = useAdminData(
    () => adminApi.security({
      role: role === 'all' ? undefined : role,
      type: type === 'all' ? undefined : type,
      flagged: flaggedOnly === 'flagged' ? 'true' : undefined,
      range, search: q, page, limit: 25
    }),
    [role, type, flaggedOnly, range, q, page]
  )
  const reset = (setter) => (v) => { setter(v); setPage(1) }

  return (
    <>
      <PageHeader
        eyebrow="Security Monitoring"
        title="Login activity & anomaly flags"
        description="A lightweight SIEM-style feed of every login attempt. Successful logins are automatically flagged when they come from an IP or time of day unusual for that account."
        actions={<RangeFilter value={range} onChange={reset(setRange)} />}
      />

      {data && (
        <div className="space-y-4 mb-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Failed logins (24h)" value={fmtNum(data.summary.failedLogins24h)} sub="Wrong password or unknown email" accent="#d97706" />
            <StatCard label="Lockouts (24h)" value={fmtNum(data.summary.lockouts24h)} sub="5+ failures, 15-min lock" accent="#dc2626" />
            <StatCard label="Flagged logins (24h)" value={fmtNum(data.summary.flaggedLogins24h)} sub="New IP or unusual time" accent="#d97706" />
            <StatCard label="Successful logins (24h)" value={fmtNum(data.summary.successfulLogins24h)} sub="All accounts" accent="#1baf7a" />
          </div>
          <Notice>
            <b>How flagging works:</b> a successful login is flagged <b>New IP</b> if that email has never logged in from this IP before, and <b>Unusual time</b> if it falls outside
            that account's normal login hours (based on its last 50 logins). A brand-new account needs at least 3 prior logins before time-of-day flagging starts, so early logins are never
            flagged for lacking history. Flags are informational, not automatic blocks — they're meant to be reviewed here.
          </Notice>
        </div>
      )}

      <Panel>
        <div className="flex flex-col sm:flex-row gap-3 mb-4 flex-wrap">
          <SearchBox value={search} onChange={reset(setSearch)} placeholder="Search email or IP" />
          <SelectBox label="Event type" value={type} onChange={reset(setType)}
            options={[{ value: 'all', label: 'All events' }, { value: 'login_success', label: 'Successful logins' }, { value: 'login_failed', label: 'Failed attempts' }, { value: 'lockout', label: 'Lockouts' }]} />
          <SelectBox label="Account type" value={role} onChange={reset(setRole)}
            options={[{ value: 'all', label: 'All accounts' }, { value: 'user', label: 'Users' }, { value: 'admin', label: 'Admin' }]} />
          <SelectBox label="Flags" value={flaggedOnly} onChange={reset(setFlaggedOnly)}
            options={[{ value: 'all', label: 'All logins' }, { value: 'flagged', label: 'Flagged only' }]} />
        </div>

        {loading && !data ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : (
          <>
            <div className="overflow-x-auto -mx-5 md:-mx-6">
              <table className="w-full text-sm min-w-[900px]">
                <thead className="text-left text-xs uppercase tracking-wider text-muted bg-beige">
                  <tr>
                    <th className="px-4 py-3 pl-5 md:pl-6 font-semibold">Time</th>
                    <th className="px-4 py-3 font-semibold">Event</th>
                    <th className="px-4 py-3 font-semibold">Account</th>
                    <th className="px-4 py-3 font-semibold">IP address</th>
                    <th className="px-4 py-3 font-semibold">Client</th>
                    <th className="px-4 py-3 pr-5 md:pr-6 font-semibold">Flags</th>
                  </tr>
                </thead>
                <tbody>
                  {data.events.map(e => (
                    <tr key={e._id} className="border-t border-border">
                      <td className="px-4 py-3 pl-5 md:pl-6 whitespace-nowrap" title={fmtDate(e.createdAt, true)}>{fmtRelative(e.createdAt)}</td>
                      <td className="px-4 py-3 whitespace-nowrap"><Badge tone={TYPE_TONE[e.type]}>{e.label}</Badge></td>
                      <td className="px-4 py-3">
                        <div className="font-medium">{e.email || '—'}</div>
                        <div className="text-xs text-muted">{e.role === 'admin' ? 'Shared admin account' : 'User'}{e.details ? ` · ${e.details}` : ''}</div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-muted font-mono text-xs">{e.ip || '—'}</td>
                      <td className="px-4 py-3 whitespace-nowrap text-muted">{shortAgent(e.userAgent)}</td>
                      <td className="px-4 py-3 pr-5 md:pr-6">
                        {e.flags && e.flags.length > 0
                          ? <div className="flex flex-wrap gap-1">{e.flags.map(f => <Badge key={f} tone="amber">{FLAG_LABEL[f] || f}</Badge>)}</div>
                          : <span className="text-muted text-xs">—</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {data.events.length === 0 && <Empty>No security events recorded for these filters.</Empty>}
            <Pagination {...data.pagination} onPage={setPage} />
          </>
        )}
      </Panel>
    </>
  )
}