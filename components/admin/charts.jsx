'use client'

import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip
} from 'recharts'
import { SERIES, ChartTooltip, Legend, fmtPeriod, fmtNum } from '@/components/admin/ui'

const axis = { stroke: '#9a9a9a', fontSize: 11, tickLine: false, axisLine: false }

// Multi-series trend lines on a single shared y-axis.
export function TrendChart({ data, keys, height = 260, stacked = false }) {
  return (
    <div>
      {keys.length > 1 && <Legend keys={keys} />}
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid stroke="#eeeae4" vertical={false} />
            <XAxis dataKey="period" tickFormatter={fmtPeriod} minTickGap={24} {...axis} />
            <YAxis allowDecimals={false} width={44} {...axis} />
            <Tooltip content={<ChartTooltip />} cursor={{ stroke: '#cfcac2', strokeWidth: 1 }} />
            {keys.map(k => (
              <Area
                key={k}
                type="monotone"
                dataKey={k}
                stackId={stacked ? 's' : undefined}
                stroke={SERIES[k].color}
                strokeWidth={2}
                fill={SERIES[k].color}
                fillOpacity={stacked ? 0.35 : 0.08}
                dot={false}
                activeDot={{ r: 4, stroke: '#fff', strokeWidth: 2 }}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

// Grouped bars per period (e.g. monthly comparison of the two models).
export function GroupedBars({ data, keys, height = 260, xKey = 'period', xFormat = fmtPeriod }) {
  return (
    <div>
      {keys.length > 1 && <Legend keys={keys} />}
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }} barGap={2} barCategoryGap="25%">
            <CartesianGrid stroke="#eeeae4" vertical={false} />
            <XAxis dataKey={xKey} tickFormatter={xFormat} minTickGap={12} {...axis} />
            <YAxis allowDecimals={false} width={44} {...axis} />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: '#f4f1ec' }} />
            {keys.map(k => <Bar key={k} dataKey={k} fill={SERIES[k].color} radius={[4, 4, 0, 0]} maxBarSize={28} />)}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

// Horizontal ranked bars for categorical breakdowns (single colour, values labelled in text).
export function RankBars({ rows, labelKey, color = '#2a78d6', format = (s) => s }) {
  const max = Math.max(1, ...rows.map(r => r.count))
  if (!rows.length) return <div className="text-sm text-muted py-6 text-center">No data in this range.</div>
  return (
    <ul className="space-y-2.5">
      {rows.map(r => (
        <li key={r[labelKey]} className="text-sm">
          <div className="flex justify-between mb-1">
            <span className="truncate pr-2">{format(r[labelKey])}</span>
            <span className="font-semibold tabular-nums">{fmtNum(r.count)}</span>
          </div>
          <div className="h-2 rounded-full bg-beige-dark overflow-hidden">
            <div className="h-full rounded-full" style={{ width: `${(r.count / max) * 100}%`, background: color }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

// Two-part share bar (Brand vs CTR) with labels, instead of a pie.
export function ShareBar({ a, b, aKey = 'brand', bKey = 'ctr' }) {
  const total = a + b
  const pa = total ? Math.round((a / total) * 100) : 0
  return (
    <div>
      <div className="flex h-3 rounded-full overflow-hidden bg-beige-dark gap-[2px]">
        {total > 0 && <div style={{ width: `${pa}%`, background: SERIES[aKey].color }} />}
        {total > 0 && <div style={{ width: `${100 - pa}%`, background: SERIES[bKey].color }} />}
      </div>
      <div className="flex flex-col gap-1.5 text-xs mt-3">
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: SERIES[aKey].color }} />{SERIES[aKey].label} <b>{fmtNum(a)}</b> ({total ? pa : 0}%)</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: SERIES[bKey].color }} />{SERIES[bKey].label} <b>{fmtNum(b)}</b> ({total ? 100 - pa : 0}%)</span>
      </div>
    </div>
  )
}

// Accessible table view for any series.
export function SeriesTable({ data, keys }) {
  return (
    <details className="mt-3 text-xs">
      <summary className="cursor-pointer text-muted hover:text-charcoal">Show data table</summary>
      <div className="overflow-x-auto mt-2 max-h-64">
        <table className="w-full text-left">
          <thead className="text-muted"><tr><th className="py-1 pr-4">Period</th>{keys.map(k => <th key={k} className="py-1 pr-4">{SERIES[k].label}</th>)}</tr></thead>
          <tbody>
            {data.filter(r => keys.some(k => r[k])).map(r => (
              <tr key={r.period} className="border-t border-border"><td className="py-1 pr-4">{fmtPeriod(r.period)}</td>{keys.map(k => <td key={k} className="py-1 pr-4 tabular-nums">{fmtNum(r[k])}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}
