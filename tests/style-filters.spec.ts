import { describe, expect, it } from 'vitest'
import type { CatalogSearchEntry } from '../src/catalog-search.ts'
import { matchesGuide, matchesStyle, styleFilters, type StyleFilterId } from '../src/style-filters.ts'

const base: CatalogSearchEntry = {
  name: { zh: '主题', en: 'Theme' }, category: 'skin', author: 'retro', repo: 'https://github.com/retro/glass',
  description: '', tags: [],
}

describe('market style filters', () => {
  it('matches localized names, descriptions and concrete tags without indexing the author or repo', () => {
    expect(matchesStyle(base, 'glass')).toBe(false)
    expect(matchesStyle(base, 'retro')).toBe(false)
    expect(matchesStyle(base, 'constructor')).toBe(false)
    const entry = { ...base, category: 'pet', tags: ['pixel-art', 'anime'], localizedCopy: {
      name: { zh: '鲸鱼桌宠' }, description: { en: 'A pet with a music widget and frosted glass panels.' },
    } }
    for (const id of ['pixel', 'anime', 'music', 'whale', 'glass']) expect(matchesStyle(entry, id)).toBe(true)
    expect(matchesGuide(entry, 'glass')).toBe(false)
  })

  it('has a distinct bilingual choice for every supported style', () => {
    const examples: Record<StyleFilterId, string> = {
      minimal: 'Minimalist', glass: '磨砂', dark: '深色主题', light: 'Light theme',
      anime: '二次元', pixel: '像素小猫', retro: 'Windows 95', 'live-wallpaper': 'Video background',
      industrial: '工业风', 'eye-care': 'Eye comfort', cyberpunk: '赛博朋克', terminal: '黑客终端',
      whale: 'Whale', music: '歌词',
    }
    expect(new Set(styleFilters.map(f => f.id)).size).toBe(styleFilters.length)
    for (const { id, zh, en } of styleFilters) {
      expect(zh && en).toBeTruthy()
      expect(matchesStyle({ ...base, description: examples[id] }, id), id).toBe(true)
    }
  })

  it('avoids technical mentions, legacy tag bundles and explicit omissions', () => {
    expect(matchesStyle({ ...base, description: 'Run this command in a terminal.' }, 'terminal')).toBe(false)
    expect(matchesStyle({ ...base, description: 'Lightweight animation' }, 'light')).toBe(false)
    expect(matchesStyle({ ...base, description: '宽度 32 像素' }, 'pixel')).toBe(false)
    expect(matchesStyle({ ...base, description: 'Animated startup' }, 'anime')).toBe(false)
    const hidden = { ...base, description: '玻璃主题与视频壁纸', localizedCopy: { descriptionPolicy: 'omit' as const } }
    expect(matchesStyle(hidden, 'glass')).toBe(false)
    expect(matchesGuide(hidden, 'glass')).toBe(false)
    const palette = { ...base, tags: ['wallpaper', 'glass', 'retro', 'token-theme'], localizedCopy: { description: { zh: '为界面增加五套配色。' } } }
    expect(matchesStyle(palette, 'retro')).toBe(false)
    expect(matchesStyle(palette, 'glass')).toBe(false)
  })

  it('does not turn a generic dual-mode declaration into two visual styles', () => {
    expect(matchesStyle({ ...base, modes: ['dark', 'light'] }, 'light')).toBe(false)
    expect(matchesStyle({ ...base, modes: ['dark'] }, 'dark')).toBe(true)
    expect(matchesStyle({ ...base, tags: ['light-dark'] }, 'light')).toBe(true)
    expect(matchesStyle({ ...base, tags: ['light-dark'], description: '只提供浅色，没有深色模式。' }, 'dark')).toBe(false)
  })

  it('respects negative clauses without losing adjacent positive features', () => {
    const staticSkin = { ...base, tags: ['motion', 'wallpaper', 'live-wallpaper'], description: '不带动效，不改壁纸，只换字体。' }
    expect(matchesStyle(staticSkin, 'live-wallpaper')).toBe(false)
    expect(matchesGuide(staticSkin, 'glass')).toBe(false)
    const descriptions = ['不使用毛玻璃，支持无缝循环视频壁纸。', 'Live wallpaper without glass effects.']
    for (const description of descriptions) {
      const entry = { ...base, description, tags: ['glass'] }
      expect(matchesStyle(entry, 'glass')).toBe(false)
      expect(matchesStyle(entry, 'live-wallpaper')).toBe(true)
    }
    expect(matchesStyle({ ...base, description: '设置玻璃不透明度' }, 'glass')).toBe(true)
  })

  it.each([
    ['附带随任务状态变化的 Deepy 小鲸鱼，也可换成像素螃蟹或像素鲸娘。', 'Includes a task-reactive Deepy whale, with pixel crab and pixel whale-girl alternatives.'],
    ['含模型与思考强度选择器、像素鲸鱼互动、附件与输入框优化。', 'With model and effort pickers, an interactive pixel whale, and attachment controls.'],
    ['把侧栏的鲸鱼标记与字标换成放射星芒。', 'Replaces the sidebar whale mark with a starburst.'],
    ['支持鲸鱼主题插件。', 'Supports a whale theme.'],
    ['侧栏保留原有鲸鱼标识。', 'Keeps the original whale logo.'],
    ['可与 dafy-whale-theme 协同显示。', 'Works with dafy-whale-theme.'],
    ['双模式工业风界面，启动时粒子聚成白鲸。', 'Industrial theme, particles form a whale at startup.'],
    ['玻璃样式，另有鲸鱼桌宠。', 'Glass panels, and a Whale Girl pet.'],
    ['复古电报主题，底部挂一只鲸鱼。', 'Telegraph theme with a small logo.'],
  ])('does not assign a whale theme for an incidental mention: %s', (zh, en) => {
    const skin = { ...base, name: { zh: '桌面风格', en: 'Desktop style' }, localizedCopy: { description: { zh, en } } }
    expect(matchesStyle(skin, 'whale')).toBe(false)
    expect(matchesStyle(skin, 'pixel')).toBe(false)
  })

  it('retains whale designs, named characters, and explicitly described scenes', () => {
    for (const entry of [
      { name: { zh: '蓝鲸主题', en: 'Blue whale' } },
      { tags: ['whale-girl'] },
      { description: '为侧栏换上鲸鱼男仆主题皮肤。' },
      { description: '桌面宠物窗口，默认是鲸鱼。' },
      { description: '三头虎鲸巡游、翻滚、下潜。' },
      { category: 'splash', description: '打开界面时，粒子聚成一条鲸鱼。' },
      { description: 'A floating whale pet that follows the task state.' },
    ]) expect(matchesStyle({ ...base, ...entry }, 'whale')).toBe(true)
    expect(matchesStyle({ ...base, tags: ['whale'], description: '移除原有鲸鱼图标' }, 'whale')).toBe(false)
  })

  it.each([
    ['minimal', '精简约 31 秒，完整约 48 秒。'],
    ['music', '已移除背景音乐播放器。 Removed the background-music player.'],
    ['music', 'Playlists rotate wallpapers.'],
    ['music', 'A cat with music notes in the sidebar.'],
    ['live-wallpaper', '视频壁纸、粒子鲸鱼等功能明确不在范围内。'],
    ['live-wallpaper', 'Video wallpapers are explicitly out of scope.'],
    ['pixel', '专属像素图仍在路线图中。 Pixel art remains on the roadmap.'],
    ['pixel', '逐像素恢复原生外观。 Restores the previous appearance pixel-identically.'],
    ['light', '浅色主题保持原样。 The light theme stays untouched.'],
  ])('ignores descriptions that do not offer the %s style: %s', (id, description) => {
    expect(matchesStyle({ ...base, description }, id)).toBe(false)
  })
})

