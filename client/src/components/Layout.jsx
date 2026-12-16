import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useApp } from '../context.jsx';
import { LANGS, PATHS, path, langName } from '../i18n.js';
import { Icon, Logo, BRAND, WhatsAppIcon } from './ui.jsx';
import { PHOTOS } from '../images.js';
import { waLink } from '../whatsapp.js';
import { telHref, mailHref } from '../lib/contact.js';
import { SiteReviewDialog, openSiteReview } from './SiteReviews.jsx';
import { SOCIAL_NAMES } from '../social.js';
import { setConsent, getConsent, listenWhatsAppClicks } from '../lib/metaTrack.js';
import { alternateFor, rememberLangChoice, hasLangChoice, browserLang } from '../lib/alternates.js';

function Header() {
  const { t } = useTranslation();
  const { lang, currency, setCurrency, cart } = useApp();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  const nav = useNavigate();
  useEffect(() => setOpen(false), [loc.pathname]);

  /**
   * Change de langue sans redirection : on va directement à l'adresse de la page dans la langue choisie
   * (slug traduit de l'excursion, du trajet ou de l'article). Page non traduite : la rubrique dans cette langue.
   */
  function switchLang(next) {
    if (next === lang) return;
    rememberLangChoice(next);
    nav(langTarget(loc, next));
  }

  const links = [['', 'home'], ['excursions', 'excursions'], ['transfers', 'transfers'], ['custom', 'custom'], ['blog', 'blog'], ['faq', 'faq'], ['contact', 'contact']];
  return (
    <header className="header">
      <div className="container header__inner">
        <Link to={`/${lang}`} className="logo" aria-label="JS Travel Tunisia"><Logo /></Link>
        <nav className={`nav${open ? ' is-open' : ''}`} id="nav" aria-label={t('nav.menu')}>
          <ul>
            {links.map(([key, label]) => (
              <li key={label}><NavLink end={!key} to={key ? path(lang, key) : `/${lang}`}>{t(`nav.${label}`)}</NavLink></li>
            ))}
            <li className="nav__prefs">
              <label>{t('common.language')}
                <select className="lang-select" value={lang} onChange={(e) => switchLang(e.target.value)}>
                  {LANGS.map((l) => <option key={l} value={l}>{langName(l, l)}</option>)}
                </select>
              </label>
              <label>{t('common.currency')}
                <select className="lang-select" value={currency} onChange={(e) => setCurrency(e.target.value)}>
                  <option value="EUR">€ EUR</option><option value="USD">$ USD</option><option value="GBP">£ GBP</option><option value="CAD">$ CAD</option><option value="TND">DT TND</option>
                </select>
              </label>
            </li>
          </ul>
        </nav>
        <div className="header__actions">
          <label className="visually-hidden desk-only" htmlFor="lang">{t('common.language')}</label>
          <select id="lang" className="lang-select desk-only" value={lang} onChange={(e) => switchLang(e.target.value)}>
            {LANGS.map((l) => <option key={l} value={l} title={langName(l, l)}>{l.toUpperCase()}</option>)}
          </select>
          <label className="visually-hidden" htmlFor="cur">{t('common.currency')}</label>
          <select id="cur" className="lang-select desk-only" value={currency} onChange={(e) => setCurrency(e.target.value)}>
            <option value="EUR">€ EUR</option><option value="USD">$ USD</option><option value="GBP">£ GBP</option><option value="CAD">$ CAD</option><option value="TND">DT TND</option>
          </select>
          <Link to={path(lang, 'cart')} className="lang-select" style={{ display: 'flex', alignItems: 'center', gap: 6, textDecoration: 'none', color: 'inherit' }} aria-label={`${t('nav.cart')} (${cart.length})`}>
            <Icon name="bag" /> {cart.length > 0 && <span className="tag">{cart.length}</span>}
          </Link>
          <button className="menu-toggle" aria-controls="nav" aria-expanded={open} aria-label={open ? t('nav.closeMenu') : t('nav.menu')} onClick={() => setOpen(!open)}>
            <Icon name={open ? 'x' : 'menu'} />
          </button>
        </div>
      </div>
    </header>
  );
}

