import { ChevronsUpDown } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

export type ComboItem = { value: number; label: string; keywords?: string[]; render?: ReactNode; disabled?: boolean }

/** Searchable select. The trigger's accessible name is `label`. */
export function Combobox({
  label,
  value,
  onChange,
  items,
  placeholder,
  searchPlaceholder,
  invalid,
  className,
  footer,
  renderValue,
}: {
  label: string
  value: number | null | undefined
  onChange: (v: number) => void
  items: ComboItem[]
  placeholder: string
  searchPlaceholder?: string
  invalid?: boolean
  className?: string
  footer?: ReactNode
  renderValue?: (item: ComboItem) => ReactNode
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const selected = items.find((i) => i.value === value)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={label}
          aria-invalid={invalid || undefined}
          className={cn(
            'flex h-9 w-full items-center justify-between gap-2 rounded-md border border-input bg-transparent px-3 text-left text-sm shadow-xs transition-[color,box-shadow,border-color] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive dark:bg-input/30',
            className,
          )}
        >
          <span className={cn('min-w-0 flex-1 truncate', !selected && 'text-muted-foreground')}>
            {selected ? (renderValue ? renderValue(selected) : selected.label) : placeholder}
          </span>
          <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.5} aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] min-w-[320px] p-0" align="start">
        <Command label={`${t('common.search')}: ${label}`}>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList>
            <CommandEmpty>{t('common.noResults')}</CommandEmpty>
            <CommandGroup>
              {items.map((i) => (
                <CommandItem
                  key={i.value}
                  value={`${i.label} ${(i.keywords ?? []).join(' ')} #${i.value}`}
                  disabled={i.disabled}
                  onSelect={() => {
                    onChange(i.value)
                    setOpen(false)
                  }}
                >
                  {i.render ?? i.label}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
          {footer && <div className="border-t p-1">{footer}</div>}
        </Command>
      </PopoverContent>
    </Popover>
  )
}
