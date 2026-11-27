import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'

export type Option = { value: string; label: string }

/** Radix select bound to a numeric or string value. */
export function SelectField({
  id,
  value,
  onChange,
  options,
  placeholder,
  invalid,
  className,
  disabled,
}: {
  id?: string
  value: string | number | undefined | null
  onChange: (v: string) => void
  options: Option[]
  placeholder?: string
  invalid?: boolean
  className?: string
  disabled?: boolean
}) {
  return (
    <Select value={value === undefined || value === null || value === 0 ? '' : String(value)} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger id={id} aria-invalid={invalid || undefined} className={cn('h-9 w-full', className)}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