function Footer() {
  const { t } = useTranslation();
  const { lang, settings } = useApp();
  const c = settings?.contact || {};
  const s = settings?.social || {};
  // « Suivez-nous » : liens réglés dans Admin → Paramètres (sinon anciens champs Facebook, Instagram…)
  const follow = s.showFollow === false ? [] : (s.links?.length ? s.links : [['tripadvisor', 'Tripadvisor'], ['facebook', 'Facebook'], ['instagram', 'Instagram'], ['tiktok', 'TikTok']].map(([k, n]) => ({ name: n, url: s[k] })))
    .filter((x) => x.url && /^https?:\/\//i.test(x.url)).map((x) => ({ ...x, name: x.name || SOCIAL_NAMES[x.network] || 'Lien' }));
  const wa = waLink(c.whatsapp, t('hero.waText'));
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__cta">
          <strong>{t('footer.question')}</strong>
          <div>
            {wa && <a href={wa} className="btn btn--whatsapp" target="_blank" rel="noopener noreferrer"><WhatsAppIcon />{t('hero.whatsapp')}</a>}
            <Link to={path(lang, 'contact')} className="btn btn--ghost">{t('footer.write')}</Link>
          </div>
        </div>
        <div className="footer__cols">
          <div><Link to={`/${lang}`} className="logo logo--light" aria-label="JS Travel Tunisia"><Logo light /></Link><br />{c.address}{c.address && <br />}{telHref(c.phone) && <><a className="contact-link" href={telHref(c.phone)}><Icon name="phone" size={16} />{c.phone}</a><br /></>}{mailHref(c.email) && <a className="contact-link" href={mailHref(c.email, 'JS Travel Tunisia')}><Icon name="mail" size={16} />{c.email}</a>}</div>
          <div><h3>{t('footer.destinations')}</h3><ul>
            {['desert', 'culture', 'sea', 'family'].map((k) => <li key={k}><Link to={`${path(lang, 'excursions')}?category=${k}`}>{t(`cat.${k}`)}</Link></li>)}
          </ul></div>
          <div><h3>{t('footer.info')}</h3><ul>
            <li><Link to={path(lang, 'legal', 'cancellation')}>{t('footer.cancellation')}</Link></li>
            <li><Link to={path(lang, 'legal', 'terms')}>{t('footer.terms')}</Link></li>
            <li><Link to={path(lang, 'legal', 'privacy')}>{t('footer.privacy')}</Link></li>
          </ul></div>
          {follow.length > 0 && (
            <div><h3>{t('footer.follow')}</h3><ul>
              {follow.map((x, k) => <li key={k}><a href={x.url} target="_blank" rel="noopener noreferrer">{x.name}</a></li>)}
            </ul></div>
          )}
        </div>
        <div className="footer__bottom">
          © {new Date().getFullYear()} {BRAND}
          <details className="credits"><summary>{t('common.photos')} : Unsplash</summary>
            {Object.values(PHOTOS).map((p) => <span key={p.id}><a href={p.page} target="_blank" rel="noopener noreferrer">{p.place} — {p.by}</a> · </span>)}
          </details>
        </div>
      </div>
    </footer>
  );
}

