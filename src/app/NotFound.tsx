import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'

export default function NotFound() {
  const { t } = useTranslation()
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-center">
      <p className="font-mono text-sm text-muted-foreground">404</p>
      <h1 className="text-lg font-medium">{t('common.notFound')}</h1>
      <Button asChild variant="outline" size="sm">
        <Link to="/">{t('common.goHome')}</Link>
      </Button>
    </div>
  )
}
