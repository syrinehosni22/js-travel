import nodemailer from 'nodemailer';
import { formatMoney } from '../lib/pricing.js';
import { config } from '../config.js';
import { t } from './i18n.js';
import { voucherPdf } from './voucher.js';
import { getSettings } from './settings.js';
import { driversFor, staffLine } from './drivers.js';
import { logHistory, sendResult } from './history.js';

const transport = config.smtp.host
  ? nodemailer.createTransport({
    host: config.smtp.host, port: config.smtp.port,
    secure: config.smtp.port === 465,   // 465 = SSL direct ; 587 = STARTTLS
    auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
  })
  : null;

/** Ce qui est configuré sur le serveur (sans aucun secret) — écran Paramètres de l'admin */
export function notificationStatus() {
  return {
    smtp: !!transport, smtpHost: config.smtp.host || null, siteUrl: config.siteUrl, siteUrlProblem: siteUrlProblem(), mailFrom: config.smtp.from, teamEmail: config.teamEmail || null,   // complété par la route avec l'adresse des Paramètres
    whatsappCloud: !!(config.whatsapp.token && config.whatsapp.phoneId),
    adminTemplate: config.whatsapp.template || null, clientTemplate: config.whatsapp.clientTemplate || null,
  };
}

/**
 * E-mail(s) de l'équipe, dans l'ordre : Admin → Paramètres → Notifications, TEAM_EMAIL du serveur,
 * l'e-mail de contact du site, puis l'adresse d'envoi (MAIL_FROM, ex. booking@jstraveltrip.com).
 */
export async function teamEmail() {
  const s = await getSettings();
  const valid = (v) => String(v || '').split(/[,;\s]+/).map((x) => x.trim().replace(/^<|>$/g, '')).filter((x) => /^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$/.test(x));
  const from = /<([^>]+)>/.exec(config.smtp.from || '')?.[1] || config.smtp.from;
  for (const src of [s.notifications?.adminEmail, config.teamEmail, s.contact?.email, from]) {
    const list = valid(src).filter((x) => !/@example\.(com|org)$/i.test(x));
    if (list.length) return list.join(', ');
  }
  return null;
}

