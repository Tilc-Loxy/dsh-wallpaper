#!/usr/bin/env node
/**
 * Regenerate `index.json` — the DSH plugin market (format 1) index for this repo.
 *
 * Run after committing a release: `node scripts/make-index.mjs`.
 * The commit is read from `git rev-parse HEAD`, so the index always pins a real
 * 40-hex commit; the icon is inlined as a base64 data URL so the index needs no
 * extra file hosting.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const repo = process.env.DSH_MARKET_REPO ?? 'https://github.com/Tilc-Loxy/dsh-wallpaper'

/** Resolve HEAD without spawning git (piped stdio is unavailable in some sandboxes). */
function resolveCommit() {
  const override = process.env.DSH_MARKET_COMMIT
  if (override !== undefined && /^[0-9a-f]{40}$/u.test(override)) return override
  try {
    const head = readFileSync(join(root, '.git', 'HEAD'), 'utf8').trim()
    if (/^[0-9a-f]{40}$/u.test(head)) return head
    const ref = head.replace(/^ref:\s*/u, '')
    try {
      const sha = readFileSync(join(root, '.git', ref), 'utf8').trim()
      if (/^[0-9a-f]{40}$/u.test(sha)) return sha
    } catch (error) {
      const packed = readFileSync(join(root, '.git', 'packed-refs'), 'utf8')
      for (const line of packed.split('\n')) {
        const [sha, name] = line.trim().split(/\s+/u)
        if (name === ref && /^[0-9a-f]{40}$/u.test(sha)) return sha
      }
    }
  } catch (error) {
    // Fall through to the explicit message below.
  }
  throw new Error('cannot resolve HEAD; pass DSH_MARKET_COMMIT=<40-hex-commit>')
}

const commit = resolveCommit()
const icon = 'data:image/svg+xml;base64,' + readFileSync(join(root, 'icon.svg')).toString('base64')
const published = Math.floor(Date.now() / 1000)

const index = {
  format: 1,
  title: { en: 'Tilc-Loxy DSH plugins', zh: 'Tilc-Loxy 的 DSH 插件' },
  description: {
    en: 'Community bundles for DeepSeek Harness by Tilc-Loxy.',
    zh: 'Tilc-Loxy 维护的 DeepSeek Harness 社区插件。',
  },
  metadata: {
    categories: { appearance: { title: { en: 'Appearance', zh: '外观' } } },
    labels: {},
    sortKeys: {},
  },
  plugins: [
    {
      name: pkg.name,
      title: { en: 'Wallpaper', zh: '壁纸' },
      description: {
        en: 'Local Wallpaper Engine videos and a monochrome boot sequence for DeepSeek Harness.',
        zh: '用本机 Wallpaper Engine 视频做背景，并附黑白三段式启动动画。',
      },
      author: 'Tilc-Loxy',
      homepage: repo,
      repository: { url: repo },
      icon,
      metadata: {
        category: 'appearance',
        keywords: ['wallpaper', 'theme', 'boot', 'wallpaper-engine'],
        labels: [],
        sortKeys: {},
      },
      versions: [
        {
          version: pkg.version,
          publishTimestamp: published,
          source: { type: 'git', url: repo, commit },
          engines: {},
        },
      ],
    },
  ],
}

writeFileSync(join(root, 'index.json'), JSON.stringify(index, null, 2) + '\n')
console.log(`wrote index.json · ${pkg.name}@${pkg.version} · ${commit}`)
