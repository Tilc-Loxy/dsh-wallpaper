#!/usr/bin/env node
/**
 * Bump the package version, commit it and tag the release.
 *
 *   node scripts/release.mjs minor "feat: cat dropdown and custom wallpapers"
 *
 * Commit your feature changes first: this script only commits `package.json`,
 * then creates the `v<version>` tag. Pushing, the market index refresh and npm
 * publishing stay explicit on purpose (see README → 发版 checklist).
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const [bump = 'patch', message] = process.argv.slice(2)

if (!['patch', 'minor', 'major'].includes(bump)) {
  console.error('usage: node scripts/release.mjs <patch|minor|major> ["commit message"]')
  process.exit(1)
}

const manifestPath = join(root, 'package.json')
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
const [major, minor, patch] = manifest.version.split('-')[0].split('.').map(Number)
const next = bump === 'major'
  ? `${major + 1}.0.0`
  : bump === 'minor'
    ? `${major}.${minor + 1}.0`
    : `${major}.${minor}.${patch + 1}`

manifest.version = next
writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)

const git = (...args) => execFileSync('git', args, { cwd: root, stdio: 'inherit' })
git('add', 'package.json')
git('commit', '-m', message ?? `chore: release v${next}`)
git('tag', `v${next}`)

console.log(`\nreleased ${manifest.name}@${next}`)
console.log('next steps:')
console.log('  git push')
console.log(`  git push origin v${next}`)
console.log('  node scripts/make-index.mjs')
console.log('  git add index.json && git commit -m "chore: refresh market index" && git push')
