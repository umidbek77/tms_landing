// Runs api/lead.js with a fake Telegram: no network, no real token.
const assert = require('node:assert/strict')
process.env.TELEGRAM_BOT_TOKEN = 'TEST:TOKEN'
process.env.TELEGRAM_CHAT_ID = '42'
const handler = require('../api/lead.js')

const sent = []
global.fetch = async (url, init) => (sent.push({ url, body: JSON.parse(init.body) }), { ok: true, status: 200 })

const call = (body, { method = 'POST', ip = '1.1.1.1' } = {}) =>
  new Promise((resolve) => {
    const res = {
      headers: {},
      setHeader(k, v) { this.headers[k] = v },
      status(code) { this.code = code; return this },
      json(obj) { resolve({ code: this.code, body: obj }) },
    }
    handler({ method, body, headers: { 'x-forwarded-for': ip } }, res)
  })

;(async () => {
  const good = { name: 'Jasur <b>K</b>', phone: '+998901234567', company: 'Cargo & Co', fleet: '6–20', message: 'Salom', lang: 'uz' }

  let r = await call(good, { ip: '2.2.2.2' })
  assert.equal(r.code, 200)
  assert.equal(sent.length, 1)
  assert.ok(sent[0].url.includes('/botTEST:TOKEN/sendMessage'))
  assert.equal(sent[0].body.chat_id, '42')
  assert.ok(sent[0].body.text.includes('Jasur &lt;b&gt;K&lt;/b&gt;'), 'html must be escaped')
  assert.ok(sent[0].body.text.includes('Cargo &amp; Co'))

  r = await call({ ...good, website: 'http://spam' }, { ip: '3.3.3.3' })
  assert.equal(r.code, 200); assert.equal(sent.length, 1, 'honeypot must not reach telegram')

  r = await call({ ...good, phone: 'abc' }, { ip: '4.4.4.4' })
  assert.equal(r.code, 400)
  r = await call({ ...good, name: 'J' }, { ip: '5.5.5.5' })
  assert.equal(r.code, 400)

  r = await call(good, { method: 'GET', ip: '6.6.6.6' })
  assert.equal(r.code, 405)

  for (let i = 0; i < 4; i++) await call(good, { ip: '7.7.7.7' })
  r = await call(good, { ip: '7.7.7.7' })
  assert.equal(r.code, 429)

  global.fetch = async () => ({ ok: false, status: 403 })
  r = await call(good, { ip: '8.8.8.8' })
  assert.equal(r.code, 502)

  delete process.env.TELEGRAM_BOT_TOKEN
  r = await call(good, { ip: '9.9.9.9' })
  assert.equal(r.code, 500)

  console.log('lead.js: all checks passed')
})().catch((e) => { console.error(e); process.exit(1) })
