import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { isNpmDependencySpec, repositoryIdentity, reviewedNpmSourceError, runtimeNpmSources } from './install-resolution.ts'
import { atomicWriteJson } from './profile.ts'
import { compareVersions, parseVersion } from './semver.ts'
import type { SkinEntry } from './types.ts'

// Exceptions are exact package versions, never package-wide holds.
const blocked = new Set<string>()

export function followsNpm(skin: SkinEntry, spec: string | undefined, desktop: boolean): boolean {
  if (spec !== undefined && !isNpmDependencySpec(spec, skin.package)) return false
  if (skin.install.companions?.length) return false
  const capability = skin.install.desktop
  if (desktop && (capability?.mode !== 'managed' || capability.packageName !== skin.package)) return false
  return skin.install.npm ? reviewedNpmSourceError(skin) === null : desktop
}

interface Release {
  name: string
  version: string
  repository: unknown
  dist: { integrity: string }
  gitHead?: string
  deprecated?: string
  engines?: { dsh?: string }
}

export function resolveRelease(skin: SkinEntry, data: unknown, exceptions = blocked): SkinEntry {
  const r = data as Release
  if (r?.name !== skin.package || typeof r.version !== 'string' || !parseVersion(r.version)
    || r.version !== r.version.trim() || !repositoryIdentity(skin.repo)
    || repositoryIdentity(r.repository) !== repositoryIdentity(skin.repo)
    || typeof r.dist?.integrity !== 'string' || !/^sha512-[A-Za-z0-9+/]{86}==$/.test(r.dist.integrity)
    || (r.gitHead !== undefined && (typeof r.gitHead !== 'string' || !/^[a-f0-9]{40}$/i.test(r.gitHead)))) {
    throw new Error('npm 最新版的包名、仓库或完整性信息不匹配，已停止安装')
  }
  if (r.deprecated || exceptions.has(r.name + '@' + r.version)) throw new Error('此 npm 版本已停用，请等待作者发布修复版本')
  const desktop = skin.install.desktop
  const integrity = r.dist.integrity
  if (r.version === skin.install.version) {
    const expected = skin.install.npm?.integrity ?? (desktop?.mode === 'managed' ? desktop.integrity : undefined)
    if (expected && expected !== integrity) throw new Error('npm 同版本安装包摘要发生变化')
    return skin
  }
  // Keep the GitHub fallback untouched. npm publications need not include a Git SHA.
  const npm = { name: r.name, version: r.version, repository: skin.repo, integrity, gitHead: r.gitHead ?? '' }
  runtimeNpmSources.add(npm)
  const compatibility = typeof r.engines?.dsh === 'string' && r.engines.dsh.length < 256
    ? { ...skin.compatibility, dsh: r.engines.dsh } : skin.compatibility
  return { ...skin, compatibility, install: {
    ...skin.install, version: r.version, npm, allowBuild: undefined,
    desktop: desktop?.mode === 'managed' ? { ...desktop, packageVersion: r.version, integrity } : desktop,
  } }
}

export class NpmLatest {
  private readonly file: string
  private readonly cache = new Map<string, Release>()

  constructor(profileDir: string, private readonly request: typeof fetch) {
    this.file = join(profileDir, '.dsh-skin-market', 'npm-releases.json')
    try {
      const rows = JSON.parse(readFileSync(this.file, 'utf8'))
      if (Array.isArray(rows)) for (const r of rows) if (typeof r?.name === 'string') this.cache.set(r.name, r)
    } catch { /* Empty or unreadable cache must never prevent startup. */ }
  }

  restore(skin: SkinEntry): SkinEntry {
    const release = this.cache.get(skin.package)
    try {
      if (release && typeof release.version === 'string' && compareVersions(release.version, skin.install.version) > 0) {
        return resolveRelease(skin, release)
      }
    } catch { /* A changed source invalidates the observation. */ }
    return skin
  }

  async lookup(skin: SkinEntry, cancel?: AbortSignal): Promise<SkinEntry> {
    const timeout = AbortSignal.timeout(6000)
    const signal = cancel ? AbortSignal.any([timeout, cancel]) : timeout
    let data: Release
    try {
      const response = await this.request('https://registry.npmjs.org/' + encodeURIComponent(skin.package) + '/latest', { signal, redirect: 'error' })
      if (!response.ok) throw new Error()
      data = await response.json() as Release
    } catch {
      throw new Error('无法获取 npm 最新版本，请检查网络后重试')
    }
    return resolveRelease(skin, data)
  }

  remember(skin: SkinEntry): void {
    const npm = skin.install.npm
    if (!npm || !runtimeNpmSources.has(npm)) return
    this.cache.set(npm.name, { name: npm.name, version: npm.version, repository: skin.repo,
      dist: { integrity: npm.integrity }, gitHead: npm.gitHead || undefined, engines: { dsh: skin.compatibility.dsh } })
    try { atomicWriteJson(this.file, [...this.cache.values()]) } catch { /* Best effort only. */ }
  }
}
