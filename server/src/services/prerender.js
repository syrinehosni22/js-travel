import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANGS, config } from '../config.js';
import { PATHS } from '../lib/paths.js';
import { Excursion, Post, TransferRoute, Redirect } from '../models/index.js';
import { getSettings } from './settings.js';
import { excursionLangs, postLangs, routeLangs } from './indexable.js';

/*
 * HTML rendu par le serveur pour Google : chaque adresse reçoit son propre titre, sa description,
 * sa langue (<html lang>), son adresse canonique, ses liens hreflang vers les autres langues
 * et un premier contenu texte (titre, résumé, liens). React remplace ensuite ce contenu dans le navigateur.
 * Les balises portent data-rh="true" : react-helmet les remplace sans doublon.
 */

/** Textes des pages, dans chaque langue (repris des traductions du site) */
export const PAGE_TEXT = {
  "en": {
    "home": "From the Sahara dunes to the blue lanes of Sidi Bou Said",
    "heroText": "Solo or in a group, hotel pick-up, free cancellation up to 24 h. You pay on site.",
    "excursions": "Private excursions in Tunisia",
    "transfers": "Private transfers",
    "transfersText": "Airport, hotel and intercity transfers at a fixed price per vehicle.",
    "custom": "Tailor-made tour",
    "contact": "Contact us",
    "faq": "Frequently asked questions",
    "blog": "Blog",
    "nav": {
      "home": "Home",
      "excursions": "Excursions",
      "transfers": "Transfers",
      "custom": "Tailor-made",
      "faq": "FAQ",
      "contact": "Contact",
      "blog": "Blog"
    }
  },
  "fr": {
    "home": "Des dunes du Sahara aux ruelles bleues de Sidi Bou Saïd",
    "heroText": "Seule ou en groupe, prise en charge à votre hôtel, annulation gratuite jusqu’à 24 h. Vous réglez sur place.",
    "excursions": "Excursions privées en Tunisie",
    "transfers": "Transferts privés",
    "transfersText": "Aéroport, hôtel et trajets inter-villes à prix fixe par véhicule.",
    "custom": "Circuit sur mesure",
    "contact": "Contactez-nous",
    "faq": "Questions fréquentes",
    "blog": "Blog",
    "nav": {
      "home": "Accueil",
      "excursions": "Excursions",
      "transfers": "Transferts",
      "custom": "Sur mesure",
      "faq": "FAQ",
      "contact": "Contact",
      "blog": "Blog"
    }
  },
  "de": {
    "home": "Von den Dünen der Sahara zu den blauen Gassen von Sidi Bou Saïd",
    "heroText": "Allein oder in der Gruppe, Abholung am Hotel, kostenlose Stornierung bis 24 Std. vorher. Zahlung vor Ort.",
    "excursions": "Private Ausflüge in Tunesien",
    "transfers": "Private Transfers",
    "transfersText": "Flughafen-, Hotel- und Überlandtransfers zum Festpreis pro Fahrzeug.",
    "custom": "Maßgeschneiderte Reise",
    "contact": "Kontakt",
    "faq": "Häufige Fragen",
    "blog": "Blog",
    "nav": {
      "home": "Startseite",
      "excursions": "Ausflüge",
      "transfers": "Transfers",
      "custom": "Maßgeschneidert",
      "faq": "FAQ",
      "contact": "Kontakt",
      "blog": "Blog"
    }
  },
  "it": {
    "home": "Dalle dune del Sahara ai vicoli blu di Sidi Bou Saïd",
    "heroText": "Da soli o in gruppo, ritiro in hotel, cancellazione gratuita fino a 24 ore prima. Si paga sul posto.",
    "excursions": "Escursioni private in Tunisia",
    "transfers": "Trasferimenti privati",
    "transfersText": "Trasferimenti da aeroporto, hotel e tra città a prezzo fisso per veicolo.",
    "custom": "Viaggio su misura",
    "contact": "Contattaci",
    "faq": "Domande frequenti",
    "blog": "Blog",
    "nav": {
      "home": "Home",
      "excursions": "Escursioni",
      "transfers": "Trasferimenti",
      "custom": "Su misura",
      "faq": "FAQ",
      "contact": "Contatti",
      "blog": "Blog"
    }
  },
  "es": {
    "home": "De las dunas del Sáhara a las calles azules de Sidi Bou Saïd",
    "heroText": "Solo o en grupo, recogida en el hotel, cancelación gratuita hasta 24 h antes. Pagas en destino.",
    "excursions": "Excursiones privadas en Túnez",
    "transfers": "Traslados privados",
    "transfersText": "Traslados desde el aeropuerto, el hotel y entre ciudades a precio fijo por vehículo.",
    "custom": "Viaje a medida",
    "contact": "Contáctanos",
    "faq": "Preguntas frecuentes",
    "blog": "Blog",
    "nav": {
      "home": "Inicio",
      "excursions": "Excursiones",
      "transfers": "Traslados",
      "custom": "A medida",
      "faq": "Preguntas",
      "contact": "Contacto",
      "blog": "Blog"
    }
  }
};

