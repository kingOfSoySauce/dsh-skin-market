import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import type { CatalogSearchEntry } from '../catalog-search.ts'
import { matchesStyle, styleFilters } from '../style-filters.ts'

export interface StyleOptionsProps {
  choices: readonly (typeof styleFilters)[number][]
  value: string
  onChange: (value: string) => void
}

// Derive the available keywords from the search/category results, before
// applying the current style. Switching directly between styles stays possible.
export function useStyleFilter<T extends CatalogSearchEntry>(entries: readonly T[], value: string, onChange: (id: string) => void) {
  const choices = useMemo(() => styleFilters.filter(choice => entries.some(entry => matchesStyle(entry, choice.id))), [entries])
  const active = choices.some(choice => choice.id === value) ? value : ''
  const results = useMemo(() => active ? entries.filter(entry => matchesStyle(entry, active)) : entries, [entries, active])
  useEffect(() => {
    if (value && !active && entries.length) onChange('')
  }, [active, value, entries.length, onChange])
  return { results, options: { choices, value: active, onChange } }
}

export function StyleOptions({ choices, value, onChange, className, buttonClassName, en }: StyleOptionsProps & {
  className: string
  buttonClassName?: string
  en: boolean
}) {
  const row = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = row.current
    const button = el?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!el || !button || el.scrollWidth <= el.clientWidth) return
    const box = el.getBoundingClientRect()
    const selected = button.getBoundingClientRect()
    if (selected.left < box.left) el.scrollLeft += selected.left - box.left
    if (selected.right > box.right) el.scrollLeft += selected.right - box.right
  }, [value, choices, en])

  if (!choices.length) return null
  return <div ref={row} className={className} role="group" aria-label={en ? 'Filter by style' : '风格筛选'}>
    <button type="button" className={buttonClassName} aria-pressed={value === ''} onClick={() => onChange('')}>
      {en ? 'All styles' : '全部风格'}
    </button>
    {choices.map(choice => <button type="button" className={buttonClassName} key={choice.id}
      aria-pressed={value === choice.id} onClick={() => onChange(value === choice.id ? '' : choice.id)}>
      {en ? choice.en : choice.zh}
    </button>)}
  </div>
}