describe('more from a skin guide', () => {
  it.each([
    ['glass', '实时海洋背景，可调玻璃不透明度。', '给自己的壁纸加一层磨砂。', 'Custom wallpaper with adjustable blur.'],
    ['code', '标题、代码、链接和表格按配色重绘。', '38 款 OpenCode 配色主题，支持独立设置字体。', '可折叠的思考块与工具链胶囊。'],
    ['retro', 'Windows XP Luna', 'QQ2006 皮肤', '2005 年门户网站主题'],
    ['industrial', '暖白配色与切角边框。', 'Marathon industrial acid skin', '罗德岛设施终端'],
  ])('includes the specific features in the %s guide', (guide, ...descriptions) => {
    for (const description of descriptions) expect(matchesGuide({ ...base, description }, guide)).toBe(true)
  })

  it('keeps guide lists narrower than ordinary keyword matches', () => {
    expect(matchesGuide({ ...base, tags: ['retro'], description: '复古纸张质感' }, 'retro')).toBe(false)
    expect(matchesGuide({ ...base, description: 'DSH 壁纸，不影响代码高亮。' }, 'code')).toBe(false)
    expect(matchesGuide({ ...base, description: 'Without changing text, syntax highlighting, or dialogs.' }, 'code')).toBe(false)
    expect(matchesGuide({ ...base, description: 'Claude Code style' }, 'code')).toBe(false)
    expect(matchesGuide({ ...base, description: '工具输出语法高亮' }, 'code')).toBe(true)
    expect(matchesGuide({ ...base, description: '工业主题', health: { scan: { result: 'fail' } } }, 'industrial')).toBe(false)
    expect(matchesGuide({ ...base, description: '玻璃主题' }, 'unknown')).toBe(false)
  })
})
