import fs from 'node:fs'
import path from 'node:path'
import { isIP } from 'node:net'
import { randomUUID } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { fileURLToPath, URL } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig, type Plugin } from 'vite'
import { isValidSyncMessage } from './src/core/sync-validation.ts'


const SAVE_LIMIT = 20 * 1024 * 1024
const SYNC_LIMIT = 30 * 1024 * 1024
const SYNC_HEADERS = { 'X-PKMUN-Sync': '1' }

function isLoopback(req: IncomingMessage): boolean {
  return /^(?:::1|(?:::ffff:)?127\.\d+\.\d+\.\d+)$/i.test(req.socket.remoteAddress ?? '')
}

function isSameOrigin(req: IncomingMessage): boolean {
  if (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin') return false
  const host = req.headers.host
  try {
    if (!host) return false
    const hostname = new URL('http://' + host).hostname
    if (hostname !== 'localhost' && !isIP(hostname.replace(/^\[|\]$/g, ''))) return false
  } catch {
    return false
  }
  const protocol = 'encrypted' in req.socket && req.socket.encrypted ? 'https' : 'http'
  return req.headers.origin === undefined || req.headers.origin === protocol + '://' + req.headers.host
}

function reply(res: ServerResponse, status: number): void {
  res.writeHead(status).end()
}

async function readJson(req: IncomingMessage, res: ServerResponse, limit: number): Promise<unknown> {
  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    reply(res, 415)
    return undefined
  }
  const chunks: Buffer[] = []
  let size = 0
  try {
    for await (const chunk of req.iterator({ destroyOnReturn: false })) {
      const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      size += bytes.length
      if (size > limit) {
        res.setHeader('Connection', 'close')
        reply(res, 413)
        req.resume()
        return undefined
      }
      chunks.push(bytes)
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    if (!res.destroyed) reply(res, 400)
    return undefined
  }
}

function pkmSaveApi(): Plugin {
  return {
    name: 'pkm-save-api',
    configureServer(server) {
      server.middlewares.use('/api/save', async (req, res) => {
        if (req.method !== 'POST') return reply(res, 405)
        if (!isLoopback(req) || !isSameOrigin(req)) return reply(res, 403)
        const state = await readJson(req, res, SAVE_LIMIT)
        if (state === undefined) return
        if (!state || typeof state !== 'object' || !('countries' in state) || !Array.isArray(state.countries)) {
          return reply(res, 400)
        }
        const dir = path.resolve(server.config.root, 'save')
        const target = path.join(dir, 'pkmun-state.json')
        const temporary = target + '.' + randomUUID() + '.tmp'
        try {
          fs.mkdirSync(dir, { recursive: true })
          fs.writeFileSync(temporary, JSON.stringify(state, null, 2), { flag: 'wx' })
          fs.renameSync(temporary, target)
        } catch (err) {
          try { fs.rmSync(temporary, { force: true }) } catch { /* 保留原始错误 */ }
          console.error('[save]', err)
          return reply(res, 500)
        }
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ ok: true, file: 'save/pkmun-state.json' }))
      })
    },
  }
}

function pkmSyncApi(): Plugin {
  return {
    name: 'pkm-sync-api',
    configureServer(server) {
      const clients = new Map<ServerResponse, boolean>()
      let lastProjectionRequest = 0
      let lastProjectionHeartbeat = 0
      let pendingProjectionRequest: ReturnType<typeof setTimeout> | undefined
      function requestProjection() {
        pendingProjectionRequest = undefined
        lastProjectionRequest = Date.now()
        for (const [client, localClient] of clients) {
          if (!localClient || client.writableLength > 0) continue
          for (const action of ['request-state', 'request-enter']) {
            const message = { type: 'command', sender: 'projection-relay', ts: lastProjectionRequest, payload: { action } }
            client.write('data: ' + JSON.stringify(message) + '\n\n')
          }
        }
      }

      server.middlewares.use('/api/sync', async (req, res) => {
        if (!isSameOrigin(req)) return reply(res, 403)
        const local = isLoopback(req)
        if (req.method === 'HEAD') {
          res.writeHead(200, SYNC_HEADERS).end()
          return
        }
        if (req.method === 'GET') {
          if (!local && clients.size >= 32) return reply(res, 503)
          res.writeHead(200, {
            ...SYNC_HEADERS,
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-transform',
            'X-Accel-Buffering': 'no',
          })
          res.write(': connected\n\n')
          clients.set(res, local)
          const ping = setInterval(() => {
            if (res.writableLength > 0) res.destroy()
            else res.write(': ping\n\n')
          }, 15000)
          res.once('close', () => {
            clearInterval(ping)
            clients.delete(res)
          })
          return
        }
        if (req.method !== 'POST') return reply(res, 405)
        const msg = await readJson(req, res, local ? SYNC_LIMIT : 4096)
        if (msg === undefined) return
        if (!isValidSyncMessage(msg)) return reply(res, 400)
        if (!local) {
          if (msg.type === 'command' && msg.payload.action === 'heartbeat') {
            const now = Date.now()
            if (now - lastProjectionHeartbeat >= 1000) {
              lastProjectionHeartbeat = now
              const heartbeat = { type: 'command', sender: 'projection-relay', ts: now, payload: { action: 'heartbeat' } }
              for (const [client, localClient] of clients) {
                if (localClient && client.writableLength === 0) {
                  client.write('data: ' + JSON.stringify(heartbeat) + '\n\n')
                }
              }
            }
            return reply(res, 204)
          }
          if (msg.type !== 'command' || !['request-state', 'request-enter'].includes(msg.payload.action)) {
            return reply(res, 403)
          }
          if (!pendingProjectionRequest) {
            const delay = 1000 - (Date.now() - lastProjectionRequest)
            if (delay > 0) pendingProjectionRequest = setTimeout(requestProjection, delay)
            else requestProjection()
          }
          return reply(res, 204)
        }

        const frame = 'data: ' + JSON.stringify(msg) + '\n\n'
        let projectionFrame = frame
        if (msg.type === 'state:full' || msg.type === 'state:patch') {
          const { minutes: _minutes, scripts: _scripts, ...projection } = msg.payload
          projectionFrame = Object.keys(projection).length
            ? 'data: ' + JSON.stringify({ ...msg, payload: projection }) + '\n\n'
            : ''
        }
        for (const [client, localClient] of clients) {
          if (client.writableLength > SYNC_LIMIT) client.destroy()
          else if (localClient) client.write(frame)
          else if (projectionFrame) client.write(projectionFrame)
        }
        reply(res, 204)
      })
    },
  }
}


