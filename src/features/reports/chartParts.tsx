import dayjs from 'dayjs'
import type { ReactNode } from 'react'
import { formatKip } from '@/lib/format'

export const monthLabel = (m: string) => dayjs(`${m}-01`).format('MMM YY')
export const kipShort = (n: number) => {
  const a = Math.abs(n)
  if (a >= 1_000_000) return `${(n / 1_000_000).toFixed(a >= 10_000_000 ? 0 : 1)}M`
  if (a >= 1_000) return `${Math.round(n / 1_000)}K`
  return String(n)
}

export const axisProps = {
  tickLine: false,
  axisLine: false,
  tick: { fill: 'var(--muted-foreground)', fontSize: 12, fontFamily: 'IBM Plex Mono, monospace' },
} as const

export const gridProps = { stroke: 'var(--border)', vertical: false } as const

type Row = { label: string; value: ReactNode; color?: string; strong?: boolean }

/** Tooltip card: text in text tokens, a colored swatch carries identity. */
export function TooltipCard({ title, rows }: { title: ReactNode; rows: Row[] }) {
  return (
    <div className="min-w-44 rounded-lg border bg-popover px-3 py-2.5 text-xs shadow-[0_8px_24px_rgba(0,0,0,0.08)]">
      <div className="mb-1.5 text-muted-foreground">{title}</div>
      <div className="flex flex-col gap-1">
        {rows.map((r) => (
          <div key={r.label} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-text-secondary">
              {r.color && <span className="size-2 rounded-[2px]" style={{ background: r.color }} aria-hidden />}
              {r.label}
            </span>
            <span className={r.strong ? 'font-medium tabular text-foreground' : 'tabular text-foreground'}>{r.value}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export { formatKip }
