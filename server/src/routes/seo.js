import { Router } from 'express';
import { Excursion, Post, TransferRoute, Redirect } from '../models/index.js';
import { LANGS, config } from '../config.js';
import { PATHS } from '../lib/paths.js';
import { excursionLangs, postLangs, routeLangs } from '../services/indexable.js';

/** sitemap.xml multilingue avec hreflang, robots.txt et redirections 301 (§6, §8.1) */
const r = Router();
const PAGES = ['excursions', 'transfers', 'custom', 'blog', 'faq', 'contact'];
/** Adresse d'une page dans une langue, avec les segments traduits du site (ex. /fr/transferts) */
const page = (l, key, ...rest) => '/' + [l, PATHS[l][key], ...rest].filter(Boolean).join('/');

function urlEntry(paths, lastmod) {
  // paths : { en: '/en/...', fr: '/fr/...' }
  const alternates = Object.entries(paths).map(([l, p]) => `<xhtml:link rel="alternate" hreflang="${l}" href="${config.siteUrl}${p}"/>`).join('')
    + (paths.en ? `<xhtml:link rel="alternate" hreflang="x-default" href="${config.siteUrl}${paths.en}"/>` : '');
  return Object.values(paths).map((p) => `<url><loc>${config.siteUrl}${p}</loc>${lastmod ? `<lastmod>${new Date(lastmod).toISOString().slice(0, 10)}</lastmod>` : ''}${alternates}</url>`).join('');
}

r.get('/sitemap.xml', async (_req, res) => {
  const [excursions, posts, routes] = await Promise.all([
    Excursion.find({ published: true }).select('slug publishedLangs updatedAt seo title summary description').lean(),
    Post.find({ published: true }).select('slug updatedAt title body excerpt').lean(),
    TransferRoute.find({ published: true }).select('slug updatedAt title').lean(),
  ]);
  let xml = '';
  // Accueil sans slash final : même adresse que le canonical (/fr et non /fr/)
  xml += urlEntry(Object.fromEntries(LANGS.map((l) => [l, `/${l}`])));
  for (const p of PAGES) xml += urlEntry(Object.fromEntries(LANGS.map((l) => [l, page(l, p)])));
  for (const e of excursions) {
    // Seulement les langues vraiment traduites (sinon doublon de la version anglaise)
    const langs = excursionLangs(e);
    if (langs.length) xml += urlEntry(Object.fromEntries(langs.map((l) => [l, page(l, 'excursions', e.slug[l])])), e.updatedAt);
  }
  for (const p of posts) { const ls = postLangs(p); if (ls.length) xml += urlEntry(Object.fromEntries(ls.map((l) => [l, page(l, 'blog', p.slug[l])])), p.updatedAt); }
  for (const t of routes) { const ls = routeLangs(t); if (ls.length) xml += urlEntry(Object.fromEntries(ls.map((l) => [l, page(l, 'transfers', t.slug[l])])), t.updatedAt); }
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${xml}</urlset>`);
});

r.get('/robots.txt', (_req, res) => {
  // /api/ reste ouvert : Google doit pouvoir lire les données (excursions, articles…) pour afficher les pages.
  // Bloquer /api/ lui montrait des pages vides (soft 404, doublons, « explorée, non indexée »).
  res.type('text/plain').send(`User-agent: *\nDisallow: /admin\nDisallow: /api/admin/\nSitemap: ${config.siteUrl}/sitemap.xml\n`);
});

/** Pour le front séparé : la page « introuvable » demande si l'adresse a été déplacée */
r.get('/api/redirect', async (req, res) => {
  const from = String(req.query.path || '').replace(/\/$/, '');
  const x = from ? await Redirect.findOne({ from }).lean() : null;
  res.json({ to: x?.to || null });
});

/** Redirections 301 enregistrées lors des changements de slug */
r.use(async (req, res, next) => {
  if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/uploads') || /\.[a-z0-9]+$/i.test(req.path)) return next();
  const x = await Redirect.findOne({ from: req.path.replace(/\/$/, '') }).lean();
  if (x) return res.redirect(301, x.to);
  next();
});

export default r;
