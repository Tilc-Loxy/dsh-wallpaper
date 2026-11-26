/**
 * Host half of the wallpaper bundle.
 *
 * It reads the local Wallpaper Engine library (read-only: Steam library folders,
 * `workshop/content/431960` video projects, `projects/myprojects` and
 * `projects/defaultprojects`) and serves it to the browser half over a loopback
 * route. Nothing is copied, uploaded, or fetched from the network.
 */
import { createReadStream, readFileSync, readdirSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'

/** The host route prefix only exists when the Web carrier is mounted. */
export const inject = ['webServer']

const ROUTE = '/dsh-wallpaper'
const WORKSHOP_APP_ID = '431960'
const CACHE_TTL_MS = 30_000
const VIDEO_EXTENSIONS = new Set(['.mp4', '.webm'])
const COVER_NAMES = ['preview.jpg', 'preview.jpeg', 'preview.png', 'preview.gif', 'preview.webp']
const MIME = new Map([
  ['.mp4', 'video/mp4'],
  ['.webm', 'video/webm'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.png', 'image/png'],
  ['.gif', 'image/gif'],
  ['.webp', 'image/webp'],
])

/** @type {{ at: number, value: { items: unknown[], roots: string[], workshop: number, skipped: number } } | undefined} */
let cache

/** Diagnostics posted by the browser half, newest last, bounded in count and size. */
const reports = []
const REPORT_LIMIT = 12
const REPORT_BYTES = 64 * 1024

function readText(file) {
  try {
    return readFileSync(file, 'utf8').replace(/^\uFEFF/u, '')
  } catch {
    return undefined
  }
}

function readJson(file) {
  const text = readText(file)
  if (text === undefined) return undefined
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

function statOf(path) {
  try {
    return statSync(path)
  } catch {
    return undefined
  }
}

function isDirectory(path) {
  return statOf(path)?.isDirectory() === true
}

function isFile(path) {
  return statOf(path)?.isFile() === true
}

function listDirectories(path) {
  try {
    return readdirSync(path, { withFileTypes: true })
      .filter(entry => entry.isDirectory())
      .map(entry => entry.name)
  } catch {
    return []
  }
}

function listFiles(path) {
  try {
    return readdirSync(path, { withFileTypes: true })
      .filter(entry => entry.isFile())
      .map(entry => entry.name)
  } catch {
    return []
  }
}

/** Steam install roots, including libraries listed in `libraryfolders.vdf`. */
function steamRoots() {
  const roots = new Set()
  const candidates = []
  for (const base of [process.env['ProgramFiles(x86)'], process.env.ProgramFiles]) {
    if (base !== undefined && base !== '') candidates.push(join(base, 'Steam'))
  }
  candidates.push('C:\\Program Files (x86)\\Steam', 'C:\\Program Files\\Steam')
  for (const candidate of candidates) {
    if (roots.has(candidate) || !isDirectory(candidate)) continue
    roots.add(candidate)
    const vdf = readText(join(candidate, 'steamapps', 'libraryfolders.vdf'))
    if (vdf === undefined) continue
    for (const match of vdf.matchAll(/"path"\s+"((?:[^"\\]|\\.)*)"/gu)) {
      const path = match[1].replace(/\\\\/gu, '\\')
      if (isDirectory(path)) roots.add(path)
    }
  }
  return [...roots]
}

/** The playable file of one project directory, or `undefined` when it has none. */
function mediaFile(directory, project, files) {
  const declared = project !== undefined && typeof project.file === 'string' ? project.file : undefined
  if (declared !== undefined && declared !== '') {
    const candidate = join(directory, declared)
    if (isFile(candidate) && VIDEO_EXTENSIONS.has(extname(candidate).toLowerCase())) return candidate
    return undefined
  }
  const local = files.find(name => VIDEO_EXTENSIONS.has(extname(name).toLowerCase()))
  return local === undefined ? undefined : join(directory, local)
}

/** Cover image of one project directory, if it ships one. */
function coverFile(directory, project, files) {
  const declared = project !== undefined && typeof project.preview === 'string' ? project.preview : undefined
  if (declared !== undefined && declared !== '') {
    const candidate = join(directory, declared)
    if (isFile(candidate)) return candidate
  }
  for (const name of COVER_NAMES) {
    const candidate = join(directory, name)
    if (isFile(candidate)) return candidate
  }
  return undefined
}

/** One catalog entry, or `undefined` when the directory holds no playable video. */
function describe(prefix, directory, name) {
  const files = listFiles(directory)
  if (files.length === 0) return undefined
  const project = readJson(join(directory, 'project.json'))
  const type = project !== undefined && typeof project.type === 'string' ? project.type : 'video'
  if (type.toLowerCase() !== 'video') return undefined
  const media = mediaFile(directory, project, files)
  if (media === undefined) return undefined
  const cover = coverFile(directory, project, files)
  const declaredTitle = project !== undefined && typeof project.title === 'string' ? project.title.trim() : ''
  const size = statOf(media)?.size
  return {
    id: `${prefix}${name}`,
    title: declaredTitle === '' ? name : declaredTitle,
    source: prefix === 'w' ? 'workshop' : 'project',
    type,
    size,
    cover: cover !== undefined,
    media,
    coverPath: cover,
  }
}

/** Full scan of every known library root, cached briefly. */
function scan() {
  const now = Date.now()
  if (cache !== undefined && now - cache.at < CACHE_TTL_MS) return cache.value
  const roots = steamRoots()
  const items = []
  const ids = new Set()
  let workshop = 0
  let skipped = 0
  const push = (prefix, directory, name) => {
    const item = describe(prefix, directory, name)
    if (item === undefined) {
      skipped += 1
      return
    }
    let id = item.id
    let suffix = 2
    while (ids.has(id)) {
      id = `${item.id}-${suffix}`
      suffix += 1
    }
    ids.add(id)
    items.push({ ...item, id })
  }
  for (const root of roots) {
    const workshopRoot = join(root, 'steamapps', 'workshop', 'content', WORKSHOP_APP_ID)
    if (isDirectory(workshopRoot)) {
      for (const name of listDirectories(workshopRoot)) {
        workshop += 1
        push('w', join(workshopRoot, name), name)
      }
    }
    const projectsRoot = join(root, 'steamapps', 'common', 'wallpaper_engine', 'projects')
    for (const folder of ['myprojects', 'defaultprojects']) {
      const directory = join(projectsRoot, folder)
      if (!isDirectory(directory)) continue
      for (const name of listDirectories(directory)) push('p', join(directory, name), name)
    }
  }
  items.sort((left, right) => (right.size ?? 0) - (left.size ?? 0))
  const value = { items, roots, workshop, skipped }
  cache = { at: now, value }
  return value
}

/** Find one scanned item by id; the client never supplies a path. */
function findItem(id) {
  return scan().items.find(item => item.id === id)
}

function sendJson(response, status, value) {
  const body = JSON.stringify(value)
  response.statusCode = status
  response.setHeader('content-type', 'application/json; charset=utf-8')
  response.setHeader('cache-control', 'no-store')
  response.setHeader('content-length', Buffer.byteLength(body))
  response.end(body)
}

/** Keep one diagnostic report the browser half posted. */
function collectReport(request, response) {
  const chunks = []
  let size = 0
  request.on('data', chunk => {
    size += chunk.length
    if (size > REPORT_BYTES) {
      request.destroy()
      return
    }
    chunks.push(chunk)
  })
  request.on('end', () => {
    let payload
    try {
      payload = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    } catch {
      payload = { stage: 'unparsable' }
    }
    reports.push({ receivedAt: Date.now(), ...payload })
    while (reports.length > REPORT_LIMIT) reports.shift()
    sendJson(response, 200, { ok: true, count: reports.length })
  })
  request.on('error', () => {
    try {
      response.destroy()
    } catch {
      // The socket is already gone.
    }
  })
}

/** Stream one file with byte-range support, which `<video>` needs for seeking. */
function sendFile(request, response, path, notFoundMessage) {
  const stat = statOf(path)
  if (stat === undefined || !stat.isFile()) {
    sendJson(response, 404, { error: notFoundMessage })
    return
  }
  const total = stat.size
  const type = MIME.get(extname(path).toLowerCase()) ?? 'application/octet-stream'
  response.setHeader('content-type', type)
  response.setHeader('accept-ranges', 'bytes')
  response.setHeader('cache-control', 'no-store')
  const range = request.headers.range
  let start = 0
  let end = total - 1
  let status = 200
  if (typeof range === 'string') {
    const match = /^bytes=(\d*)-(\d*)$/u.exec(range.trim())
    if (match !== null && (match[1] !== '' || match[2] !== '')) {
      if (match[1] !== '') {
        start = Number(match[1])
        end = match[2] === '' ? total - 1 : Number(match[2])
      } else {
        const suffix = Number(match[2])
        start = Math.max(0, total - suffix)
      }
      if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= total) {
        response.statusCode = 416
        response.setHeader('content-range', `bytes */${total}`)
        response.end()
        return
      }
      end = Math.min(end, total - 1)
      status = 206
      response.setHeader('content-range', `bytes ${start}-${end}/${total}`)
    }
  }
  response.statusCode = status
  response.setHeader('content-length', String(end - start + 1))
  if (request.method === 'HEAD') {
    response.end()
    return
  }
  const stream = createReadStream(path, { start, end })
  stream.on('error', () => response.destroy())
  response.on('close', () => stream.destroy())
  stream.pipe(response)
}

