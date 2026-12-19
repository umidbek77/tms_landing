/**
 * POST /api/lead — receives the landing-page application and forwards it to a Telegram chat.
 *
 * The bot token lives ONLY in server environment variables (never in the browser):
 *   TELEGRAM_BOT_TOKEN   token from @BotFather
 *   TELEGRAM_CHAT_ID     chat / group / channel id that receives the applications
 *   ALLOWED_ORIGIN       optional, e.g. https://cargotms.uz — rejects other sites
 */

const MAX = { name: 80, company: 100, message: 600 };
const FLEET = new Set(['1–5', '6–20', '21–50', '50+']);
const LANGS = new Set(['uz', 'ru', 'en']);

// Best-effort limiter: one instance remembers recent senders. Serverless may reset it, the honeypot and
// validation below still apply.
const WINDOW_MS = 10 * 60 * 1000;
const LIMIT = 4;
const hits = new Map();

function limited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((time) => now - time < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > LIMIT;
}

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

const clean = (value, max) =>
  typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max) : '';

function parseBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  try {
    return JSON.parse(req.body || '{}');
  } catch {
    return null;
  }
}

function buildMessage({ name, phone, company, fleet, message, lang }) {
  const lines = [
    '🚚 <b>CargoTMS — yangi ariza</b>',
    '',
    `👤 <b>Ism:</b> ${escapeHtml(name)}`,
    `📞 <b>Telefon:</b> ${escapeHtml(phone)}`,
  ];
  if (company) lines.push(`🏢 <b>Kompaniya:</b> ${escapeHtml(company)}`);
  lines.push(`🚛 <b>Avtomobillar:</b> ${escapeHtml(fleet)}`);
  if (message) lines.push('', `💬 ${escapeHtml(message)}`);
  lines.push('', `🌐 Til: ${escapeHtml(lang)}`);
  return lines.join('\n');
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'method_not_allowed' });
  }

  const allowed = process.env.ALLOWED_ORIGIN;
  if (allowed && req.headers.origin && req.headers.origin !== allowed) {
    return res.status(403).json({ ok: false, error: 'forbidden_origin' });
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    console.error('lead: TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID are not set');
    return res.status(500).json({ ok: false, error: 'not_configured' });
  }

  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
  if (limited(ip)) return res.status(429).json({ ok: false, error: 'too_many_requests' });

  const body = parseBody(req);
  if (!body) return res.status(400).json({ ok: false, error: 'bad_json' });

  // Bots fill the hidden field. Pretend success so they do not retry.
  if (typeof body.website === 'string' && body.website.trim()) return res.status(200).json({ ok: true });

  const lead = {
    name: clean(body.name, MAX.name),
    phone: clean(body.phone, 20),
    company: clean(body.company, MAX.company),
    fleet: FLEET.has(body.fleet) ? body.fleet : '—',
    message: clean(body.message, MAX.message),
    lang: LANGS.has(body.lang) ? body.lang : 'uz',
  };

  if (lead.name.length < 2 || !/^\+?\d{9,15}$/.test(lead.phone)) {
    return res.status(400).json({ ok: false, error: 'invalid_input' });
  }

  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: buildMessage(lead),
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
    });
    if (!response.ok) {
      // Never log the URL: it contains the token.
      console.error('lead: telegram responded', response.status);
      return res.status(502).json({ ok: false, error: 'telegram_failed' });
    }
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error('lead: telegram request failed', error?.name);
    return res.status(502).json({ ok: false, error: 'telegram_failed' });
  }
};

module.exports.buildMessage = buildMessage;
