import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'

/** Camera scanning via html5-qrcode, loaded only when opened. */
export function CameraScanner({ open, onOpenChange, onScan }: { open: boolean; onOpenChange: (o: boolean) => void; onScan: (code: string) => void }) {
  const { t } = useTranslation()
  const [error, setError] = useState<string | null>(null)
  const cb = useRef(onScan)
  useEffect(() => {
    cb.current = onScan
  }, [onScan])

  useEffect(() => {
    if (!open) return
    let stopped = false
    let scanner: { stop: () => Promise<void>; clear: () => void } | null = null
    const id = 'camera-scanner-region'
    import('html5-qrcode').then(async ({ Html5Qrcode, Html5QrcodeSupportedFormats: F }) => {
      if (stopped) return
      const s = new Html5Qrcode(id, {
        formatsToSupport: [F.EAN_13, F.EAN_8, F.CODE_128, F.CODE_39, F.UPC_A, F.UPC_E, F.QR_CODE],
        verbose: false,
      })
      scanner = s
      try {
        await s.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 280, height: 140 } },
          (text) => {
            cb.current(text)
            onOpenChange(false)
          },
          () => {},
        )
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e))
      }
    })
    return () => {
      stopped = true
      scanner?.stop().then(() => scanner?.clear()).catch(() => {})
    }
  }, [open, onOpenChange])

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setError(null)
        onOpenChange(o)
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('dispense.cameraTitle')}</DialogTitle>
        </DialogHeader>
        <div id="camera-scanner-region" className="aspect-[4/3] w-full overflow-hidden rounded-lg bg-black" />
        {error && (
          <p className="text-sm text-negative" role="alert">
            {t('dispense.cameraError')}: {error}
          </p>
        )}
      </DialogContent>
    </Dialog>
  )
}
