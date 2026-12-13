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

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [vue(), pkmSaveApi(), pkmSyncApi()],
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
