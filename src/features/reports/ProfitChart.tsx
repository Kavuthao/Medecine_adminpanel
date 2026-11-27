import { useTranslation } from 'react-i18next'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { ProfitRow } from '@/api/types'
import { axisProps, formatKip, gridProps, kipShort, monthLabel, TooltipCard } from './chartParts'

/** Single-series hero: monthly lot-based profit. Revenue and cost live in the tooltip. */
export function ProfitChart({ data, height = 300 }: { data: ProfitRow[]; height?: number }) {
  const { t } = useTranslation()
  const last = data.length - 1
  return (
    <div style={{ height }} role="img" aria-label={t('reports.profit')}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barCategoryGap="28%">
          <CartesianGrid {...gridProps} />
          <XAxis dataKey="month" tickFormatter={monthLabel} {...axisProps} dy={6} />
          <YAxis tickFormatter={kipShort} width={44} {...axisProps} />
          <Tooltip
            cursor={{ fill: 'var(--secondary)', opacity: 0.7 }}
            content={({ active, payload }) => {
              const row = payload?.[0]?.payload as ProfitRow | undefined
              if (!active || !row) return null
              const margin = row.revenue ? Math.round((row.profit / row.revenue) * 100) : 0
              return (
                <TooltipCard
                  title={monthLabel(row.month)}
                  rows={[
                    { label: t('reports.profitLabel'), value: formatKip(row.profit), color: 'var(--primary)', strong: true },
                    { label: t('reports.revenue'), value: formatKip(row.revenue) },
                    { label: t('reports.cost'), value: formatKip(row.cost) },
                    { label: t('reports.margin'), value: `${margin}%` },
                  ]}
                />
              )
            }}
          />
          <Bar dataKey="profit" radius={[4, 4, 0, 0]} maxBarSize={56}>
            {data.map((row, i) => (
              <Cell key={row.month} fill="var(--primary)" fillOpacity={i === last ? 1 : 0.5} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
