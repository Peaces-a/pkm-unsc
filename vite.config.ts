import fs from 'node:fs'
import path from 'node:path'
import type { ServerResponse } from 'node:http'
import { fileURLToPath, URL } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig, type Plugin } from 'vite'

/**
 * 开发服务器中间件：把前端存档 JSON 写入项目根目录 `save/`
 * 生产静态部署下不存在该接口，前端会静默回退到 IndexedDB / localStorage。
 */
function pkmSaveApi(): Plugin {
  return {
    name: 'pkm-save-api',
    configureServer(server) {
      server.middlewares.use('/api/save', (req, res, next) => {
        if (req.method !== 'POST') return next()
        let body = ''
        req.setEncoding('utf8')
        req.on('data', (chunk) => {
          body += chunk
          if (body.length > 20 * 1024 * 1024) req.destroy()
        })
        req.on('end', () => {
          try {
            const dir = path.resolve(server.config.root, 'save')
            fs.mkdirSync(dir, { recursive: true })
            fs.writeFileSync(path.join(dir, 'pkmun-state.json'), body, 'utf8')
            res.statusCode = 200
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ ok: true, file: 'save/pkmun-state.json' }))
          } catch (err) {
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ ok: false, error: String(err) }))
          }
        })
      })
    },
  }
}

/**
 * 跨设备同步中转：`GET /api/sync` 为 SSE 长连接，`POST /api/sync` 广播给所有客户端。
 * 同一局域网内的多台电脑可通过本机地址共享主副屏状态。
 */
function pkmSyncApi(): Plugin {
  return {
    name: 'pkm-sync-api',
    configureServer(server) {
      const clients = new Set<ServerResponse>()

      server.middlewares.use('/api/sync', (req, res) => {
        if (req.method === 'HEAD') {
          res.statusCode = 200
          res.end()
          return
        }

        if (req.method === 'GET') {
          res.writeHead(200, {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-transform',
            Connection: 'keep-alive',
            'X-Accel-Buffering': 'no',
          })
          res.write(': connected\n\n')
          clients.add(res)
          const ping = setInterval(() => {
            try {
              res.write(': ping\n\n')
            } catch {
              /* ignore */
            }
          }, 15000)
          req.on('close', () => {
            clearInterval(ping)
            clients.delete(res)
          })
          return
        }

        if (req.method === 'POST') {
          let body = ''
          req.setEncoding('utf8')
          req.on('data', (chunk) => {
            body += chunk
            if (body.length > 30 * 1024 * 1024) req.destroy()
          })
          req.on('end', () => {
            for (const client of clients) {
              try {
                client.write(`data: ${body}\n\n`)
              } catch {
                clients.delete(client)
              }
            }
            res.statusCode = 200
            res.end('ok')
          })
          return
        }

        res.statusCode = 405
        res.end()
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
        // 交给上面的 /api/save、/api/sync 先处理
        if (req.url?.startsWith('/save') || req.url?.startsWith('/sync')) return next()

        const url = new URL(req.url ?? '/', 'http://localhost')
        // /api/login → api/login.ts
        const name = url.pathname.replace(/^\//, '').replace(/\/$/, '')
        if (!name || !/^[a-zA-Z0-9_-]+$/.test(name)) return next()

        let body: unknown = undefined
        if (req.method === 'POST' || req.method === 'PATCH') {
          const chunks: Buffer[] = []
          for await (const c of req) chunks.push(c as Buffer)
          const raw = Buffer.concat(chunks).toString('utf8')
          try {
            body = raw ? JSON.parse(raw) : undefined
          } catch {
            body = undefined
          }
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
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
}))
