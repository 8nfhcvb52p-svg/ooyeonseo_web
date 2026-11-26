import { networkInterfaces } from 'node:os'
import type { Connect, HttpServer, Plugin } from 'vite'
import { WebSocketServer, WebSocket } from 'ws'
import { PlaygroundWorld } from './playground-world.ts'

export function playgroundPlugin(): Plugin {
  const attach = (http: HttpServer) => {
    const world = new PlaygroundWorld()
    const wss = new WebSocketServer({ noServer: true, maxPayload: 2048 })
    const alive = new Set<WebSocket>()
    http.on('upgrade', (request, socket, head) => {
      if (request.url?.split('?')[0] !== '/playground-ws') return
      // Only accept browser connections from the host serving this playground.
      if (request.headers.origin) {
        try { if (new URL(request.headers.origin).host !== request.headers.host) { socket.destroy(); return } } catch { socket.destroy(); return }
      }
      wss.handleUpgrade(request, socket, head, ws => wss.emit('connection', ws))
    })
    wss.on('connection', ws => {
      alive.add(ws)
      const id = world.connect(message => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(message)) })
      let messages = 0, windowStart = Date.now()
      const joinTimeout = setTimeout(() => { if (!world.connections.get(id)?.player) ws.close(1008, 'Join timeout') }, 30_000)
      ws.on('pong', () => alive.add(ws))
      ws.on('message', (data, binary) => {
        if (Date.now() - windowStart > 1000) { messages = 0; windowStart = Date.now() }
        if (++messages > 90) { ws.close(1008, 'Too many messages'); return }
        if (binary) return
        try { world.receive(id, JSON.parse(data.toString())) } catch { /* Ignore invalid packets. */ }
      })
      ws.on('error', () => ws.terminate())
      ws.on('close', () => { clearTimeout(joinTimeout); alive.delete(ws); world.disconnect(id) })
    })
    let previous = performance.now()
    const tick = setInterval(() => {
      const now = performance.now()
      if (wss.clients.size === 0) { previous = now; return }
      world.step((now - previous) / 1000); previous = now
      const data = JSON.stringify({ type: 'state', state: world.state })
      for (const ws of wss.clients) if (ws.readyState === WebSocket.OPEN && ws.bufferedAmount < 64_000) ws.send(data)
    }, 50)
    const heartbeat = setInterval(() => {
      for (const ws of wss.clients) {
        if (!alive.has(ws)) ws.terminate()
        else { alive.delete(ws); ws.ping() }
      }
    }, 10_000)
    http.on('close', () => { clearInterval(tick); clearInterval(heartbeat); for (const ws of wss.clients) ws.terminate(); wss.close() })
  }
  const network = (http: HttpServer | null): Connect.NextHandleFunction => (_req, res) => {
    const address = http?.address()
    const port = typeof address === 'object' && address ? address.port : 5173
    const urls = Object.entries(networkInterfaces()).sort(([a], [b]) => Number(b === 'en0') - Number(a === 'en0')).flatMap(([, entries]) => entries ?? []).filter(entry => entry.family === 'IPv4' && !entry.internal).map(entry => `http://${entry.address}:${port}/?screen=playground`)
    res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify({ urls }))
  }
  return {
    name: 'local-playground',
    configureServer(server) {
      if (server.httpServer) attach(server.httpServer)
      server.middlewares.use('/playground-network', network(server.httpServer))
    },
    configurePreviewServer(server) { attach(server.httpServer); server.middlewares.use('/playground-network', network(server.httpServer)) },
  }
}
