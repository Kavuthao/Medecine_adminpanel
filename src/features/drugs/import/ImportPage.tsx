import { Download, FileSpreadsheet, Upload } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { read } from 'xlsx'
import { categories, suppliers, units, useDrugs, useImportDrugs } from '@/api/hooks'
import type { ImportResponse } from '@/api/types'
import { Field } from '@/components/Field'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { SelectField } from '@/components/SelectField'
import { Button } from '@/components/ui/button'
import { formatDate, formatKip } from '@/lib/format'
import { cn } from '@/lib/utils'
import { parseDrugSheet, sheetRows, type ParseResult } from './parseDrugSheet'
import { downloadTemplate } from './template'

export default function ImportPage() {
  const { t } = useTranslation()
  const { data: cats = [] } = categories.useList()
  const { data: us = [] } = units.useList()
  const { data: sups = [] } = suppliers.useList()
  const { data: drugs = [] } = useDrugs()
  const importDrugs = useImportDrugs()
  const inputRef = useRef<HTMLInputElement>(null)
  const [fileName, setFileName] = useState<string | null>(null)
  const [result, setResult] = useState<ParseResult | null>(null)
  const [supplierId, setSupplierId] = useState<number | null>(null)
  const [done, setDone] = useState<ImportResponse | null>(null)
  const [dragging, setDragging] = useState(false)

  const existing = useMemo(() => new Set(drugs.map((d) => d.barcode)), [drugs])
  const catName = (id: number) => cats.find((c) => c.id === id)?.name ?? ''
  const unitName = (id: number) => us.find((u) => u.id === id)?.name ?? ''
  const hasLots = !!result?.valid.some((r) => r.lot)

  async function onFile(file: File) {
    setDone(null)
    setFileName(file.name)
    const wb = read(await file.arrayBuffer())
    const sheet = wb.Sheets[wb.SheetNames[0]]
    const rows = sheetRows(sheet)
    setResult(parseDrugSheet(rows, { categories: cats, units: us, existingBarcodes: existing }))
  }

  async function commit() {
    if (!result) return
    const rows = result.valid.map(({ row: _r, isUpdate: _u, ...rest }) => rest)
    const res = await importDrugs.mutateAsync({ rows, supplier_id: hasLots ? supplierId : null })
    setDone(res)
    setResult(null)
    setFileName(null)
  }

  return (
    <>
      <PageHeader
        title={t('import.title')}
        description={t('import.hint')}
        actions={
          <Button variant="outline" onClick={() => downloadTemplate(cats.map((c) => c.name), us.map((u) => u.name))}>
            <Download strokeWidth={1.5} /> {t('import.template')}
          </Button>
        }
      />

      <div className="flex flex-col gap-6">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            const f = e.dataTransfer.files[0]
            if (f) onFile(f)
          }}
          className={cn(
            'flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-card px-6 py-10 text-center transition-colors hover:border-foreground/25',
            dragging && 'border-primary bg-primary/5',
          )}
        >
          <FileSpreadsheet className="size-6 text-muted-foreground" strokeWidth={1.5} aria-hidden />
          <span className="text-sm">{fileName ?? t('import.drop')}</span>
          <span className="font-mono text-xs text-muted-foreground">.xlsx · .xls · .csv</span>
        </button>
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          className="sr-only"
          aria-label={t('import.choose')}
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) onFile(f)
            e.target.value = ''
          }}
        />

        {done && (
          <div role="status" className="rounded-xl border bg-card px-5 py-4 text-sm">
            <span className="font-medium">{t('import.done')}</span>
            <span className="ml-2 text-text-secondary">{t('import.result', done)}</span>
          </div>
        )}

        {result?.missingColumns.length ? (
          <div role="alert" className="rounded-xl border border-negative/30 bg-negative/5 px-5 py-4 text-sm text-negative">
            {result.missingColumns.map((c) => t('import.errors.missingColumn', { col: c })).join(' · ')}
          </div>
        ) : null}

        {result && !result.missingColumns.length && (
          <>
            {result.errors.length > 0 && (
              <Panel title={t('import.invalid', { count: result.errors.length })} bodyClassName="px-0 pb-0">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-y text-xs text-muted-foreground">
                      <th className="h-9 w-20 px-5 text-left font-normal">{t('import.row')}</th>
                      <th className="px-5 text-left font-normal">{t('import.problem')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.errors.map((e) => (
                      <tr key={e.row} className="border-b last:border-0">
                        <td className="h-10 px-5 font-mono text-xs">{e.row}</td>
                        <td className="px-5 text-negative">
                          {e.messages.map((m) => t(m.key, m.params ?? {})).join(' · ')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Panel>
            )}

            <Panel
              title={t('import.valid', { count: result.valid.length })}
              description={t('import.preview')}
              bodyClassName="px-0 pb-0"
              actions={
                <Button
                  onClick={commit}
                  disabled={!result.valid.length || (hasLots && !supplierId) || importDrugs.isPending}
                >
                  <Upload strokeWidth={1.5} /> {t('import.commit', { count: result.valid.length })}
                </Button>
              }
            >
              {hasLots && (
                <div className="max-w-sm px-5 pb-4">
                  <Field label={t('import.supplierForStock')} htmlFor="imp-sup">
                    <SelectField
                      id="imp-sup"
                      value={supplierId}
                      onChange={(v) => setSupplierId(Number(v))}
                      options={sups.map((s) => ({ value: String(s.id), label: s.name }))}
                    />
                  </Field>
                </div>
              )}
              <div className="max-h-[480px] overflow-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-card">
                    <tr className="border-y text-xs text-muted-foreground">
                      {['import.row', 'drug.barcode', 'drug.name', 'drug.category', 'drug.unit', 'drug.sellPrice', 'stock.lotNo', 'stock.expiry', 'stock.qtyReceived'].map((k) => (
                        <th key={k} className="h-9 px-4 text-left font-normal whitespace-nowrap">{t(k)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {result.valid.map((r) => (
                      <tr key={r.row} className="border-b last:border-0">
                        <td className="h-10 px-4 font-mono text-xs text-muted-foreground">{r.row}</td>
                        <td className="px-4 font-mono text-xs">{r.barcode}</td>
                        <td className="px-4">
                          {r.name} <span className="text-text-secondary">{r.strength}</span>
                          {r.isUpdate && <span className="ml-2 text-xs text-muted-foreground">({t('common.edit')})</span>}
                        </td>
                        <td className="px-4 text-text-secondary">{catName(r.category_id)}</td>
                        <td className="px-4 text-text-secondary">{unitName(r.unit_id)}</td>
                        <td className="px-4 tabular">{formatKip(r.sell_price)}</td>
                        <td className="px-4 font-mono text-xs">{r.lot?.lot_no ?? '—'}</td>
                        <td className="px-4 font-mono text-xs">{r.lot ? formatDate(r.lot.expiry_date) : '—'}</td>
                        <td className="px-4 tabular">{r.lot?.qty ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          </>
        )}
      </div>
    </>
  )
}
