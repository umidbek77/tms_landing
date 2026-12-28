(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  /* ---------- language (uz = text written in index.html) ---------- */
  const UZ_EXTRA = {
    'meta.title': document.title,
    'meta.desc': document.querySelector('meta[name="description"]')?.content || '',
    'fm.sending': 'Yuborilmoqda…',
    'fm.ok': 'Rahmat! Arizangiz qabul qilindi — tez orada aloqaga chiqamiz.',
    'fm.err': 'Yuborib bo‘lmadi. Birozdan so‘ng qayta urinib ko‘ring.',
    'fm.invalid': 'Belgilangan maydonlarni tekshiring.',
    'fm.wait': 'Juda ko‘p urinish. Birozdan so‘ng qayta urinib ko‘ring.',
  };
  const LANGS = ['uz', 'ru', 'en'];
  const dict = { uz: { ...UZ_EXTRA }, ...window.I18N };

  // Remember the Uzbek source so we can switch back to it.
  $$('[data-i18n]').forEach((el) => (dict.uz[el.dataset.i18n] = el.innerHTML.trim()));
  $$('[data-i18n-ph]').forEach((el) => (dict.uz[el.dataset.i18nPh] = el.getAttribute('placeholder')));

  let lang = 'uz';
  const t = (key) => dict[lang]?.[key] ?? dict.uz[key] ?? '';

  function setLang(next) {
    if (!LANGS.includes(next)) return;
    lang = next;
    document.documentElement.lang = next;
    document.title = t('meta.title');
    const desc = $('meta[name="description"]');
    if (desc && t('meta.desc')) desc.setAttribute('content', t('meta.desc'));
    $$('[data-i18n]').forEach((el) => {
      const text = t(el.dataset.i18n);
      if (text) el.innerHTML = text;
    });
    $$('[data-i18n-ph]').forEach((el) => el.setAttribute('placeholder', t(el.dataset.i18nPh)));
    $$('.lang button').forEach((b) => b.classList.toggle('is-active', b.dataset.lang === next));
    try {
      localStorage.setItem('ktms-lang', next);
    } catch {
      /* storage may be blocked */
    }
    refreshIcons();
  }

  const refreshIcons = () => window.lucide?.createIcons();

  $$('.lang button').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang)));

  /* ---------- header ---------- */
  const header = $('#header');
  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 24);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  const burger = $('#burger');
  const nav = $('#nav');
  const closeNav = () => {
    nav.classList.remove('is-open');
    burger.setAttribute('aria-expanded', 'false');
  };
  burger.addEventListener('click', () => {
    const open = nav.classList.toggle('is-open');
    burger.setAttribute('aria-expanded', String(open));
    header.classList.add('is-scrolled');
  });
  $$('a', nav).forEach((a) => a.addEventListener('click', closeNav));

  /* ---------- showcase tabs ---------- */
  const tabs = $$('.tab');
  tabs.forEach((tab) =>
    tab.addEventListener('click', () => {
      tabs.forEach((x) => x.classList.toggle('is-active', x === tab));
      $$('.pane').forEach((p) => p.classList.toggle('is-active', p.id === tab.dataset.tab));
    }),
  );

  /* ---------- phone mask: +998 90 123 45 67 ---------- */
  const phone = $('#f-phone');
  const digitsOf = (value) => value.replace(/\D/g, '');
  const formatPhone = (value) => {
    let d = digitsOf(value);
    if (d.startsWith('998')) d = d.slice(3);
    d = d.slice(0, 9);
    const parts = [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean);
    return d ? `+998 ${parts.join(' ')}` : '';
  };
  phone.addEventListener('input', () => (phone.value = formatPhone(phone.value)));
  phone.addEventListener('focus', () => {
    if (!phone.value) phone.value = '+998 ';
  });
  phone.addEventListener('blur', () => {
    if (digitsOf(phone.value).length <= 3) phone.value = '';
  });

  /* ---------- lead form → /api/lead → Telegram ---------- */
  const form = $('#lead-form');
  const button = $('#lead-btn');
  const status = $('#lead-status');
  const toast = $('#toast');
  const ENDPOINT = form.dataset.endpoint || '/api/lead';

  const showStatus = (key, kind) => {
    status.textContent = t(key);
    status.className = `form__status ${kind ? `is-${kind}` : ''}`;
  };
  const showToast = (message) => {
    toast.textContent = message;
    toast.classList.add('is-show');
    setTimeout(() => toast.classList.remove('is-show'), 4200);
  };
  const mark = (el, bad) => el.classList.toggle('is-invalid', bad);

  function validate() {
    const name = form.name.value.trim();
    const okName = name.length >= 2;
    const okPhone = digitsOf(form.phone.value).length === 12;
    const okConsent = form.consent.checked;
    mark(form.name, !okName);
    mark(form.phone, !okPhone);
    return okName && okPhone && okConsent;
  }
  ['name', 'phone'].forEach((n) => form[n].addEventListener('input', () => mark(form[n], false)));

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!validate()) return showStatus('fm.invalid', 'err');

    const label = $('span', button);
    const idle = label.innerHTML;
    button.disabled = true;
    label.textContent = t('fm.sending');
    showStatus('', '');

    const body = {
      name: form.name.value.trim(),
      phone: `+${digitsOf(form.phone.value)}`,
      company: form.company.value.trim(),
      fleet: form.fleet.value,
      message: form.message.value.trim(),
      website: form.website.value, // honeypot
      lang,
    };

    try {
      const response = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (response.status === 429) return showStatus('fm.wait', 'err');
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      form.reset();
      showStatus('fm.ok', 'ok');
      showToast(t('fm.ok'));
    } catch {
      showStatus('fm.err', 'err');
    } finally {
      button.disabled = false;
      label.innerHTML = idle;
    }
  });

  /* ---------- parallax: elements drift by their distance from the viewport centre ---------- */
  const parallaxEls = $$('[data-parallax]');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (parallaxEls.length && !reduce) {
    let ticking = false;
    const update = () => {
      const mid = window.innerHeight / 2;
      parallaxEls.forEach((el) => {
        const rect = el.parentElement.getBoundingClientRect();
        if (rect.bottom < -200 || rect.top > window.innerHeight + 200) return;
        const offset = (rect.top + rect.height / 2 - mid) * parseFloat(el.dataset.parallax);
        el.style.translate = `0 ${offset.toFixed(1)}px`;
      });
      ticking = false;
    };
    const request = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    update();
  }

  /* ---------- misc ---------- */
  $('#year').textContent = new Date().getFullYear();

  window.AOS?.init({ duration: 700, easing: 'ease-out-cubic', once: true, offset: 60 });

  let saved = null;
  try {
    saved = localStorage.getItem('ktms-lang');
  } catch {
    /* ignore */
  }
  const browser = (navigator.language || '').slice(0, 2);
  const initial = LANGS.includes(saved) ? saved : browser === 'ru' ? 'ru' : 'uz';
  if (initial !== 'uz') setLang(initial);
  else refreshIcons();
})();
