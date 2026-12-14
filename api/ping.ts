/* GET /api/ping */
export default function handler(req, res) {
  const ok = req.method === 'GET' || req.method === 'HEAD'
  res.writeHead(ok ? 200 : 405, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  })
  res.end(JSON.stringify({ ok }))
}
