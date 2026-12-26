// Run from a checkout. Access is granted by Wrangler, never by the public site.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8')
const sql = [read('./report.sql'), read('./heat.sql')].join('\n').replace(/^--.*$/gm, '').trim()
const wrangler = 'wrangler@4.177.0'
const result = spawnSync('npx', [
  '--yes', wrangler, 'd1', 'execute', 'dsh-skin-market-guides', '--remote', '--json', '--command=' + sql,
], {
  cwd: fileURLToPath(new URL('.', import.meta.url)),
  env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true' },
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'pipe'],
})
if (result.status !== 0) {
  console.error('未能读取 Cloudflare D1。请确认网络连接及 Wrangler 的账号权限。')
  console.error('检查登录状态可运行 npx ' + wrangler + ' whoami')
  process.exit(1)
}
const [report, heat] = JSON.parse(result.stdout)
if (![report, heat].every(item => item?.success && Array.isArray(item.results))) throw new Error('Cloudflare 未返回有效报表')
if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ guides: report.results, skins: heat.results }))
} else {
  const names = { stars: '星空', ink: '东方留白', comic: '漫画贴纸', bubble: '聊天气泡',
    glass: '玻璃与壁纸', code: '读代码', retro: '千禧桌面', industrial: '工业风' }
  console.log('在线选款指南 · 最近 7 天（含今天，上海时间）')
  console.table(Object.fromEntries(report.results.map(row => [names[row.guide] ?? row.guide, {
    曝光: row.views, 主动打开: row.opens, 打开率: row.open_rate_pct == null ? '—' : row.open_rate_pct + '%',
  }])))
  console.log('近 7 天皮肤详情点击前十')
  if (!heat.results.length) console.log('暂无点击数据。')
  else {
    const catalog = JSON.parse(read('../data/catalog.json'))
    const titles = new Map(catalog.skins.map(skin => [skin.id,
      catalog.displayCopy?.skins?.[skin.id]?.name?.zh ?? skin.name.zh]))
    console.table(heat.results.map(({ skin, clicks }, i) => ({
      排名: i + 1, 皮肤: titles.get(skin) ?? skin, 公开编号: skin, 点击: clicks,
    })))
  }
  console.log('仅含统计开启期间的访问。同一页面对同款皮肤只计一次。点击不代表喜欢或安装。')
}
