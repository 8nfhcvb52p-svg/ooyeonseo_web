import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { brotliDecompressSync, gunzipSync } from 'node:zlib'
import { createServer, request } from 'node:http'
import { chooseEncoding, compressAssets, compressedMiddleware } from '../server/asset-delivery.ts'

test('HTTP compression preserves bytes, negotiates codecs, caches variants and handles HEAD', async () => {
  const root = await mkdtemp(join(tmpdir(), 'vibe-delivery-'))
  let server: ReturnType<typeof createServer> | undefined
  try {
    await mkdir(join(root, 'assets'))
    const bytes = Buffer.from('const message = "그래픽과 기능 유지";\n'.repeat(400))
    await writeFile(join(root, 'assets', 'app-hash.js'), bytes)
    await writeFile(join(root, 'index.html'), Buffer.from('<html>Snow</html>'.repeat(60)))
    const manifest = await compressAssets(root), asset = manifest['assets/app-hash.js']
    assert.deepEqual(brotliDecompressSync(await readFile(join(root, 'assets/app-hash.js.br'))), bytes)
    assert.deepEqual(gunzipSync(await readFile(join(root, 'assets/app-hash.js.gz'))), bytes)
    assert.equal(chooseEncoding('gzip;q=1, br;q=.5', asset), 'gzip')
    assert.equal(chooseEncoding('br;q=0, gzip;q=0', asset), 'identity')
    assert.equal(chooseEncoding('br, gzip', asset), 'br')
    assert.equal(chooseEncoding('*;q=0', asset), null)
    const middleware = await compressedMiddleware(root)
    server = createServer((req, res) => middleware(req, res, () => { res.statusCode = 418; res.end() }))
    await new Promise<void>(resolve => server!.listen(0, '127.0.0.1', resolve))
    const port = (server.address() as { port: number }).port
    const get = (headers: Record<string, string> = {}, method = 'GET', path = '/assets/app-hash.js') => new Promise<{ status: number; headers: any; body: Buffer }>((resolve, reject) => {
      const req = request({ hostname: '127.0.0.1', port, path, method, headers }, response => {
        const chunks: Buffer[] = []; response.on('data', chunk => chunks.push(chunk))
        response.on('end', () => resolve({ status: response.statusCode!, headers: response.headers, body: Buffer.concat(chunks) }))
      }); req.on('error', reject); req.end()
    })
    const br = await get({ 'Accept-Encoding': 'br, gzip' })
    assert.equal(br.status, 200); assert.equal(br.headers['content-encoding'], 'br')
    assert.equal(br.headers.vary, 'Accept-Encoding')
    assert.match(br.headers['cache-control'], /immutable/)
    assert.deepEqual(brotliDecompressSync(br.body), bytes)
    const cached = await get({ 'Accept-Encoding': 'br', 'If-None-Match': br.headers.etag })
    assert.equal(cached.status, 304); assert.equal(cached.body.length, 0)
    const identity = await get()
    assert.deepEqual(identity.body, bytes); assert.notEqual(identity.headers.etag, br.headers.etag)
    const head = await get({ 'Accept-Encoding': 'gzip' }, 'HEAD')
    assert.equal(head.status, 200); assert.equal(head.body.length, 0); assert.equal(Number(head.headers['content-length']), asset.gzip)
    assert.equal((await get({ 'Accept-Encoding': '*;q=0' })).status, 406)
    assert.equal((await get({ Range: 'bytes=0-10' })).status, 418)
    assert.equal((await get({}, 'GET', '/%2e%2e%2fsecret.js')).status, 418)
    assert.match((await get({}, 'GET', '/')).headers['cache-control'], /must-revalidate/)
  } finally {
    if (server) await new Promise<void>(resolve => server!.close(() => resolve()))
    await rm(root, { recursive: true, force: true })
  }
})
