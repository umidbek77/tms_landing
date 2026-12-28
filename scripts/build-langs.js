// Generates static /ru/ and /en/ pages from index.html (the Uzbek source) + js/i18n.js.
// Run: npm run build:langs   — commit the generated ru/ and en/ folders (Vercel needs no build step).
const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, '..')
const SITE = 'https://k-tms.uz'
const crypto = require('crypto')
const stamp = (file) => crypto.createHash('md5').update(fs.readFileSync(path.join(root, file))).digest('hex').slice(0, 8)
let src = fs.readFileSync(path.join(root, 'index.html'), 'utf8')
for (const file of ['css/style.css', 'js/i18n.js', 'js/main.js']) {
  src = src.replace(new RegExp(`(/${file.replace('.', '\\.')})(\\?v=\\w+)?"`), `$1?v=${stamp(file)}"`)
}
fs.writeFileSync(path.join(root, 'index.html'), src)
const source = src
const sandbox = {}
new Function('window', fs.readFileSync(path.join(root, 'js/i18n.js'), 'utf8'))(sandbox)
const I18N = sandbox.I18N

const META = {
  ru: {
    locale: 'ru_RU',
    keywords: 'TMS, система управления транспортом, управление автопарком, GPS-мониторинг, логистика, доставка, контроль водителей, K-TMS, K-TECH, Узбекистан',
    ogTitle: 'K-TMS — Система управления транспортом',
    ogDesc: 'Управляйте всем автопарком на одном экране: живой GPS, заказы, финансы и PDF-отчёты.',
    twDesc: 'Живой GPS, заказы, финансы и PDF-отчёты — на одной панели.',
    imgAlt: 'K-TMS — управляйте автопарком на одном экране',
    logoAlt: 'Логотип K-TMS',
    heroAlt: 'K-TMS: панель управления, приложение водителя и разные транспортные средства',
    nav: 'Главное меню',
    sw: 'Язык',
  },
  en: {
    locale: 'en_US',
    keywords: 'TMS, transport management system, fleet management, GPS tracking, logistics, delivery, driver monitoring, K-TMS, K-TECH, Uzbekistan',
    ogTitle: 'K-TMS — Transport Management System',
    ogDesc: 'Run your whole fleet on one screen: live GPS, orders, finances and PDF reports.',
    twDesc: 'Live GPS, orders, finances and PDF reports — in one dashboard.',
    imgAlt: 'K-TMS — run your fleet on one screen',
    logoAlt: 'K-TMS logo',
    heroAlt: 'K-TMS: control panel, driver app and different vehicles',
    nav: 'Main menu',
    sw: 'Language',
  },
}

const esc = (v) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
const setMeta = (html, attr, name, value) =>
  html.replace(new RegExp(`(<meta\\s+${attr}="${name}"[^>]*?content=")[^"]*(")`, 's'), (_, a, b) => a + esc(value) + b)

function build(lang) {
  const dict = I18N[lang]
  const m = META[lang]
  const url = `${SITE}/${lang}/`
  let html = source

  // visible text
  html = html.replace(/<(\w+)([^>]*\sdata-i18n="([^"]+)"[^>]*)>([\s\S]*?)<\/\1>/g, (all, tag, attrs, key, inner) =>
    dict[key] ? `<${tag}${attrs}>${dict[key]}</${tag}>` : all,
  )
  html = html.replace(/(<(?:input|textarea)[^>]*data-i18n-ph="([^"]+)"[^>]*placeholder=")[^"]*(")/g, (all, a, key, b) =>
    dict[key] ? a + esc(dict[key]) + b : all,
  )

  html = html.replace('<html lang="uz">', `<html lang="${lang}">`)
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(dict['meta.title'])}</title>`)
  html = setMeta(html, 'name', 'description', dict['meta.desc'])
  html = setMeta(html, 'name', 'keywords', m.keywords)
  html = html.replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${url}$2`)
  html = setMeta(html, 'property', 'og:url', url)
  html = setMeta(html, 'property', 'og:title', m.ogTitle)
  html = setMeta(html, 'property', 'og:description', m.ogDesc)
  html = setMeta(html, 'property', 'og:image:alt', m.imgAlt)
  html = setMeta(html, 'name', 'twitter:title', m.ogTitle)
  html = setMeta(html, 'name', 'twitter:description', m.twDesc)
  html = html.replace(/<meta property="og:locale" content="[^"]*" \/>\r?\n\s*<meta property="og:locale:alternate"[^>]*\/>\r?\n\s*<meta property="og:locale:alternate"[^>]*\/>/, () => {
    const others = { uz: 'uz_UZ', ru: 'ru_RU', en: 'en_US' }
    delete others[lang]
    return [`<meta property="og:locale" content="${m.locale}" />`, ...Object.values(others).map((l) => `<meta property="og:locale:alternate" content="${l}" />`)].join('\n    ')
  })

  // structured data in the page language
  html = html.replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/, (_, open, json, close) => {
    const data = JSON.parse(json)
    for (const node of data['@graph']) {
      if (node['@type'] === 'WebSite' || node['@type'] === 'SoftwareApplication') node.url = url
      if (node['@type'] === 'SoftwareApplication') node.description = dict['meta.desc']
      if (node['@type'] === 'FAQPage')
        node.mainEntity = [1, 2, 3, 4, 5].map((n) => ({
          '@type': 'Question',
          name: dict[`fq.${n}q`],
          acceptedAnswer: { '@type': 'Answer', text: dict[`fq.${n}a`] },
        }))
    }
    return `${open}\n${JSON.stringify(data, null, 2).replace(/^/gm, '      ')}\n    ${close}`
  })

  // misc attributes + language switcher
  html = html.replace(/alt="K-TMS logotipi"/g, `alt="${m.logoAlt}"`)
  html = html.replace(/alt="K-TMS: boshqaruv paneli[^"]*"/, `alt="${esc(m.heroAlt)}"`)
  html = html.replace('aria-label="Asosiy menyu"', `aria-label="${m.nav}"`)
  // language dropdown: current flag/code in the summary, active item in the menu
  html = html.replace(/<summary aria-label="Til"><img src="\/assets\/flags\/uz\.svg"([^>]*)\/><span>UZ<\/span>/, `<summary aria-label="${m.sw}"><img src="/assets/flags/${lang}.svg"$1/><span>${lang.toUpperCase()}</span>`)
  html = html.replace(/ class="is-active" aria-current="true"/, '')
  html = html.replace(new RegExp(`(<a href="/${lang}/" hreflang="${lang}" lang="${lang}")`), '$1 class="is-active" aria-current="true"')

  const dir = path.join(root, lang)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, 'index.html'), html)
  console.log('built', `${lang}/index.html`)
}

Object.keys(META).forEach(build)

// sitemap with hreflang alternates
const alt = [['uz', '/'], ['ru', '/ru/'], ['en', '/en/'], ['x-default', '/']]
  .map(([l, p]) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${SITE}${p}"/>`)
  .join('\n')
const today = new Date().toISOString().slice(0, 10)
const urls = ['/', '/ru/', '/en/']
  .map((p) => `  <url>\n    <loc>${SITE}${p}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>${p === '/' ? '1.0' : '0.9'}</priority>\n${alt}\n  </url>`)
  .join('\n')
fs.writeFileSync(
  path.join(root, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`,
)
console.log('built sitemap.xml')
