import dayjs from 'dayjs'
import 'dayjs/locale/lo'
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { useUi, type Lang } from '@/stores/ui'
import en from './en'
import lo from './lo'

export function applyLang(lang: Lang) {
  dayjs.locale(lang)
  if (typeof document !== 'undefined') document.documentElement.lang = lang
}

const initial = useUi.getState().lang

i18n.use(initReactI18next).init({
  resources: { lo: { translation: lo }, en: { translation: en } },
  lng: initial,
  fallbackLng: 'lo',
  interpolation: { escapeValue: false },
  returnNull: false,
})
applyLang(initial)

useUi.subscribe((s, prev) => {
  if (s.lang !== prev.lang) {
    i18n.changeLanguage(s.lang)
    applyLang(s.lang)
  }
})

export default i18n
