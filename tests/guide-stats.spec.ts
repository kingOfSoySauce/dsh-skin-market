import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { runStats } from '../analytics/stats.mjs'

const schema = readFileSync(new URL('../analytics/schema.sql', import.meta.url), 'utf8')
const sources = ['home', 'search', 'related', 'stars', 'ink', 'comic', 'bubble', 'glass', 'code', 'retro', 'industrial', 'direct']
const id = 'Ink.Theme_v2-1'
let db: DatabaseSync

beforeEach(() => {
  db = new DatabaseSync(':memory:')
  db.exec(schema)
})
afterEach(() => db.close())

// Execute the exact multi-statement command locally, including the original
// guide and ranking queries. No Wrangler login or network access is needed.
function report(...args: string[]) {
  const output = { ...console, log: vi.fn(), table: vi.fn() }
  const execute = (sql: string) => sql.split(';').filter(statement => statement.trim())
    .map(statement => ({ success: true, results: db.prepare(statement).all() }))
  runStats(args, execute, output)
  return output
}

function seed(day: string, skin: string, source: string, impressions: number, details: number, installs: number) {
  db.prepare("INSERT INTO skin_source_daily VALUES (date('now', '+8 hours', ?), ?, ?, ?, ?, ?)")
    .run(day, skin, source, impressions, details, installs)
}

describe('seven-day analytics CLI', () => {
  it('preserves guides and the top ten, and counts source details once without assigning legacy traffic', () => {
    db.exec(`
      INSERT INTO guide_daily VALUES (date('now', '+8 hours'), 'ink', 8, 2);
      INSERT INTO skin_daily VALUES (date('now', '+8 hours'), 'Ink.Theme_v2-1', 40);
    `)
    seed('-7 days', id, 'home', 10, 10, 10)
    seed('-6 days', id, 'home', 5, 2, 1)
    seed('0 days', id, 'home', 2, 1, 1)
    seed('0 days', 'another', 'home', 5, 1, 0)
    seed('0 days', 'another', 'stars', 5, 2, 0)
    seed('0 days', id, 'direct', 0, 0, 2)
    seed('+1 day', id, 'search', 100, 90, 60)

    const output = report('--json')
    expect(output.log).toHaveBeenCalledTimes(1)
    expect(output.table).not.toHaveBeenCalled()
    const result = JSON.parse(output.log.mock.calls[0]![0])
    expect(result.guides[0]).toEqual({ guide: 'ink', views: 8, opens: 2, open_rate_pct: 25 })
    expect(result.skins).toEqual([{ skin: id, clicks: 43 }, { skin: 'another', clicks: 3 }])
    expect(result.sources.map((row: { source: string }) => row.source)).toEqual(sources)
    expect(result.sources[0]).toEqual({
      source: 'home', impressions: 12, details: 4, click_rate_pct: 33.33, installs: 2, detail_share_pct: 66.67,
    })
    expect(result.sources[1]).toEqual({
      source: 'search', impressions: 0, details: 0, click_rate_pct: null, installs: 0, detail_share_pct: 0,
    })
    expect(result.sources.at(-1)).toEqual({
      source: 'direct', impressions: null, details: null, click_rate_pct: null, installs: 2, detail_share_pct: null,
    })
    expect(report().table).toHaveBeenCalledTimes(3)
  })

  it('filters the numerator and denominator by the exact public id, including its case and underscore', () => {
    seed('0 days', id, 'search', 12, 3, 2)
    seed('-2 days', id, 'related', 0, 1, 0)
    seed('0 days', id, 'direct', 0, 0, 1)
    seed('0 days', id.toLowerCase(), 'search', 8, 8, 8)
    seed('0 days', id.replace('_', 'X'), 'related', 8, 7, 7)
    const result = JSON.parse(report('--skin', id, '--json').log.mock.calls[0]![0])
    expect(result.skin).toBe(id)
    expect(result.sources[1]).toEqual({
      source: 'search', impressions: 12, details: 3, click_rate_pct: 25, installs: 2, detail_share_pct: 75,
    })
    expect(result.sources[2]).toMatchObject({ details: 1, click_rate_pct: null, detail_share_pct: 25 })
    const output = report('--skin', id)
    expect(output.table).toHaveBeenCalledTimes(1)
    expect(output.table.mock.calls[0]![0]['搜索']).toMatchObject({ 点击率: '25%', 点安装按钮: 2, 详情占比: '75%' })
    expect(output.log.mock.calls.flat().join(' ')).toContain('点安装按钮不代表安装成功')
  })

  it('distinguishes a measured zero from missing denominators and accepts a full-length public id', () => {
    const longest = 's'.repeat(96)
    seed('0 days', longest, 'ink', 3, 0, 1)
    const result = JSON.parse(report('--json', '--skin', longest).log.mock.calls[0]![0])
    expect(result.sources.find((row: { source: string }) => row.source === 'ink'))
      .toMatchObject({ impressions: 3, details: 0, installs: 1, click_rate_pct: 0, detail_share_pct: null })
    expect(result.sources[0]).toMatchObject({ impressions: 0, click_rate_pct: null, detail_share_pct: null })
  })

  it('does not display a misleading rate if exposure requests were dropped', () => {
    seed('0 days', id, 'home', 2, 3, 0)
    const result = JSON.parse(report('--skin', id, '--json').log.mock.calls[0]![0])
    expect(result.sources[0]).toMatchObject({ impressions: 2, details: 3, click_rate_pct: null })
  })

  it.each([
    ['--skin'], ['--skin', '--json'], ['--skin', ''], ['--skin', 'a'.repeat(97)],
    ['--skin', "abc' OR 1=1 --"], ['--skin', 'abc; DROP TABLE skin_daily'], ['--skin', 'abc\n'],
    ['--skin', 'a/b'], ['--skin', '主题'], ['--skin', id, '--skin', id], ['--json', '--json'], ['--unknown'],
  ])('rejects malformed arguments before executing a query (%j)', (...args: string[]) => {
    const execute = vi.fn()
    expect(() => runStats(args, execute)).toThrow(/用法/)
    expect(execute).not.toHaveBeenCalled()
  })

  it('rejects an incomplete D1 response rather than printing an empty report', () => {
    const execute = () => [{ success: true, results: [] }, { success: true, results: [] }]
    expect(() => runStats(['--json'], execute)).toThrow(/有效报表/)
  })
})

it('reports only recorded days in the seven-day PV window', () => {
  expect(JSON.parse(report('--json').log.mock.calls[0]![0]).pageViews).toEqual([])
  for (const offset of [-7, -6, 0]) {
    db.prepare("INSERT INTO page_daily VALUES (date('now', '+8 hours', ?), ?)").run(offset + ' days', offset + 10)
  }
  expect(JSON.parse(report('--json').log.mock.calls[0]![0]).pageViews)
    .toEqual([{ day: expect.any(String), views: 10 }, { day: expect.any(String), views: 4 }])
  expect(report().log).toHaveBeenCalledWith('累计 14 次')
})
