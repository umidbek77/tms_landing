# K-TMS — landing page (K-TECH)

Bitta sahifali marketing sayti (HTML + CSS + JS) va arizalarni Telegram botga yuboradigan serverless funksiya.

- **Til:** UZ (asosiy), RU, EN — yuqoridagi tugmalar orqali.
- **Kutubxonalar (CDN):** [Lucide](https://lucide.dev) ikonkalar, [AOS](https://michalsnik.github.io/aos/) animatsiyalar, Google Fonts (Manrope, Inter).
- **Rasmlar:** barcha mockup'lar sof HTML/CSS/SVG (soxta ma'lumotlar bilan), `assets/og-image.png` — ulashish uchun rasm.

## Tuzilma

```
index.html        sahifa (matn o'zbekcha, tarjimalar js/i18n.js da)
css/style.css     dizayn
js/main.js        til almashtirish, tablar, forma, animatsiya
js/i18n.js        ru / en tarjimalari (build uchun manba)
scripts/build-langs.js  index.html + i18n.js dan /ru/ va /en/ sahifalari va sitemap.xml ni yaratadi
ru/, en/          GENERATSIYA QILINGAN sahifalar — qo'lda tahrirlamang
api/lead.js       POST /api/lead → Telegram (Vercel funksiyasi)
dev-server.js     lokal server (statik fayllar + /api/lead)
test/lead.test.js funksiya testi (tarmoqsiz)
```

## Telegram botni ulash

1. Telegramda **@BotFather** → `/newbot` → token oling.
2. Botni arizalar keladigan **chat/guruh/kanalga** qo'shing (kanalda admin qiling).
3. Chat ID ni aniqlang (masalan, **@userinfobot** yoki `https://api.telegram.org/bot<TOKEN>/getUpdates`).
4. Qiymatlarni **faqat serverda** saqlang (brauzer kodiga yozilmaydi):

| O'zgaruvchi | Izoh |
|---|---|
| `TELEGRAM_BOT_TOKEN` | BotFather tokeni |
| `TELEGRAM_CHAT_ID` | Arizalar keladigan chat ID |
| `ALLOWED_ORIGIN` | ixtiyoriy, masalan `https://k-tms.uz` |

> Token hech qachon repoga commit qilinmaydi: `.env` `.gitignore` da.

## Lokal ishga tushirish

```bash
cp .env.example .env     # qiymatlarni to'ldiring
npm run dev              # http://localhost:3000
npm run test:lead        # funksiya testi
```

## Vercel'ga joylash

1. Repo'ni Vercel'ga ulang (Framework: **Other**, build buyrug'i yo'q, output: ildiz papka).
2. **Settings → Environment Variables** ga yuqoridagi 2–3 ta o'zgaruvchini kiriting.
3. Deploy. `/api/lead` avtomatik funksiya sifatida ishlaydi.

Forma himoyasi: yashirin honeypot maydon, server tomonida tekshiruv va HTML-escape, IP bo'yicha cheklov (10 daqiqada 4 ta).

## SEO

- **Har bir til — alohida URL:** `/` (uz), `/ru/`, `/en/`, o'zaro `hreflang` bilan. `index.html` yoki `js/i18n.js` o'zgarsa: `npm run build:langs` ni ishga tushirib, `ru/`, `en/` va `sitemap.xml` ni commit qiling.
- `index.html`: title/description, canonical, Open Graph, Twitter Card, JSON-LD (Organization, WebSite, SoftwareApplication, FAQPage).
- `robots.txt`, `sitemap.xml`, `site.webmanifest`, `favicon.ico`/`favicon.svg`.
- **Domen:** hozircha hamma joyda `https://k-tms.uz` ishlatilgan (placeholder). Haqiqiy domen bo'lsa, `index.html`, `robots.txt`, `sitemap.xml` va `ALLOWED_ORIGIN` da almashtiring.
- Logo: `assets/logo.svg` (och fon uchun), `assets/logo-light.svg` (to'q fon uchun), PNG variantlar va `og-image.png` (1200×630).

## Kontent haqida

Sahifada faqat mahsulotda haqiqatan mavjud imkoniyatlar bor. Narxlar, mijozlar soni va fikrlar **ataylab yozilmagan** — bular tayyor bo'lganda qo'shing.
