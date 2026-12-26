import { useEffect, useState } from 'react'
import { Check, LinkSimple } from '@phosphor-icons/react'
import { useSitePreferences } from './preferences.tsx'

export function CopyLink({ link }: { link: string }) {
  const { t } = useSitePreferences()
  const [feedback, setFeedback] = useState<'copied' | 'manual' | null>(null)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setFeedback('copied')
    } catch {
      setFeedback('manual')
    }
  }
  useEffect(() => {
    if (feedback !== 'copied') return
    const timer = window.setTimeout(() => setFeedback(null), 2000)
    return () => window.clearTimeout(timer)
  }, [feedback])

  return <>
    <button type="button" className="button outline skin-copy-link" onClick={() => void copy()}>
      {feedback === 'copied' ? <Check size={15} aria-hidden="true" /> : <LinkSimple size={15} aria-hidden="true" />}
      <span aria-live="polite">{t(feedback === 'copied' ? 'skin.linkCopied' : 'skin.copyLink')}</span>
    </button>
    {feedback === 'manual' && <div className="skin-link-fallback">
      <span role="status">{t('skin.copyManually')}</span>
      <input aria-label={t('skin.link')} value={link} readOnly onFocus={event => event.currentTarget.select()} />
    </div>}
  </>
}
