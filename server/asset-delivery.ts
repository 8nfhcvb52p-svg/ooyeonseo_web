import { createReadStream } from 'node:fs'
import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { brotliCompress, constants, gzip } from 'node:zlib'
import { promisify } from 'node:util'
import { extname, join, resolve, sep } from 'node:path'
import type { Connect, Plugin, ResolvedConfig } from 'vite'

const brotli = promisify(brotliCompress), zip = promisify(gzip)
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.wasm': 'application/wasm',
  '.task': 'application/octet-stream', '.tflite': 'application/octet-stream',
}
interface Asset { size: number; hash: string; br?: number; gzip?: number }
type Manifest = Record<string, Asset>

/** Lossless sidecars keep the original available to clients that cannot decode compression. */
export async function compressAssets(root: string) {
  const files: string[] = []
  async function visit(directory: string) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const file = join(directory, entry.name)
      if (entry.isDirectory()) await visit(file)
      else if (MIME[extname(file)] && entry.name !== 'compression-manifest.json') files.push(file)
    }
  }
  await visit(root)
  const manifest: Manifest = {}
  let index = 0
  // Bound build-time CPU and memory; compressing the WASM binary is the largest job.
  async function work() {
    while (index < files.length) {
      const file = files[index++], bytes = await readFile(file)
      const key = file.slice(root.length + 1).split(sep).join('/')
      const asset: Asset = { size: bytes.length, hash: createHash('sha256').update(bytes).digest('hex').slice(0, 24) }
      manifest[key] = asset
      if (bytes.length < 256) continue
      const packed = await brotli(bytes, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } })
      if (packed.length < bytes.length * .95) { await writeFile(file + '.br', packed); asset.br = packed.length }
      const gzipped = await zip(bytes, { level: 9 })
      if (gzipped.length < bytes.length * .95) { await writeFile(file + '.gz', gzipped); asset.gzip = gzipped.length }
    }
  }
  await Promise.all([work(), work()])
  await mkdir(root, { recursive: true })
  await writeFile(join(root, 'compression-manifest.json'), JSON.stringify(manifest))
  return manifest
}

export function chooseEncoding(header: string | undefined, asset: Asset): 'br' | 'gzip' | 'identity' | null {
  if (!header) return 'identity'
  const qualities = new Map<string, number>()
  for (const part of header.toLowerCase().split(',')) {
    const [encoding, ...parameters] = part.trim().split(';')
    const quality = parameters.find(parameter => parameter.trim().startsWith('q='))?.trim().slice(2)
    qualities.set(encoding, quality === undefined ? 1 : Math.max(0, Math.min(1, Number(quality) || 0)))
  }
  const quality = (name: string) => qualities.get(name) ?? qualities.get('*') ?? 0
  const identity = qualities.get('identity') ?? (qualities.get('*') === 0 ? 0 : 1)
  const br = asset.br ? quality('br') : 0, gz = asset.gzip ? quality('gzip') : 0
  // Explicit identity preferences take precedence; otherwise prefer the best accepted encoding.
  if (qualities.has('identity') && identity > Math.max(br, gz)) return 'identity'
  if (br > 0 && br >= gz) return 'br'
  if (gz > 0) return 'gzip'
  return identity > 0 ? 'identity' : null
}

export async function compressedMiddleware(root: string, base = '/'): Promise<Connect.NextHandleFunction> {
  root = resolve(root)
  let manifest: Manifest
  try { manifest = JSON.parse(await readFile(join(root, 'compression-manifest.json'), 'utf8')) as Manifest }
  catch { return (_req, _res, next) => next() }
  return (req, res, next) => {
    if (!['GET', 'HEAD'].includes(req.method ?? '') || req.headers.range) { next(); return }
    let path: string
    try { path = decodeURIComponent(new URL(req.url ?? '/', 'http://local').pathname) } catch { next(); return }
    if (!path.startsWith(base)) { next(); return }
    const key = path.slice(base.length) || 'index.html', asset = Object.hasOwn(manifest, key) ? manifest[key] : undefined
    const file = resolve(root, key)
    if (!asset || !file.startsWith(root + sep)) { next(); return }
    const encoding = chooseEncoding(req.headers['accept-encoding'], asset)
    res.setHeader('Vary', 'Accept-Encoding')
    if (!encoding) { res.statusCode = 406; res.end(); return }
    const etag = `"${asset.hash}-${encoding}"`
    res.setHeader('ETag', etag)
    res.setHeader('Cache-Control', key.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=0, must-revalidate')
    res.setHeader('Content-Type', MIME[extname(file)])
    if (encoding !== 'identity') res.setHeader('Content-Encoding', encoding)
    const matches = req.headers['if-none-match']?.split(',').some(value => value.trim() === '*' || value.trim().replace(/^W\//, '') === etag)
    if (matches) { res.statusCode = 304; res.end(); return }
    res.setHeader('Content-Length', encoding === 'identity' ? asset.size : asset[encoding]!)
    if (req.method === 'HEAD') { res.end(); return }
    const stream = createReadStream(file + (encoding === 'br' ? '.br' : encoding === 'gzip' ? '.gz' : ''))
    stream.on('error', () => { if (!res.headersSent) { res.statusCode = 500; res.removeHeader('Content-Encoding'); res.removeHeader('Content-Length'); res.end() } else res.destroy() })
    res.on('close', () => stream.destroy()); stream.pipe(res)
  }
}

export function assetDeliveryPlugin(): Plugin {
  let config: ResolvedConfig
  return {
    name: 'compressed-assets',
    configResolved(value) { config = value },
    async closeBundle() {
      if (config.command !== 'build') return
      const root = resolve(config.root, config.build.outDir)
      try { await stat(root) } catch { return }
      const manifest = await compressAssets(root)
      const entries = Object.values(manifest), original = entries.reduce((sum, asset) => sum + asset.size, 0)
      const compressed = entries.reduce((sum, asset) => sum + (asset.br ?? asset.size), 0)
      config.logger.info(`Brotli: ${(original / 1e6).toFixed(2)} MB → ${(compressed / 1e6).toFixed(2)} MB (${(100 - compressed / original * 100).toFixed(1)}% smaller); gzip fallback included.`)
    },
    async configurePreviewServer(server) {
      server.middlewares.use(await compressedMiddleware(resolve(config.root, config.build.outDir), config.base))
    },
  }
}