const BRAND = 'JS Travel Tunisia';
const SUB = { excursions: 'excursions', transfers: 'transfers', blog: 'blog', legal: 'legal' };
const PRIVATE = ['cart', 'checkout', 'booking'];

export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const strip = (html) => String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const cut = (s, n) => (s.length > n ? `${s.slice(0, n - 1).replace(/\s+\S*$/, '')}…` : s);
const page = (l, key, ...rest) => '/' + [l, PATHS[l][key], ...rest].filter(Boolean).join('/');
const title = (t) => (t.includes('JS Travel') ? t : `${t} | ${BRAND}`);

/** Langue préférée d'après l'en-tête Accept-Language (sinon l'anglais, langue par défaut x-default) */
export function preferredLang(header = '') {
  const tags = String(header).split(',').map((p) => { const [tag, q] = p.trim().split(';q='); return { l: tag.slice(0, 2).toLowerCase(), q: q ? +q : 1 }; })
    .filter((x) => x.l).sort((a, b) => b.q - a.q);
  return tags.find((x) => LANGS.includes(x.l))?.l || 'en';
}

/**
 * Adresse → page du site. Renvoie :
 *  { lang, key, slug? }  page connue ; key = home | excursions | transfers | custom | contact | faq | blog | legal | cart | …
 *  { redirect }          adresse sans langue (« / », « /contact ») ou segment d'une autre langue
 *  { lang, key: 'notFound' }
 */
export function resolvePage(pathname, acceptLanguage = '') {
  const parts = decodeURIComponent(pathname).split('/').filter(Boolean);
  const [first, seg, ...rest] = parts;
  const keyOf = (l, s) => Object.keys(PATHS[l]).find((k) => PATHS[l][k] === s);
  if (!first) return { redirect: `/${preferredLang(acceptLanguage)}` };
  if (!LANGS.includes(first)) {
    // Ancienne adresse sans langue (ex. /contact, /excursions/carthage) : vers la même page dans la langue du visiteur
    const l = preferredLang(acceptLanguage);
    const k = LANGS.map((x) => keyOf(x, first)).find(Boolean);
    if (k) return { redirect: page(l, k, ...[seg, ...rest].filter(Boolean)) };
    return { lang: l, key: 'notFound' };
  }
  const lang = first;
  if (!seg) return { lang, key: 'home' };
  let key = keyOf(lang, seg);
  if (!key) {
    // Segment d'une autre langue (ex. /fr/transfers) : vers le segment traduit (/fr/transferts)
    const other = LANGS.map((x) => keyOf(x, seg)).find(Boolean);
    if (other) return { redirect: page(lang, other, ...rest), permanent: true };
    return { lang, key: 'notFound' };
  }
  if (rest.length > 1 || (rest.length === 1 && !SUB[key] && !(key === 'booking'))) return { lang, key: 'notFound' };
  return { lang, key, slug: rest[0] };
}

