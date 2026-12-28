// Tiny local server: serves the static site and runs api/lead.js. Reads .env if present.
const http = require('http')
const fs = require('fs')
const path = require('path')

try {
  for (const line of fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/)) {
    const m = /^([A-Z_]+)=(.*)$/.exec(line.trim())
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2]
  }
} catch {}

const lead = require('./api/lead.js')
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.xml': 'application/xml', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json' }

http
  .createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost')
    if (url.pathname === '/api/lead') {
      let raw = ''
      req.on('data', (c) => (raw += c))
      req.on('end', () => {
        req.body = raw
        res.status = (code) => ((res.statusCode = code), res)
        res.json = (obj) => (res.setHeader('Content-Type', 'application/json'), res.end(JSON.stringify(obj)))
        lead(req, res)
      })
      return
    }
    let file = path.join(__dirname, decodeURIComponent(url.pathname))
    if (file.startsWith(__dirname) && fs.existsSync(file) && fs.statSync(file).isDirectory()) {
      if (!url.pathname.endsWith('/')) {
        res.statusCode = 301
        res.setHeader('Location', url.pathname + '/')
        return res.end()
      }
      file = path.join(file, 'index.html')
    }
    if (!file.startsWith(__dirname) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.statusCode = 404
      return res.end('Not found')
    }
    res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream')
    fs.createReadStream(file).pipe(res)
  })
  .listen(process.env.PORT || 3000, () => console.log('http://localhost:' + (process.env.PORT || 3000)))
