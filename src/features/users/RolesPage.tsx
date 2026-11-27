import { Plus, Trash2 } from 'lucide-react'
import { Fragment, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { apiError } from '@/api/client'
import { useCreateRole, useDeleteRole, useRoles, useUpdateRole, useUsers } from '@/api/hooks'
import { CrudDialog } from '@/components/CrudDialog'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { PERMISSIONS, type Permission } from '@/schemas'

const GROUPS: { key: string; perms: Permission[] }[] = [
  { key: 'nav.main', perms: ['dashboard.view', 'prescriptions.read', 'prescriptions.write', 'dispense', 'patients.manage', 'reports.view'] },
  { key: 'nav.stock', perms: ['stock.read', 'stock.receive', 'stock.adjust'] },
  { key: 'nav.data', perms: ['drugs.read', 'drugs.manage'] },
  { key: 'nav.admin', perms: ['users.manage', 'settings.manage', 'logs.view', 'backup.manage'] },
]
const NameSchema = z.object({ name: z.string().trim().min(1, 'validation.required').max(50) })

export default function RolesPage() {
  const { t } = useTranslation()
  const { data: roles = [] } = useRoles()
  const { data: users = [] } = useUsers()
  const update = useUpdateRole()
  const create = useCreateRole()
  const remove = useDeleteRole()
  const [edits, setEdits] = useState<Record<number, Permission[]>>({})
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const draft = useMemo(
    () => Object.fromEntries(roles.map((r) => [r.id, edits[r.id] ?? r.permissions])) as Record<number, Permission[]>,
    [roles, edits],
  )

  const dirty = useMemo(
    () => roles.filter((r) => [...(draft[r.id] ?? [])].sort().join() !== [...r.permissions].sort().join()),
    [roles, draft],
  )
  const toggle = (roleId: number, p: Permission) =>
    setEdits((e) => {
      const cur = e[roleId] ?? draft[roleId] ?? []
      return { ...e, [roleId]: cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p] }
    })

  async function save() {
    setError(null)
    try {
      for (const r of dirty) await update.mutateAsync({ id: r.id, name: r.name, permissions: PERMISSIONS.filter((p) => draft[r.id].includes(p)) })
      setEdits({})
    } catch (e) {
      const err = apiError(e)
      setError(err.code === 'admin_lockout' ? t('role.adminLock') : err.message)
    }
  }

  return (
    <>
      <PageHeader
        title={t('role.title')}
        actions={
          <>
            <Button variant="outline" onClick={() => setAdding(true)}>
              <Plus strokeWidth={1.5} /> {t('role.add')}
            </Button>
            <Button onClick={save} disabled={!dirty.length || update.isPending}>
              {t('common.save')}
            </Button>
          </>
        }
      />
      {error && (
        <p role="alert" className="mb-4 text-sm text-negative">
          {error}
        </p>
      )}
      <div className="overflow-x-auto rounded-xl border bg-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b">
              <th className="h-14 px-5 text-left text-xs font-normal text-muted-foreground">{t('role.permission')}</th>
              {roles.map((r) => {
                const count = users.filter((u) => u.role_id === r.id).length
                return (
                  <th key={r.id} className="w-40 px-3 text-center font-normal">
                    <div className="flex items-center justify-center gap-1">
                      <span className="font-medium">{r.name}</span>
                      {count === 0 && r.id !== 1 && (
                        <Button variant="ghost" size="icon-xs" aria-label={`${t('common.delete')} ${r.name}`} onClick={() => remove.mutate(r.id)}>
                          <Trash2 className="text-muted-foreground" strokeWidth={1.5} />
                        </Button>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground">{t('role.users', { count })}</div>
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {GROUPS.map((g) => (
              <Fragment key={g.key}>
                <tr>
                  <td colSpan={roles.length + 1} className="bg-secondary/50 px-5 py-2 text-xs text-muted-foreground">
                    {t(g.key)}
                  </td>
                </tr>
                {g.perms.map((p) => (
                  <tr key={p} className="border-t">
                    <td className="h-11 px-5">{t(`role.perms.${p}`)}</td>
                    {roles.map((r) => (
                      <td key={r.id} className="text-center">
                        <Checkbox
                          aria-label={`${r.name}: ${t(`role.perms.${p}`)}`}
                          checked={draft[r.id]?.includes(p) ?? false}
                          onCheckedChange={() => toggle(r.id, p)}
                          disabled={r.id === 1 && p === 'users.manage'}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      <CrudDialog
        open={adding}
        onOpenChange={setAdding}
        title={t('role.add')}
        schema={NameSchema}
        initial={{ name: '' }}
        fields={[{ name: 'name', label: t('role.name'), full: true }]}
        onSubmit={(v) => create.mutateAsync({ name: v.name, permissions: ['dashboard.view'] })}
      />
    </>
  )
}
