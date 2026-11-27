import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

/** Label + control + inline error (error is an i18n key or plain text). */
export function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
  className,
  optional,
}: {
  label: ReactNode
  htmlFor?: string
  error?: string
  hint?: ReactNode
  children: ReactNode
  className?: string
  optional?: boolean
}) {
  const { t } = useTranslation()
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <Label htmlFor={htmlFor} className="text-sm font-normal text-text-secondary">
        {label}
        {optional && <span className="text-muted-foreground"> · {t('common.optional')}</span>}
      </Label>
      {children}
      {error ? (
        <p className="text-xs text-negative" role="alert">
          {t(error, { defaultValue: error })}
        </p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  )
}
