'use client'

import { useEffect } from 'react'
import { Loader2, X, ChevronLeft, ChevronRight, Info, AlertTriangle } from 'lucide-react'

// Fixed entity → colour mapping (validated for colour-vision deficiency separation).
// Colour follows the entity everywhere in the admin dashboard.
export const SERIES = {
  brand: { label: 'Brand Consistency', color: '#E67E5F' },
  ctr: { label: 'CTR Prediction', color: '#2a78d6' },
  users: { label: 'User registrations', color: '#1baf7a' },
  registrations: { label: 'Registrations', color: '#1baf7a' },
  logins: { label: 'Successful logins', color: '#6250d6' },
  companies: { label: 'Company registrations', color: '#eda100' }
}

export const STATUS_TONE = { active: 'green', idle: 'amber', ended: 'gray', expired: 'red' }

export const RANGES = [
  { key: '7d', label: '7 days' },
  { key: '30d', label: '30 days' },
  { key: '90d', label: '90 days' },
  { key: 'all', label: 'All time' }
]

export const fmtNum = (n) => (n === null || n === undefined ? '—' : Number(n).toLocaleString('en-IN'))

export function fmtDate(d, withTime = false) {
  if (!d) return '—'
  const date = new Date(d)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('en-IN', withTime
    ? { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }
    : { day: '2-digit', month: 'short', year: 'numeric' })
}

export function fmtRelative(d) {
  if (!d) return '—'
  const diff = Date.now() - new Date(d).getTime()
  const min = Math.round(diff / 60000)
  if (min < 1) return 'just now'
  if (min < 60) return `${min} min ago`
  const h = Math.round(min / 60)
  if (h < 24) return `${h} h ago`
  const days = Math.round(h / 24)
  if (days < 30) return `${days} d ago`
  return fmtDate(d)
}

export function fmtPeriod(p) {
  if (!p) return ''
  if (p.length === 7) {
    const [y, m] = p.split('-')
    return new Date(Date.UTC(+y, +m - 1, 1)).toLocaleString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' })
  }
  const [y, m, d] = p.split('-')
  return new Date(Date.UTC(+y, +m - 1, +d)).toLocaleString('en-IN', { day: '2-digit', month: 'short', timeZone: 'UTC' })
}