/** Balises et contenu d'une page (lit la base pour les excursions, trajets et articles) */
export async function pageMeta({ lang, key, slug }) {
  const T = PAGE_TEXT[lang];
  const s = await getSettings().catch(() => ({}));
  const home = s.seoHome?.[lang] || {};
  const defaultDesc = home.metaDescription || T.heroText;
  const all = (k) => Object.fromEntries(LANGS.map((l) => [l, page(l, k)]));
  const meta = { status: 200, lang, description: defaultDesc, alternates: null, noindex: false, links: [] };
  const nav = ['excursions', 'transfers', 'custom', 'faq', 'contact'].map((k) => ({ href: page(lang, k), text: T.nav[k] }));

  if (PRIVATE.includes(key)) return { ...meta, title: title(BRAND), h1: BRAND, noindex: true, canonical: null };
  if (key === 'notFound') return { ...meta, status: 404, title: title('404'), h1: '404', noindex: true, canonical: null };

  if (key === 'home') {
    const list = await Excursion.find({ published: true, publishedLangs: lang }).select('slug title').sort({ position: 1 }).limit(30).lean().catch(() => []);
    return { ...meta, title: home.metaTitle || `${BRAND} — ${T.excursions}`, h1: T.home, text: T.heroText, canonical: `/${lang}`, alternates: Object.fromEntries(LANGS.map((l) => [l, `/${l}`])),
      links: [...nav, ...list.filter((e) => e.slug?.[lang]).map((e) => ({ href: page(lang, 'excursions', e.slug[lang]), text: e.title?.[lang] || e.title?.en }))] };
  }
  if (key === 'excursions' && !slug) {
    const list = await Excursion.find({ published: true, publishedLangs: lang }).select('slug title summary').sort({ position: 1 }).lean().catch(() => []);
    return { ...meta, title: title(T.excursions), h1: T.excursions, canonical: page(lang, 'excursions'), alternates: all('excursions'),
      links: list.filter((e) => e.slug?.[lang]).map((e) => ({ href: page(lang, 'excursions', e.slug[lang]), text: e.title?.[lang] || e.title?.en })) };
  }
  if (key === 'excursions') {
    let e = await Excursion.findOne({ [`slug.${lang}`]: slug, published: true }).lean();
    if (!e) {
      // Ancien nom ou nom d'une autre langue : redirection vers la bonne adresse
      e = await Excursion.findOne({ published: true, $or: [{ 'slugHistory.slug': slug }, ...LANGS.map((l) => ({ [`slug.${l}`]: slug }))] }).lean();
      if (e?.slug?.[lang]) return { redirect: page(lang, 'excursions', e.slug[lang]), permanent: true };
      return pageMeta({ lang, key: 'notFound' });
    }
    const seo = e.seo?.[lang] || {};
    const langs = excursionLangs(e);
    return { ...meta, title: title(seo.metaTitle || e.title?.[lang] || e.title?.en), description: cut(seo.metaDescription || strip(e.summary?.[lang]) || defaultDesc, 300),
      h1: e.title?.[lang] || e.title?.en, text: cut(strip(e.description?.[lang] || e.summary?.[lang]), 600), image: e.images?.[0]?.url,
      canonical: page(lang, 'excursions', slug), alternates: Object.fromEntries(langs.map((l) => [l, page(l, 'excursions', e.slug[l])])),
      noindex: !langs.includes(lang), links: nav };
  }
  if (key === 'transfers' && slug) {
    const r = await TransferRoute.findOne({ [`slug.${lang}`]: slug, published: true }).lean().catch(() => null);
    if (!r) return pageMeta({ lang, key: 'notFound' });
    const seo = r.seo?.[lang] || {};
    return { ...meta, title: title(seo.metaTitle || r.title?.[lang] || T.transfers), description: cut(seo.metaDescription || strip(r.description?.[lang]) || T.transfersText, 300),
      h1: r.title?.[lang] || T.transfers, canonical: page(lang, 'transfers', slug), alternates: Object.fromEntries(routeLangs(r).map((l) => [l, page(l, 'transfers', r.slug[l])])), noindex: !routeLangs(r).includes(lang), links: nav };
  }
  if (key === 'blog' && slug) {
    const p = await Post.findOne({ [`slug.${lang}`]: slug, published: true }).lean().catch(() => null);
    if (!p) return pageMeta({ lang, key: 'notFound' });
    const seo = p.seo?.[lang] || {};
    return { ...meta, title: title(seo.metaTitle || p.title?.[lang] || T.blog), description: cut(seo.metaDescription || strip(p.excerpt?.[lang]) || defaultDesc, 300),
      h1: p.title?.[lang], text: cut(strip(p.body?.[lang]), 600), image: p.image, canonical: page(lang, 'blog', slug),
      alternates: Object.fromEntries(postLangs(p).map((l) => [l, page(l, 'blog', p.slug[l])])), noindex: !postLangs(p).includes(lang), links: nav };
  }
  if (key === 'legal') return { ...meta, title: title(BRAND), h1: BRAND, canonical: page(lang, 'legal', slug), links: nav };
  const heads = { transfers: [T.transfers, T.transfersText], custom: [T.custom], contact: [T.contact], faq: [T.faq], blog: [T.blog] };
  const [h, d] = heads[key] || [BRAND];
  return { ...meta, title: title(h), description: d || defaultDesc, h1: h, canonical: page(lang, key), alternates: all(key), links: nav };
}