/** Bannière cookies conforme Consent Mode v2 : GTM ne mesure qu'après accord */
function CookieBanner() {
  const { t } = useTranslation();
  const [choice, setChoice] = useState(getConsent);
  // Choix déjà fait : restoreConsent() (main.jsx) a remis le cookie et le Pixel ; ici on charge GTM
  useEffect(() => { if (choice === 'granted') grant(); }, []); // eslint-disable-line
  function grant() {
    // Meta Pixel débloqué par setConsent / restoreConsent (metaTrack.js)
    window.gtag?.('consent', 'update', { ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted', analytics_storage: 'granted' });
    const id = import.meta.env.VITE_GTM_ID;
    if (id && !document.getElementById('gtm')) {
      const s = document.createElement('script');
      s.id = 'gtm'; s.async = true; s.src = `https://www.googletagmanager.com/gtm.js?id=${id}`;
      window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
      document.head.appendChild(s);
    }
  }
  // localStorage + cookie « consent » (lu par le serveur) + Pixel
  const decide = (v) => { setConsent(v === 'granted'); setChoice(v); if (v === 'granted') grant(); };
  if (choice) return null;
  return (
    <div className="cookie" role="dialog" aria-label={t('common.cookies')}>
      <p>{t('cookies.text')}</p>
      <div className="cookie__actions">
        {/* « Accepter » mis en avant ; « Refuser » reste visible, en lien discret */}
        <button type="button" className="cookie__refuse" onClick={() => decide('denied')}>{t('cookies.refuse')}</button>
        <button type="button" className="btn btn--green cookie__accept" onClick={() => decide('granted')}>{t('cookies.accept')}</button>
      </div>
    </div>
  );
}

/**
 * Adresse de la page courante dans la langue `next`, sans redirection :
 * adresse traduite connue (slug de l'excursion…), sinon segments traduits, sinon la rubrique.
 */
function langTarget(loc, next) {
  const parts = loc.pathname.split('/').filter(Boolean);
  const from = PATHS[parts[0]] || PATHS.en;
  const key = Object.keys(from).find((k) => from[k] === parts[1]);
  const rest = parts.slice(2).join('/');
  const known = alternateFor(loc.pathname, next);
  // Fiche (excursion, trajet, article) sans version dans cette langue : la liste de la rubrique
  const withSlug = ['excursions', 'transfers', 'blog'].includes(key) && rest;
  const target = known || (!key ? `/${next}` : withSlug ? path(next, key) : path(next, key, rest));
  return target + (known || !withSlug ? loc.search : '') + loc.hash;
}

/**
 * Bandeau discret : la page est en français mais le navigateur du visiteur est en allemand →
 * « Cette page existe en allemand » (texte dans sa langue). Rien n'est redirigé automatiquement :
 * Google et les liens partagés gardent la langue de l'adresse. Choix mémorisé, plus jamais reproposé.
 */
function LangSuggest() {
  const { lang } = useApp();
  const { i18n } = useTranslation();
  const loc = useLocation();
  const nav = useNavigate();
  const [hidden, setHidden] = useState(() => hasLangChoice());
  const [suggest, setSuggest] = useState(null);
  useEffect(() => { if (!hidden) setSuggest(browserLang(LANGS)); }, [hidden]);
  if (hidden || !suggest || suggest === lang || loc.pathname.startsWith('/admin')) return null;
  const t = i18n.getFixedT(suggest);
  // Nom de langue dans la langue proposée (« en allemand », « auf Deutsch ») : minuscule en fr, it, es
  const name = (code) => { const n = langName(code, suggest); return ['fr', 'it', 'es'].includes(suggest) ? n.toLocaleLowerCase(suggest) : n; };
  const go = () => { rememberLangChoice(suggest); setHidden(true); nav(langTarget(loc, suggest)); };
  const stay = () => { rememberLangChoice(lang); setHidden(true); };
  return (
    <div className="lang-suggest" role="region" aria-label={t('langSuggest.label')} lang={suggest}>
      <div className="container lang-suggest__inner">
        <span>{t('langSuggest.text', { lang: name(suggest) })}</span>
        <button type="button" className="btn btn--primary btn-sm" onClick={go}>{t('langSuggest.go', { lang: name(suggest) })}</button>
        <button type="button" className="lang-suggest__stay" onClick={stay}>{t('langSuggest.stay', { lang: name(lang) })}</button>
      </div>
    </div>
  );
}

export default function Layout({ children }) {
  const { t } = useTranslation();
  const { settings } = useApp();
  const [showTop, setShowTop] = useState(false);
  const loc = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);
  // Meta « Contact » à chaque clic sur un bouton WhatsApp de l'agence (tous les boutons du site)
  useEffect(() => listenWhatsAppClicks(), []);
  // Meta Pixel : un PageView à chaque changement de page (le 1er est déjà envoyé par index.html)
  const firstView = useRef(true);
  useEffect(() => {
    if (firstView.current) { firstView.current = false; return; }
    window.fbq?.('track', 'PageView');
  }, [loc.pathname]);
  useEffect(() => {
    const on = () => setShowTop(window.scrollY > 600);
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  // Pendant la saisie (clavier ouvert sur mobile), les boutons flottants se cachent : ils ne recouvrent plus les champs
  useEffect(() => {
    const field = (e) => e.target?.matches?.('input:not([type=checkbox]):not([type=radio]), select, textarea');
    const focus = (e) => { if (field(e)) document.body.classList.add('is-typing'); };
    const blur = (e) => { if (field(e)) document.body.classList.remove('is-typing'); };
    document.addEventListener('focusin', focus);
    document.addEventListener('focusout', blur);
    return () => { document.removeEventListener('focusin', focus); document.removeEventListener('focusout', blur); };
  }, []);
  const wa = waLink(settings?.contact?.whatsapp, t('hero.waText'));
  return (
    <>
      <a className="visually-hidden" href="#main">{t('common.skip')}</a>
      <LangSuggest />
      <Header />
      <main id="main">{children}</main>
      <Footer />
      {wa && <a href={wa} className="fab fab--whatsapp" aria-label={t('hero.whatsapp')} title={t('hero.whatsapp')} target="_blank" rel="noopener noreferrer"><WhatsAppIcon color="#fff" size={30} /></a>}
      <button type="button" className={`fab fab--review${wa ? '' : ' fab--review-alone'}`} onClick={openSiteReview} aria-label={t('rev.siteTitle')}><Icon name="star" size={18} /><span>{t('rev.fab')}</span></button>
      <SiteReviewDialog />
      <button className={`fab fab--top${showTop ? ' is-visible' : ''}`} aria-label={t('footer.top')} onClick={() => window.scrollTo({ top: 0 })}><Icon name="up" /></button>
      <CookieBanner />
    </>
  );
}