/** Version texte d'un e-mail HTML : les filtres anti-spam pénalisent les e-mails sans partie texte */
export function htmlToText(html) {
  return String(html || '')
    .replace(/<a [^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/gis, (_m, href, label) => `${label.replace(/<[^>]+>/g, '').trim()} : ${href}`)
    .replace(/<\/(p|h1|h2|h3|tr|div|table)>|<br\s*\/?>/gi, '\n')
    .replace(/<\/td>/gi, '  ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .split('\n').map((l) => l.replace(/[ \t]+/g, ' ').trim()).filter((l, i, a) => l || (a[i - 1] && a[i - 1].trim()))
    .join('\n').trim();
}

/** Adresse du site suspecte pour les filtres anti-spam (IP, localhost, http) */
export function siteUrlProblem(url = config.siteUrl) {
  if (/localhost|127\.0\.0\.1/.test(url)) return 'localhost';
  if (/^https?:\/\/\d+\.\d+\.\d+\.\d+/.test(url)) return 'ip';
  if (!/^https:\/\//.test(url)) return 'http';
  return null;
}

/** E-mail ; sans SMTP configuré, il est seulement affiché dans la console. Renvoie { ok, error }. */
export async function sendMail({ to, subject, html, attachments }) {
  if (!to) return { ok: false, error: 'Aucun destinataire' };
  if (!transport) { console.log(`[mail → ${to}] ${subject}`); return { ok: false, error: 'SMTP non configuré (SMTP_HOST vide dans server/.env)' }; }
  try {
    const s = await getSettings().catch(() => ({}));
    const replyTo = s.contact?.email || undefined;
    await transport.sendMail({ from: config.smtp.from, to, replyTo, subject, html, text: htmlToText(html), attachments });
    return { ok: true };
  }
  catch (e) { console.error('[mail] échec', e.message); return { ok: false, error: e.message }; }
}

/** Appel à l'API WhatsApp Cloud ; renvoie { ok, error } avec la raison donnée par Meta */
async function postWhatsApp(body) {
  const r = await fetch(`https://graph.facebook.com/v20.0/${config.whatsapp.phoneId}/messages`, {
    method: 'POST', headers: { Authorization: `Bearer ${config.whatsapp.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (r.ok) return { ok: true };
  const err = await r.json().then((j) => j?.error?.error_data?.details || j?.error?.message, () => null);
  return { ok: false, error: `HTTP ${r.status}${err ? ` : ${err}` : ''}` };
}

/**
 * WhatsApp à un client ou un chauffeur. Avec WHATSAPP_CLIENT_TEMPLATE, le message part dans le modèle
 * approuvé, dans la langue du client ; sinon en texte libre (accepté par Meta seulement dans les 24 h
 * qui suivent un message de ce numéro). Sans jeton, le message est journalisé.
 */
export async function sendWhatsApp(to, text, { lang = 'fr' } = {}) {
  if (!to) return { ok: false, error: 'Aucun numéro' };
  const phone = intlPhone(to);
  if (!phone) return { ok: false, error: `Numéro invalide : ${to}` };
  if (!config.whatsapp.token) { console.log(`[whatsapp → ${phone}] ${text}`); return { ok: false, error: 'WhatsApp non configuré (WHATSAPP_TOKEN vide dans server/.env)' }; }
  try {
    return await postWhatsApp(whatsappPayload(phone, text, { template: config.whatsapp.clientTemplate, templateLang: lang }));
  } catch (e) { console.error('[whatsapp] échec', e.message); return { ok: false, error: e.message }; }
}

/**
 * Numéro au format international sans « + » : « +216 24 500 358 », « 0021624500358 » et
 * « 24 500 358 » (numéro tunisien à 8 chiffres) donnent tous 21624500358.
 */
export function intlPhone(raw) {
  let d = String(raw || '').replace(/[^\d]/g, '').replace(/^00/, '');
  if (d.length === 8) d = `216${d}`;
  return d.length >= 10 ? d : null;
}

/**
 * Corps de l'appel à l'API WhatsApp Cloud. Avec un modèle approuvé (ex. « nouvelle_reservation »),
 * le texte devient la variable {{1}} : Meta refuse les retours à la ligne dans une variable,
 * ils sont remplacés par « · ».
 */
export function whatsappPayload(phone, text, { template, templateLang = 'fr' } = {}) {
  if (!template) return { messaging_product: 'whatsapp', to: phone, type: 'text', text: { body: text } };
  const flat = String(text).split(/\n+/).map((l) => l.trim()).filter(Boolean).join(' · ').replace(/\s{2,}/g, ' ').slice(0, 1000);
  return {
    messaging_product: 'whatsapp', to: phone, type: 'template',
    template: { name: template, language: { code: templateLang }, components: [{ type: 'body', parameters: [{ type: 'text', text: flat }] }] },
  };
}

/**
 * Message WhatsApp à l'équipe (numéros réglés dans Admin → Paramètres, sinon TEAM_WHATSAPP du .env).
 * Envoi par l'API WhatsApp Business si elle est configurée, sinon par CallMeBot si une clé est saisie.
 * Renvoie [{ phone, ok, via, error }].
 */
export async function notifyAdminWhatsApp(text) {
  const s = await getSettings();
  const n = s.notifications || {};
  // Numéros : Alertes WhatsApp (Paramètres), sinon TEAM_WHATSAPP du serveur, sinon le WhatsApp de contact du site
  const phones = [...new Set(String(n.adminWhatsapp || config.whatsapp.team || s.contact?.whatsapp || '').split(/[,;]+/).map(intlPhone).filter(Boolean))];
  const out = [];
  for (const phone of phones) {
    try {
      if (config.whatsapp.token) {
        // En cas de refus, Meta explique la raison (token expiré, modèle non approuvé, numéro non autorisé…)
        out.push({ phone, via: 'whatsapp-business', ...(await postWhatsApp(whatsappPayload(phone, text, config.whatsapp))) });
      } else if (n.callmebotKey) {
        const url = `https://api.callmebot.com/whatsapp.php?phone=%2B${phone}&text=${encodeURIComponent(text)}&apikey=${encodeURIComponent(n.callmebotKey)}`;
        const r = await fetch(url);
        const body = await r.text();
        // CallMeBot répond « Message queued » en cas de succès
        const ok = r.ok && (/queued|message sent/i.test(body) || !/error|invalid|wrong/i.test(body));
        out.push({ phone, ok, via: 'callmebot', error: ok ? undefined : body.replace(/<[^>]+>/g, ' ').trim().slice(0, 160) });
      } else {
        console.log(`[whatsapp équipe → ${phone}] ${text}`);
        out.push({ phone, ok: false, via: 'none', error: 'Aucun service d’envoi configuré' });
      }
    } catch (e) {
      console.error('[whatsapp équipe] échec', e.message);
      out.push({ phone, ok: false, via: config.whatsapp.token ? 'whatsapp-business' : 'callmebot', error: e.message });
    }
  }
  return out;
}

/** Texte d'une réservation (alerte équipe et bouton « Envoyer via WhatsApp » de l'admin) */
export function bookingText(b, drivers = new Map()) {
  const c = b.customer || {};
  const p = (x) => [x?.adult && `${x.adult} ad.`, x?.child && `${x.child} enf.`, x?.infant && `${x.infant} petit(s) enf.`].filter(Boolean).join(' + ');
  const extras = (i) => (i.lines || []).filter((l) => ['option', 'guide', 'cityTransfer'].includes(l.key))
    .map((l) => (l.key === 'guide' ? 'guide' : l.key === 'cityTransfer' ? `déplacement depuis ${l.label}` : l.label)).join(', ');
  const items = (b.items || []).map((i) => {
    const staff = staffLine(i, drivers, 'fr');
    return `• ${i.title} — ${i.date || ''}${i.time ? ` ${i.time}` : ''} — ${p(i.participants)}${extras(i) ? ` — ${extras(i)}` : ''} — ${formatMoney(i.totalEur || 0, 'EUR', 'fr')}${staff ? `\n  ${staff}` : ''}`;
  }).join('\n');
  return [
    `Nouvelle réservation ${b.ref}`,
    `Client : ${c.name || ''} · ${c.phone || ''}${c.nationality ? ` · ${c.nationality}` : ''}`,
    (c.hotel || c.city) && `Hôtel : ${[c.hotel, c.city].filter(Boolean).join(', ')}${c.room ? ` (ch. ${c.room})` : ''}`,
    items,
    `Total : ${formatMoney(b.totalEur || 0, 'EUR', 'fr')} TTC (à régler sur place)`,
    c.notes && `Remarques : ${c.notes}`,
  ].filter(Boolean).join('\n');
}

const manageUrl = (b) => `${config.siteUrl}/${b.lang}/booking/${b.ref}?token=${b.token}`;

function layout(title, body) {
  // Document HTML complet (doctype, langue, titre) : un fragment seul fait monter le score anti-spam
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title></head><body style="margin:0;padding:16px;background:#ffffff"><div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#14213D;background:#F6F1E7;padding:12px;border-radius:14px">
  <div style="background:#14213D;color:#fff;padding:20px 24px;border-radius:12px 12px 0 0;border-bottom:3px solid #C9A227"><div style="font-family:Georgia,serif;font-size:22px;font-weight:bold">JS Travel <span style="color:#C9A227;font-family:Arial,sans-serif;font-size:11px;letter-spacing:4px;font-weight:normal">TUNISIA</span></div><h1 style="margin:8px 0 0;font-size:18px;font-weight:normal">${title}</h1></div>
  <div style="background:#fff;border:1px solid #E7E1D3;border-top:0;padding:24px;border-radius:0 0 12px 12px">${body}<p style="margin:24px 0 0;font-size:12px;color:#666">JS Travel Tunisia · <a href="${config.siteUrl}" style="color:#666">${config.siteUrl.replace(/^https?:\/\//, '')}</a></p></div></div></body></html>`;
}

function summary(b, drivers = new Map()) {
  const L = b.lang;
  const drv = (i) => { const line = staffLine(i, drivers, L); return line ? `<br><small><b>${line}</b></small>` : ''; };
  // Remise accordée par l'agence : prix d'origine barré + pourcentage
  const disc = (i) => { const d = (i.lines || []).find((l) => l.key === 'adminDiscount' && l.amount < 0); return d && i.basePriceEur ? `<br><small>${t(L, 'discount')} −${Math.round((d.rate || 0) * 100)} % (<s>${formatMoney(i.basePriceEur, 'EUR', L)}</s>)</small>` : ''; };
  const extras = (i) => (i.lines || []).filter((l) => ['option', 'guide', 'cityTransfer'].includes(l.key))
    .map((l) => (l.key === 'guide' ? t(L, 'guide') : l.key === 'cityTransfer' ? `${t(L, 'transferFrom')} ${l.label}` : `${l.label}${l.qty > 1 ? ` × ${l.qty}` : ''}`)).join(', ');
  const rows = b.items.map((i) => `<tr><td style="padding:6px 0">${i.title}<br><small>${i.date} ${i.time || ''}</small>${extras(i) ? `<br><small>${t(L, 'extras')} : ${extras(i)}</small>` : ''}${disc(i)}${drv(i)}</td><td style="text-align:right">${formatMoney(i.totalEur, 'EUR', L)}</td></tr>`).join('');
  return `<table style="width:100%;border-collapse:collapse">${rows}<tr><td style="padding-top:10px;font-weight:bold">${t(L, 'total')}</td><td style="text-align:right;font-weight:bold">${formatMoney(b.totalEur, 'EUR', L)} ${t(L, 'ttc')}</td></tr></table>`;
}

/** Types d'événements qui envoient chacun leur propre e-mail à l'équipe */
export const TEAM_EVENTS = ['clientUpdate', 'clientCancel', 'teamUpdate', 'deleted', 'contact', 'review', 'waitlist'];

const escHtml = (x) => String(x ?? '').replace(/[<>&]/g, (ch) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[ch]);
/** Heure de Tunis, ajoutée à l'objet : chaque e-mail a un objet différent et Gmail ne les regroupe pas */
const stamp = () => new Date().toLocaleString('fr-FR', { timeZone: 'Africa/Tunis', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

/**
 * Un e-mail séparé à l'équipe pour un événement (`kind` ∈ TEAM_EVENTS).
 * Désactivable type par type dans Admin → Paramètres. Renvoie { ok, error, to } ou null si désactivé.
 */
export async function teamEventEmail(kind, { subject, title, lines = [], html = '', booking } = {}) {
  const s = await getSettings();
  const n = s.notifications || {};
  if (n.teamByEmail === false || n.emailEvents?.[kind] === false) return null;
  const to = await teamEmail();
  const list = lines.filter(Boolean).map((x) => `<li>${escHtml(x)}</li>`).join('');
  const link = booking ? `<p><a href="${config.siteUrl}/admin/bookings?open=${booking._id}">Ouvrir la réservation ${escHtml(booking.ref)} dans l'admin</a></p>` : '';
  const r = await sendMail({ to, subject: `${subject} · ${stamp()}`, html: layout(title || subject, `${list ? `<ul>${list}</ul>` : ''}${html}${link}`) })
    .catch((e) => ({ ok: false, error: e.message }));
  return { ...r, to };
}

/** E-mail équipe pour un événement de réservation, avec le résultat noté dans l'historique */
export async function notifyTeamBooking(kind, b, { subject, by, lines = [] }) {
  const c = b.customer || {};
  const r = await teamEventEmail(kind, {
    subject: `${subject} ${b.ref} · ${c.name || ''}`, title: `${subject} ${b.ref}`, booking: b,
    lines: [`Client : ${c.name || '—'}${c.phone ? ` · ${c.phone}` : ''}${c.email ? ` · ${c.email}` : ''}`, by && `Par : ${by}`, ...lines],
  });
  if (r) await logHistory(b._id, { by: 'système', action: 'e-mail équipe', note: sendResult(subject, r) });
  return r;
}

export async function notifyBookingCreated(b) {
  const L = b.lang;
  const s = await getSettings();
  const confirmed = b.status === 'confirmed';
  const pdf = confirmed ? await voucherPdf(b, { contact: s.contact }).catch(() => null) : null;
  const drivers = await driversFor(b).catch(() => new Map());
  // Chaque envoi est indépendant : un échec (client sans e-mail, WhatsApp non configuré…) n'empêche pas les autres
  const safe = (p) => p.catch((e) => console.error('[notification]', e.message));
  // Équipe d'abord : e-mail avec tout le détail + lien vers l'admin (§7.3)
  const adminUrl = `${config.siteUrl}/admin/bookings?ref=${b.ref}`;
  const c = b.customer || {};
  const esc = (x) => String(x ?? '').replace(/[<>&]/g, (ch) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[ch]);
  const info = [
    ['Client', c.name], ['Téléphone', c.phone], ['E-mail', c.email], ['Nationalité', c.nationality],
    ['Hôtel', [c.hotel, c.city].filter(Boolean).join(', ') + (c.room ? ` (ch. ${c.room})` : '')], ['Remarques', c.notes],
  ].filter(([, v]) => v).map(([k, v]) => `<tr><td style="color:#666;padding:2px 12px 2px 0">${k}</td><td><b>${esc(v)}</b></td></tr>`).join('');
  const n = s.notifications || {};
  const log = [];
  // E-mail à l'équipe à chaque nouvelle réservation (décochable dans Admin → Paramètres)
  if (n.teamByEmail !== false) {
    const to = await teamEmail();
    const r = await safe(sendMail({
      to,
      subject: `Nouvelle réservation ${b.ref} · ${c.name || ''} · ${formatMoney(b.totalEur, 'EUR', 'fr')}`,
      html: layout(`Nouvelle réservation ${b.ref}`, `<table>${info}</table>${summary({ ...(b.toObject?.() ?? b), lang: 'fr' })}<p><a href="${adminUrl}">Ouvrir la réservation dans l'admin</a></p>`),
    }));
    log.push(sendResult('E-mail équipe', { ...r, to }));
  } else log.push('E-mail équipe : désactivé dans Paramètres');
  if (n.teamByWhatsapp !== false) log.push(sendResult('WhatsApp équipe', await safe(notifyAdminWhatsApp(`${bookingText(b)}\nAdmin : ${adminUrl}`))));
  // Client : e-mail de confirmation (avec voucher si confirmée) + WhatsApp
  const clientMail = await safe(sendMail({
    to: c.email,
    subject: `${confirmed ? t(L, 'confirmed') : t(L, 'received')} · ${b.ref}`,
    html: layout(confirmed ? t(L, 'confirmed') : t(L, 'received'),
      `<p>${t(L, 'hello')} ${c.name},</p>${confirmed ? '' : `<p>${t(L, 'pending')}</p>`}
       <p><b>${t(L, 'ref')} :</b> ${b.ref}</p>${summary(b, drivers)}<p>${t(L, 'payOnSite')}</p>
       <p><a href="${manageUrl(b)}">${t(L, 'manage')}</a></p>`),
    attachments: pdf ? [{ filename: `${b.ref}.pdf`, content: pdf }] : undefined,
  }));
  log.push(sendResult('E-mail client', { ...clientMail, to: c.email }));
  log.push(sendResult('WhatsApp client', await safe(sendWhatsApp(c.phone, `${confirmed ? t(L, 'confirmed') : t(L, 'received')} · ${b.ref}\n${t(L, 'total')} : ${formatMoney(b.totalEur, 'EUR', L)} ${t(L, 'ttc')}\n${manageUrl(b)}`, { lang: L }))));
  await logHistory(b._id, { by: 'système', action: 'notifications envoyées', note: log.join(' · ') });
}

export async function notifyStatus(b, kind, { log = true } = {}) {
  const L = b.lang;
  const s = await getSettings();
  const titles = { confirmed: t(L, 'confirmed'), cancelled: t(L, 'cancelled'), reminder: t(L, 'reminder') };
  if (!titles[kind]) return;
  const pdf = ['confirmed', 'reminder'].includes(kind) ? await voucherPdf(b, { contact: s.contact }).catch(() => null) : null;
  // Chauffeur choisi : son nom, son téléphone et son véhicule figurent dans la confirmation et le rappel
  const drivers = kind === 'cancelled' ? new Map() : await driversFor(b);
  const driverText = [...new Set((b.items || []).map((i) => staffLine(i, drivers, L)).filter(Boolean))].join('\n');
  const mail = await sendMail({
    to: b.customer.email, subject: `${titles[kind]} · ${b.ref}`,
    html: layout(titles[kind], `<p>${t(L, 'hello')} ${b.customer.name},</p><p><b>${t(L, 'ref')} :</b> ${b.ref}</p>${summary(b, drivers)}<p><a href="${manageUrl(b)}">${t(L, 'manage')}</a></p>`),
    attachments: pdf ? [{ filename: `${b.ref}.pdf`, content: pdf }] : undefined,
  });
  const wa = await sendWhatsApp(b.customer.phone, `${titles[kind]} · ${b.ref}${driverText ? `\n${driverText}` : ''}\n${manageUrl(b)}`, { lang: L });
  const names = { confirmed: 'confirmation', cancelled: 'annulation', reminder: 'rappel' };
  if (log) await logHistory(b._id, { by: 'système', action: `${names[kind]} envoyée au client`, note: [sendResult('E-mail', { ...mail, to: b.customer.email }), sendResult('WhatsApp', wa)].join(' · ') });
  return { mail, whatsapp: wa, drivers: [...drivers.keys()].filter((k) => !k.startsWith('v:')).length };
}

export async function requestReview(b) {
  const L = b.lang;
  const s = await getSettings();
  const links = [s.social?.tripadvisor && `<a href="${s.social.tripadvisor}">Tripadvisor</a>`, s.social?.googleReviews && `<a href="${s.social.googleReviews}">Google</a>`].filter(Boolean).join(' · ');
  await sendMail({ to: b.customer.email, subject: t(L, 'review'), html: layout(t(L, 'review'), `<p>${t(L, 'hello')} ${b.customer.name},</p><p>${t(L, 'reviewAsk')}</p><p>${links}</p><p>${t(L, 'thanks')}</p>`) });
  await sendWhatsApp(b.customer.phone, `${t(L, 'reviewAsk')} ${s.social?.googleReviews || s.social?.tripadvisor || ''}`, { lang: L });
}

/** Feuille de route quotidienne du chauffeur (§7.3) */
/** Texte de la feuille de route d'un chauffeur pour une date */
export function roadmapText(driver, date, items) {
  const lines = items.map((i) => `• ${i.time || '--:--'} · ${i.title} · ${i.customer || ''}${i.pax ? ` (${i.pax} pers.)` : ''} · ${i.hotel || i.transfer?.from || ''}${i.transfer?.to ? ` → ${i.transfer.to}` : ''}${i.phone ? ` · ${i.phone}` : ''}${i.vehicle ? ` · véhicule : ${i.vehicle}` : ''}`).join('\n');
  return `Feuille de route ${date} — ${driver.name || ''}\n${lines || 'Aucune prestation'}`;
}

/** Envoie la feuille de route par WhatsApp ; renvoie { ok, error } */
export async function sendDriverRoadmap(driver, items, date = '') {
  return sendWhatsApp(driver.phone, roadmapText(driver, date, items), { lang: 'fr' });
}