/** Insère les balises et le contenu dans index.html */
export function renderHtml(template, m, origin = config.siteUrl) {
  const abs = (p) => (/^https?:/.test(p) ? p : `${origin}${p}`);
  const tags = [
    m.canonical && `<link rel="canonical" href="${esc(abs(m.canonical))}" data-rh="true">`,
    ...Object.entries(m.alternates || {}).map(([l, p]) => `<link rel="alternate" hreflang="${l}" href="${esc(abs(p))}" data-rh="true">`),
    m.alternates?.en && `<link rel="alternate" hreflang="x-default" href="${esc(abs(m.alternates.en))}" data-rh="true">`,
    m.noindex && '<meta name="robots" content="noindex" data-rh="true">',
    `<meta property="og:title" content="${esc(m.title)}" data-rh="true">`,
    `<meta property="og:description" content="${esc(m.description)}" data-rh="true">`,
    m.canonical && `<meta property="og:url" content="${esc(abs(m.canonical))}">`,
    m.image && `<meta property="og:image" content="${esc(abs(m.image))}" data-rh="true">`,
  ].filter(Boolean).join('\n  ');
  const body = `<main><h1>${esc(m.h1 || m.title)}</h1>${m.text || m.description ? `<p>${esc(m.text || m.description)}</p>` : ''}${m.links?.length ? `<nav><ul>${m.links.map((x) => `<li><a href="${esc(x.href)}">${esc(x.text)}</a></li>`).join('')}</ul></nav>` : ''}</main>`;
  return template
    .replace(/<html lang="[^"]*"/, `<html lang="${m.lang}"`)
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(m.title)}</title>`)
    .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(m.description)}" data-rh="true">`)
    .replace('</head>', `  ${tags}\n</head>`)
    .replace('<div id="root"></div>', `<div id="root">${body}</div>`);
}

/* ---------- Gabarit index.html (dossier publié par client/deploy.sh) ---------- */
const here = path.dirname(fileURLToPath(import.meta.url));
const CANDIDATES = [process.env.WEB_ROOT, '/var/www/js-travel', path.resolve(here, '../../../client/dist')].filter(Boolean).map((d) => path.join(d, 'index.html'));
let cache = { file: null, mtime: 0, html: '' };
export function template() {
  const file = CANDIDATES.find((f) => fs.existsSync(f));
  if (!file) return null;
  const mtime = fs.statSync(file).mtimeMs;
  if (cache.file !== file || cache.mtime !== mtime) cache = { file, mtime, html: fs.readFileSync(file, 'utf8') };
  return cache.html;
}

/**
 * Middleware Express : pages HTML du site (tout sauf /api et /uploads).
 * Nginx envoie ici les adresses qui ne sont pas des fichiers (voir deploy/nginx-js-travel.conf).
 */
export async function renderPage(req, res, next) {
  if (!['GET', 'HEAD'].includes(req.method) || /^\/(api|uploads)\//.test(req.path)) return next();
  const tpl = template();
  if (!tpl) return next();
  res.set('Cache-Control', 'no-cache');
  if (req.path.startsWith('/admin')) return res.set('X-Robots-Tag', 'noindex').type('html').send(tpl);
  try {
    const qs = req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '';
    // Une seule adresse par page : « /fr/excursions/ » → « /fr/excursions » (même forme que le sitemap et les canonical)
    if (req.path.length > 1 && req.path.endsWith('/')) return res.redirect(301, req.path.replace(/\/+$/, '') + qs);
    const r = resolvePage(req.path, req.get('accept-language'));
    if (r.redirect) {
      res.set('Vary', 'Accept-Language');
      return res.redirect(r.permanent ? 301 : 302, r.redirect + qs);
    }
    const m = await pageMeta(r);
    if (m.redirect) return res.redirect(301, m.redirect + qs);
    if (m.status === 404) {
      // Redirections 301 saisies dans l'admin (anciennes adresses)
      const x = await Redirect.findOne({ from: req.path.replace(/\/$/, '') }).lean().catch(() => null);
      if (x?.to) return res.redirect(301, x.to);
    }
    return res.status(m.status).type('html').send(renderHtml(tpl, m));
  } catch (e) {
    console.error('[prerender]', e.message);
    return res.type('html').send(tpl);
  }
}
