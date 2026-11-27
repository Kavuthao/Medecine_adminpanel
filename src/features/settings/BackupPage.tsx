import dayjs from 'dayjs'
import { Download, RotateCcw, Upload } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { fetchBackup, useRestore } from '@/api/hooks'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { Button } from '@/components/ui/button'
import { resetDb } from '@/mocks/db'

export default function BackupPage() {
  const { t } = useTranslation()
  const restore = useRestore()
  const [pending, setPending] = useState<{ name: string; payload: unknown } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)

  async function download() {
    const data = await fetchBackup()
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `clinic-backup-${dayjs().format('YYYY-MM-DD')}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  async function onFile(file: File) {
    setError(null)
    try {
      setPending({ name: file.name, payload: JSON.parse(await file.text()) })
    } catch {
      setError(t('backup.invalid'))
    }
  }

  return (
    <>
      <PageHeader title={t('backup.title')} />
      <div className="grid max-w-4xl gap-6 md:grid-cols-2">
        <Panel title={t('backup.download')} description={t('backup.downloadHint')}>
          <Button onClick={download}>
            <Download strokeWidth={1.5} /> {t('backup.download')}
          </Button>
        </Panel>
        <Panel title={t('backup.restore')} description={t('backup.restoreHint')}>
          <label className="inline-flex">
            <span className="sr-only">{t('backup.restore')}</span>
            <input
              type="file"
              accept="application/json,.json"
              aria-label={t('backup.restore')}
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) onFile(f)
                e.target.value = ''
              }}
            />
            <span className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border bg-background px-4 text-sm font-medium transition-colors hover:bg-accent">
              <Upload className="size-4" strokeWidth={1.5} /> {t('common.upload')}
            </span>
          </label>
          {error && (
            <p role="alert" className="mt-3 text-sm text-negative">
              {error}
            </p>
          )}
        </Panel>
        <Panel title={t('backup.auto')} description={t('backup.autoHint')} className="md:col-span-2">
          <Button variant="outline" onClick={() => setConfirmReset(true)}>
            <RotateCcw strokeWidth={1.5} /> {t('backup.resetDemo')}
          </Button>
        </Panel>
      </div>
      <ConfirmDialog
        open={!!pending}
        onOpenChange={(o) => !o && setPending(null)}
        title={t('backup.restoreConfirm', { name: pending?.name })}
        destructive
        onConfirm={() => {
          if (!pending) return
          restore.mutate(pending.payload, { onError: () => setError(t('backup.invalid')) })
        }}
      />
      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title={t('backup.resetDemoConfirm')}
        destructive
        onConfirm={() => {
          resetDb()
          window.location.reload()
        }}
      />
    </>
  )
}
