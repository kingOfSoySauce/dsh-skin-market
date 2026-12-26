import { describe, expect, it } from 'vitest'
import { matchesCatalogSearch, searchDiscovery } from '../src/catalog-search.ts'

const skin = {
  name: { zh: '测试皮肤', en: 'Test Skin' },
  author: 'author',
  description: '终末地风格的深色主题',
  tags: ['dark'],
}

describe('catalog search', () => {
  it('matches title, description, author, and tags', () => {
    expect(matchesCatalogSearch(skin, '测试皮肤')).toBe(true)
    expect(matchesCatalogSearch(skin, 'test skin')).toBe(true)
    expect(matchesCatalogSearch(skin, '终末地')).toBe(true)
    expect(matchesCatalogSearch(skin, 'author')).toBe(true)
    expect(matchesCatalogSearch(skin, 'dark')).toBe(true)
  })

  it('finds a skin by its repository, scoped package, or loader row', () => {
    const named = {
      ...skin,
      repo: 'https://github.com/rinDBeans/codex-ui',
      package: '@skin-author/codex-appearance',
      rowId: 'codex-skin-loader',
    }
    expect(matchesCatalogSearch(named, '  RINDBEANS/CODEX-UI  ')).toBe(true)
    expect(matchesCatalogSearch(named, '@skin-author/codex-appearance')).toBe(true)
    expect(matchesCatalogSearch(named, 'codex-skin-loader')).toBe(true)
    expect(matchesCatalogSearch(named, 'another-repository')).toBe(false)
  })

  it('supports entries without optional installation identity', () => {
    expect(matchesCatalogSearch(skin, 'undefined')).toBe(false)
    expect(matchesCatalogSearch(skin, 'another-repository')).toBe(false)
  })

  it('treats a blank query as an unfiltered catalog', () => {
    expect(matchesCatalogSearch(skin, '  ')).toBe(true)
  })

  it('matches both visible descriptions without indexing a deliberately omitted description', () => {
    const theme = {
      ...skin,
      description: 'Original',
      localizedCopy: { description: { zh: '浅色/深色玻璃卡片', en: 'Dark glass panels' } },
    }
    for (const term of ['深色', '玻璃', ' GLASS ', 'dark glass', 'original']) {
      expect(matchesCatalogSearch(theme, term)).toBe(true)
    }
    expect(matchesCatalogSearch({ ...theme, localizedCopy: { descriptionPolicy: 'omit' } }, 'original')).toBe(false)
  })

  it('uses the actual category for whole category labels, including old skin classifications', () => {
    const splash = { ...skin, category: 'splash', description: '配合桌宠使用' }
    expect(matchesCatalogSearch(splash, '桌宠')).toBe(false)
    for (const [category, terms] of [
      ['pet', ['桌宠', 'pet', ' Desk Pets ']],
      ['player', ['播放器', 'Player', 'players']],
      ['splash', ['启动动画', 'Startup animations']],
      ['theme', ['皮肤', 'Skins']],
    ] as const) {
      for (const term of terms) expect(matchesCatalogSearch({ ...skin, category }, term)).toBe(true)
    }
    expect(matchesCatalogSearch({ ...skin, category: 'pet' }, '鲸鱼女仆桌宠')).toBe(false)
  })

  it('keeps category choices intact when a search reveals or hides other matches', () => {
    const pet = { ...skin, category: 'pet', name: { zh: '鲸鱼女仆桌宠', en: 'Whale maid' } }
    const entries = [skin, pet]
    const enabled = new Set(['skin', 'splash'] as const)
    expect(searchDiscovery(entries, '', enabled, 'all').results).toEqual([skin])
    expect(searchDiscovery(entries, '深色', enabled, 'auto')).toMatchObject({ results: [skin], otherCount: 1, expanded: false })
    expect(searchDiscovery(entries, '深色', enabled, 'all').results).toEqual(entries)
    expect(searchDiscovery(entries, '鲸鱼女仆桌宠', enabled, 'auto')).toMatchObject({ results: [pet], expanded: true })
    expect(searchDiscovery(entries, '鲸鱼女仆桌宠', enabled, 'selected').results).toEqual([])
    expect(searchDiscovery(entries, '桌宠', new Set(), 'auto').results).toEqual([])
    expect([...enabled]).toEqual(['skin', 'splash'])
  })
})
