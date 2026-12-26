import { useEffect, useRef, useState, type ReactNode } from 'react'
import { recommendationReason } from '../recommendations.ts'
import type { CatalogSkin } from './types.ts'

const topics: Record<string, string> = {
  glass: '玻璃', wallpaper: '壁纸', particles: '粒子', retro: '复古', minimal: '极简', pixel: '像素',
  terminal: '终端', hud: 'HUD', cyberpunk: '赛博朋克', 'sci-fi': '科幻', paper: '纸张', ink: '水墨',
  ocean: '海洋', whale: '鲸鱼', cat: '猫', dog: '狗', voice: '语音', memory: '记忆', reminder: '提醒',
  cursor: '鼠标', 'eye-care': '护眼', font: '字体', icons: '图标', bubbles: '气泡', sidebar: '侧栏',
  composer: '输入框', effort: '推理强度', 'live-wallpaper': '动态壁纸', lyrics: '歌词', music: '音乐',
  video: '视频', radio: '电台', podcast: '播客', 'star-rail': '星穹铁道', genshin: '原神', arknights: '明日方舟',
  'zenless-zone-zero': '绝区零', motion: '动效', pastel: '柔和配色', animation: '动画', anime: '动漫',
  background: '背景', 'light-dark': '明暗双主题', wechat: '微信', netease: '网易云', balance: '余额',
  crt: 'CRT', bigfish: '大肥鱼', warm: '暖色', palette: '配色', industrial: '工业风', live2d: 'Live2D',
  bilibili: '哔哩哔哩', claude: 'Claude', chatgpt: 'ChatGPT', chat: '聊天', fish: '鱼', girl: '少女',
  starry: '星空', typewriter: '打字机', monospace: '等宽字体', code: '代码块', codex: 'Codex', eva: 'EVA',
  companion: '陪伴', presets: '预设', palettes: '调色板', 'windows-theme': 'Windows 风格', blue: '蓝色', liquid: '液态',
  frosted: '磨砂', night: '夜色', status: '状态', sakura: '樱花', animated: '动画', dynamic: '动态',
  ascii: 'ASCII', macos: 'macOS', intro: '开场', character: '角色', webgpu: 'WebGPU', serif: '衬线字体',
}

function reasonLabel(current: CatalogSkin, item: CatalogSkin, en: boolean) {
  const reason = recommendationReason(current, item)
  if (reason.kind === 'tag') {
    const label = !en && Object.hasOwn(topics, reason.value) ? topics[reason.value] : reason.value
    return en ? `Shared theme · ${label}` : `共同关键词 · ${label}`
  }
  if (reason.kind === 'author') return en ? 'From the same creator' : '同一作者'
  if (reason.kind === 'mode') return en ? `Also supports ${reason.value} mode` : reason.value === 'dark' ? '同样支持深色' : '同样支持浅色'
  return en ? 'More in this category' : '同类作品'
}

const step = 6

export function RelatedSkins<T extends CatalogSkin>({ title, current, items, className, en, children }: {
  title: string
  current: T
  items: readonly T[]
  className: string
  en: boolean
  children: (item: T, reason: string) => ReactNode
}) {
  const [limit, setLimit] = useState(step)
  const grid = useRef<HTMLDivElement>(null)
  const visible = typeof IntersectionObserver === 'undefined' ? items : items.slice(0, limit)
  const more = visible.length < items.length
  const lastId = visible.at(-1)?.id

  useEffect(() => {
    const last = grid.current?.lastElementChild
    if (!more || !last) return
    // Observing the last card respects both the panel and any outer host
    // scrollport. Re-arm only after the next batch has actually rendered.
    let active = true
    const observer = new IntersectionObserver(entries => {
      if (!active || !entries.some(entry => entry.isIntersecting)) return
      active = false
      observer.disconnect()
      setLimit(limit + step)
    })
    observer.observe(last)
    return () => { active = false; observer.disconnect() }
  }, [limit, lastId, more])

  if (!items.length) return null
  return <section className={className} aria-label={title}>
    <header><h3>{title}</h3><span aria-live="polite">{visible.length} / {items.length}</span></header>
    <div ref={grid}>{visible.map(item => children(item, reasonLabel(current, item, en)))}</div>
  </section>
}