/**
 * 读取 .env.local 到 process.env。
 *
 * Vite 只把 VITE_ 前缀的变量注入前端，
 * 但 API 需要 REDIS_URL / PKM_SECRET 这类服务端密钥，
 * 它们不会自动进入 process.env —— 所以这里手动加载一次。
 */
function loadServerEnv(root: string): void {
  for (const file of ['.env.local', '.env']) {
    const p = path.join(root, file)
    if (!fs.existsSync(p)) continue
    for (const line of fs.readFileSync(p, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
      if (!m) continue
      const key = m[1]
      const val = m[2].replace(/^["']|["']$/g, '')
      // .env.local 优先：已存在则不覆盖
      if (!process.env[key]) process.env[key] = val
    }
  }
}

/**
 * 开发期 API 插件：把 ./api/*.ts 挂到 /api/*
 *
 * 生产环境由 Vercel 把 api/ 目录编译成 Serverless Functions，
 * 但本地 vite dev 只托管静态文件 —— 直接访问 /api/login 会 404，
 * 表现为「账号密码都对，登录却总是失败」。
 *
 * 这里用 Vite 的 ssrLoadModule 动态加载 API 模块，模拟 Vercel 的
 * (req, res) 调用约定，让本地开发也能真实走一遍鉴权。
 */
function pkmApiDev(): Plugin {
  return {
    name: 'pkm-api-dev',
    configureServer(server) {
      // API 需要服务端密钥（REDIS_URL / PKM_SECRET），Vite 不会自动注入
      loadServerEnv(server.config.root)

      server.middlewares.use('/api', async (req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost')
        const name = url.pathname.replace(/^\//, '').replace(/\/$/, '')
        if (!['login', 'verify', 'admin', 'health', 'ping'].includes(name)) return next()
        if (!isLoopback(req) || !isSameOrigin(req)) return reply(res, 403)

        let body: unknown
        if (req.method === 'POST' || req.method === 'PATCH') {
          body = await readJson(req, res, 16 * 1024)
          if (body === undefined) return
        }

        // 模拟 Vercel 的 req / res
        const vReq: any = {
          method: req.method,
          headers: req.headers,
          query: Object.fromEntries(url.searchParams),
          body,
        }
        const vRes: any = {
          statusCode: 200,
          _headers: {} as Record<string, string>,
          status(code: number) {
            this.statusCode = code
            return this
          },
          json(data: unknown) {
            res.writeHead(this.statusCode, {
              ...this._headers,
              'Content-Type': 'application/json; charset=utf-8',
            })
            res.end(JSON.stringify(data))
            return this
          },
          writeHead(code: number, headers: Record<string, string>) {
            this.statusCode = code
            Object.assign(this._headers, headers)
            return this
          },
          end(data?: string) {
            res.writeHead(this.statusCode, this._headers)
            res.end(data ?? '')
            return this
          },
        }

        try {
          const mod = await server.ssrLoadModule(`/api/${name}.ts`)
          await mod.default(vReq, vRes)
        } catch (err) {
          console.error(`[api-dev] /${name} 出错:`, err)
          if (!res.headersSent) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' })
            res.end(JSON.stringify({ error: '本地 API 执行失败，请查看终端日志' }))
          }
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [vue(), pkmSaveApi(), pkmSyncApi(), pkmApiDev()],
  /*
   * Electron 打包后页面以 file:// 协议加载，
   * 必须用相对路径 base，否则 /assets/xxx.js 会被解析成磁盘根目录。
   * 用 mode 区分：vite build --mode electron
   */
  base: mode === 'electron' ? './' : '/',
  server: {
    fs: {
      deny: [
        '.env', '.env.*', '*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc', '.yarnrc.yml', '**/.git/**',
        '**/save/**', '**/.backup/**', '**/scripts/seed-accounts.mjs',
      ],
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
}))