/** Decode the single path segment after `prefix`, without trusting it as a filesystem path. */
function segment(pathname, prefix) {
  if (!pathname.startsWith(prefix)) return undefined
  const raw = pathname.slice(prefix.length)
  if (raw === '' || raw.includes('/')) return undefined
  try {
    return decodeURIComponent(raw)
  } catch {
    return undefined
  }
}

function handle(request, response) {
  const url = new URL(request.url ?? '/', 'http://localhost')
  const pathname = url.pathname
  if (pathname === `${ROUTE}/report`) {
    if (request.method !== 'POST') {
      response.setHeader('allow', 'POST')
      sendJson(response, 405, { error: 'method-not-allowed' })
      return
    }
    collectReport(request, response)
    return
  }
  if (pathname === `${ROUTE}/status`) {
    sendJson(response, 200, { reports })
    return
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.setHeader('allow', 'GET, HEAD')
    sendJson(response, 405, { error: 'method-not-allowed' })
    return
  }
  if (pathname === `${ROUTE}/ping`) {
    sendJson(response, 200, { ok: true, version: '0.1.0' })
    return
  }
  if (pathname === `${ROUTE}/library`) {
    const result = scan()
    sendJson(response, 200, {
      items: result.items.map(item => ({
        id: item.id,
        title: item.title,
        source: item.source,
        size: item.size,
        cover: item.cover,
      })),
      roots: result.roots,
      workshop: result.workshop,
      skipped: result.skipped,
      found: result.items.length,
    })
    return
  }
  const mediaId = segment(pathname, `${ROUTE}/media/`)
  if (mediaId !== undefined) {
    const item = findItem(mediaId)
    sendFile(request, response, item === undefined ? '' : item.media, 'unknown-item')
    return
  }
  const coverId = segment(pathname, `${ROUTE}/cover/`)
  if (coverId !== undefined) {
    const item = findItem(coverId)
    sendFile(request, response, item === undefined || item.coverPath === undefined ? '' : item.coverPath, 'no-cover')
    return
  }
  sendJson(response, 404, { error: 'not-found' })
}

/**
 * Register the loopback route that exposes the local library.
 * @param ctx - owning Host context providing `webServer`.
 */
export function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: ROUTE,
    handler: (request, response) => {
      try {
        handle(request, response)
      } catch (error) {
        if (!response.headersSent) sendJson(response, 500, { error: 'scan-failed', message: String(error && error.message) })
        else response.destroy()
      }
    },
  }), 'wallpaper: local library route')
}
