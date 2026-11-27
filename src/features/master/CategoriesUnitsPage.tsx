import { Check, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { categories, units, useDrugs } from '@/api/hooks'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

type Resource = typeof categories

function NameList({ title, resource, usage }: { title: string; resource: Resource; usage: (id: number) => number }) {
  const { t } = useTranslation()
  const { data = [] } = resource.useList()
  const create = resource.useCreate()
  const update = resource.useUpdate()
  const remove = resource.useDelete()
  const [draft, setDraft] = useState('')
  const [editId, setEditId] = useState<number | null>(null)
  const [editName, setEditName] = useState('')

  return (
    <Panel title={title} bodyClassName="px-0 pb-2">
      <form
        className="flex gap-2 px-5 pb-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (!draft.trim()) return
          create.mutate({ name: draft.trim() }, { onSuccess: () => setDraft('') })
        }}
      >
        <Input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={t('common.name')} aria-label={`${title}: ${t('common.name')}`} />
        <Button type="submit" variant="outline" disabled={!draft.trim()}>
          <Plus strokeWidth={1.5} /> {t('common.add')}
        </Button>
      </form>
      <ul className="border-t">
        {data.map((row) => {
          const count = usage(row.id)
          return (
            <li key={row.id} className="flex h-11 items-center gap-2 border-b px-5 last:border-0">
              {editId === row.id ? (
                <form
                  className="flex flex-1 items-center gap-1"
                  onSubmit={(e) => {
                    e.preventDefault()
                    update.mutate({ id: row.id, name: editName.trim() }, { onSuccess: () => setEditId(null) })
                  }}
                >
                  <Input autoFocus value={editName} onChange={(e) => setEditName(e.target.value)} className="h-8" aria-label={t('common.name')} />
                  <Button type="submit" size="icon-sm" variant="ghost" aria-label={t('common.save')}>
                    <Check className="size-4" strokeWidth={1.5} />
                  </Button>
                  <Button type="button" size="icon-sm" variant="ghost" aria-label={t('common.cancel')} onClick={() => setEditId(null)}>
                    <X className="size-4" strokeWidth={1.5} />
                  </Button>
                </form>
              ) : (
                <>
                  <span className="flex-1 text-sm">{row.name}</span>
                  <span className="font-mono text-xs text-muted-foreground tabular">{count}</span>
                  <Button size="icon-sm" variant="ghost" aria-label={`${t('common.edit')} ${row.name}`} onClick={() => { setEditId(row.id); setEditName(row.name) }}>
                    <Pencil className="size-4" strokeWidth={1.5} />
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    disabled={count > 0}
                    title={count > 0 ? t('drug.inUse') : undefined}
                    aria-label={`${t('common.delete')} ${row.name}`}
                    onClick={() => remove.mutate(row.id)}
                  >
                    <Trash2 className="size-4 text-muted-foreground" strokeWidth={1.5} />
                  </Button>
                </>
              )}
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}

export default function CategoriesUnitsPage() {
  const { t } = useTranslation()
  const { data: drugs = [] } = useDrugs()
  return (
    <>
      <PageHeader title={t('nav.categoriesUnits')} />
      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <NameList title={t('drug.categories')} resource={categories} usage={(id) => drugs.filter((d) => d.category_id === id).length} />
        <NameList title={t('drug.units')} resource={units} usage={(id) => drugs.filter((d) => d.unit_id === id).length} />
      </div>
    </>
  )
}
