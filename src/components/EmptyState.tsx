import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

export function EmptyState({ icon: Icon, title, children }: { icon?: LucideIcon; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      {Icon && <Icon className="mb-1 size-6 text-muted-foreground" strokeWidth={1.5} aria-hidden />}
      <p className="text-sm text-text-secondary">{title}</p>
      {children}
    </div>
  )
}