export const titleCase = (s) => (s ? String(s).replace(/[_-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : '—')

export function PageHeader({ eyebrow, title, description, actions }) {
  return (
    <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-8">
      <div>
        {eyebrow && <div className="text-xs font-bold uppercase tracking-[0.2em] text-coral mb-2">{eyebrow}</div>}
        <h1 className="font-display text-3xl md:text-4xl font-bold">{title}</h1>
        {description && <p className="text-muted mt-2 max-w-2xl text-sm">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function RangeFilter({ value, onChange }) {
  return (
    <div className="inline-flex rounded-lg border border-border bg-white p-1" role="group" aria-label="Time range">
      {RANGES.map(r => (
        <button
          key={r.key}
          onClick={() => onChange(r.key)}
          aria-pressed={value === r.key}
          className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap transition ${value === r.key ? 'bg-charcoal text-white' : 'text-muted hover:text-charcoal'}`}
        >
          {r.label}
        </button>
      ))}
    </div>
  )
}

export function StatCard({ label, value, sub, icon, accent }) {
  return (
    <div className="bg-white rounded-2xl border border-border p-4 sm:p-5 relative overflow-hidden min-w-0">
      {accent && <div className="absolute top-0 left-0 right-0 h-1" style={{ background: accent }} />}
      <div className="flex items-center justify-between mb-3">
        <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-muted">{label}</span>
        {icon && <span className="text-coral">{icon}</span>}
      </div>
      <div className="font-display text-3xl font-bold tabular-nums">{value}</div>
      {sub && <div className="text-xs text-muted mt-1.5">{sub}</div>}
    </div>
  )
}

export function Panel({ title, description, children, actions, className = '' }) {
  return (
    <section className={`bg-white rounded-2xl border border-border p-5 md:p-6 min-w-0 ${className}`}>
      {(title || actions) && (
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            {title && <h2 className="font-semibold text-base">{title}</h2>}
            {description && <p className="text-xs text-muted mt-0.5">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  )
}

export function Legend({ keys }) {
  return (
    <div className="flex flex-wrap gap-4 text-xs text-muted mb-3">
      {keys.map(k => (
        <span key={k} className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm" style={{ background: SERIES[k].color }} />
          {SERIES[k].label}
        </span>
      ))}
    </div>
  )
}

export function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white border border-border rounded-lg shadow-sm px-3 py-2 text-xs">
      <div className="font-semibold mb-1">{fmtPeriod(label) || label}</div>
      {payload.map(p => (
        <div key={p.dataKey} className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-sm" style={{ background: p.color || p.fill }} />
          <span className="text-muted">{SERIES[p.dataKey]?.label || p.name}</span>
          <span className="ml-auto font-semibold tabular-nums pl-3">{fmtNum(p.value)}</span>
        </div>
      ))}
    </div>
  )
}

export function Notice({ children, tone = 'info' }) {
  const Icon = tone === 'warn' ? AlertTriangle : Info
  const cls = tone === 'warn' ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-beige-dark border-border text-charcoal-light'
  return (
    <div className={`flex gap-2 items-start text-xs rounded-xl border px-4 py-3 ${cls}`}>
      <Icon className="w-4 h-4 shrink-0 mt-0.5" />
      <div>{children}</div>
    </div>
  )
}

export function Loading({ label = 'Loading…' }) {
  return (
    <div className="flex items-center justify-center py-16 text-muted text-sm gap-2">
      <Loader2 className="w-4 h-4 animate-spin" /> {label}
    </div>
  )
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="bg-white border border-border rounded-2xl p-8 text-center">
      <p className="text-sm text-red-700 mb-3">{message}</p>
      {onRetry && <button onClick={onRetry} className="text-sm font-semibold text-coral hover:underline">Try again</button>}
    </div>
  )
}

export function Empty({ children }) {
  return <div className="text-center text-sm text-muted py-10">{children}</div>
}

export function Badge({ children, tone = 'neutral' }) {
  const tones = {
    neutral: 'bg-beige-dark text-charcoal-light',
    coral: 'bg-coral/10 text-coral-dark',
    blue: 'bg-blue-50 text-blue-800',
    green: 'bg-emerald-50 text-emerald-800',
    amber: 'bg-amber-50 text-amber-800',
    gray: 'bg-gray-100 text-gray-600',
    red: 'bg-red-50 text-red-700'
  }
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${tones[tone]}`}>{children}</span>
}

export function ModelBadge({ type }) {
  return type === 'ctr'
    ? <Badge tone="blue">CTR · CatBoost v5</Badge>
    : <Badge tone="coral">Brand Consistency</Badge>
}

export function Pagination({ page, pages, total, onPage }) {
  if (!total) return null
  return (
    <div className="flex items-center justify-between text-xs text-muted pt-4">
      <span>{fmtNum(total)} result{total === 1 ? '' : 's'} · page {page} of {pages}</span>
      <div className="flex gap-1">
        <button disabled={page <= 1} onClick={() => onPage(page - 1)} className="p-1.5 rounded-md border border-border bg-white disabled:opacity-40" aria-label="Previous page">
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button disabled={page >= pages} onClick={() => onPage(page + 1)} className="p-1.5 rounded-md border border-border bg-white disabled:opacity-40" aria-label="Next page">
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  )
}

export function SelectBox({ value, onChange, options, label }) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={e => onChange(e.target.value)}
      className="h-10 rounded-lg border border-border bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-coral"
    >
      {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  )
}

export function SearchBox({ value, onChange, placeholder }) {
  return (
    <input
      type="search"
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      className="h-10 w-full sm:w-72 rounded-lg border border-border bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-coral"
    />
  )
}

export function Drawer({ open, onClose, title, children }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[60] flex justify-end">
      <div className="absolute inset-0 bg-charcoal/40" onClick={onClose} />
      <aside role="dialog" aria-modal="true" aria-label={title} className="relative w-full max-w-xl h-full bg-beige overflow-y-auto shadow-xl">
        <div className="sticky top-0 bg-white border-b border-border px-6 py-4 flex items-center justify-between z-10">
          <h2 className="font-display text-xl font-bold truncate pr-4">{title}</h2>
          <button onClick={onClose} className="p-1.5 rounded-md hover:bg-beige-dark" aria-label="Close"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-6 space-y-5">{children}</div>
      </aside>
    </div>
  )
}

export function KV({ label, children }) {
  return (
    <div className="flex justify-between gap-4 py-2 border-b border-border last:border-0 text-sm">
      <span className="text-muted">{label}</span>
      <span className="text-right font-medium break-all">{children}</span>
    </div>
  )
}

export function SortHeader({ label, field, sort, order, onSort, className = '' }) {
  const active = sort === field
  return (
    <th className={`px-4 py-3 font-semibold ${className}`}>
      <button onClick={() => onSort(field)} className={`inline-flex items-center gap-1 ${active ? 'text-charcoal' : ''}`}>
        {label}{active ? (order === 'asc' ? ' ↑' : ' ↓') : ''}
      </button>
    </th>
  )
}

export function AnalysisList({ items }) {
  if (!items?.length) return <Empty>No successful analyses recorded yet.</Empty>
  return (
    <ul className="divide-y divide-border">
      {items.map(a => (
        <li key={a._id} className="py-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <ModelBadge type={a.analysisType} />
              <span className="text-sm font-medium truncate">{a.companyName}</span>
            </div>
            <div className="text-xs text-muted mt-1">
              {a.analysisType === 'ctr'
                ? <>Best platform <b className="text-charcoal">{a.summary?.best_platform || '—'}</b>{a.summary?.expected_ctr_percent != null && <> · expected CTR {a.summary.expected_ctr_percent}%</>} · {titleCase(a.input?.customer_segment)} / {titleCase(a.input?.campaign_goal)} · ₹{fmtNum(a.input?.daily_budget_inr)}/day</>
                : <>Score <b className="text-charcoal">{a.summary?.overall_score ?? '—'}</b> · {a.summary?.status || '—'} · {a.input?.referenceCount ?? '—'} reference image(s)</>}
            </div>
          </div>
          <span className="text-xs text-muted whitespace-nowrap">{fmtDate(a.createdAt, true)}</span>
        </li>
      ))}
    </ul>
  )
}
