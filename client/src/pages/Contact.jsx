import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '../api.js';
import { useApp } from '../context.jsx';
import { LANGS, path } from '../i18n.js';
import { Seo, ErrorBox, Media, Icon, WhatsAppIcon } from '../components/ui.jsx';
import { telHref, mailHref } from '../lib/contact.js';
import CountryPhone from '../components/CountryPhone.jsx';
import { waLink } from '../whatsapp.js';
import { track } from '../lib/metaTrack.js';

/** Contact (§2) et demande « Sur mesure » / devis (§3.1 mode « sur devis ») */
export default function Contact({ custom }) {
  const { t } = useTranslation();
  const { lang, settings } = useApp();
  const c = settings?.contact || {};
  const [params] = useSearchParams();
  // Projet saisi dans l'onglet « Sur mesure » de l'accueil : message prérempli
  const prefill = () => {
    if (!custom) return '';
    const lines = [
      params.get('project') && `${t('search.project')} : ${params.get('project')}`,
      params.get('date') && `${t('search.arrival')} : ${params.get('date')}`,
      params.get('days') && `${t('search.days')} : ${params.get('days')}`,
      params.get('people') && `${t('search.people')} : ${params.get('people')}`,
    ].filter(Boolean);
    return lines.length ? `${lines.join('\n')}\n\n` : '';
  };
  const [f, setF] = useState(() => ({ name: '', email: '', country: '', phone: '', subject: custom ? t('custom.title') : '', message: prefill(), consent: false, website: '' }));
  const [state, setState] = useState({ sent: false, error: null, sending: false });
  const [tried, setTried] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  async function submit(e) {
    e.preventDefault();
    setState({ sending: true });
    try {
      await api.post('/contact', { ...f, lang });
      setState({ sent: true });
      track('Lead', { content_name: custom ? 'tailor-made' : 'contact' });   // Meta « Lead »
    }
    catch (error) { setState({ error }); }
  }
  const title = custom ? t('custom.title') : t('contact.title');
  return (
    <>
      <Seo title={title} alternates={Object.fromEntries(LANGS.map((l) => [l, path(l, custom ? 'custom' : 'contact')]))} />
      <div className="page-head page-head--photo"><Media photo={custom ? 'ksarGhilane' : 'houmtSouk'} alt="" sizes="100vw" eager /><div className="container"><h1>{title}</h1>{custom && <p>{t('custom.text')}</p>}</div></div>
      <div className="container cart">
        {state.sent ? <p className="alert alert--ok" role="status">{t('contact.sent')}</p> : (
          <form className={`card form${tried ? ' was-validated' : ''}`} onSubmit={submit} onInvalidCapture={() => setTried(true)}>
            <p className="muted full form-legend">{t('common.requiredLegend')}</p>
            <label className="field">{t('contact.name')} *<input required value={f.name} onChange={set('name')} autoComplete="name" /></label>
            <label className="field">{t('contact.email')} *<input required type="email" value={f.email} onChange={set('email')} autoComplete="email" /></label>
            <CountryPhone variant="public" lang={lang} country={f.country} onCountry={(v) => setF((x) => ({ ...x, country: v }))} phone={f.phone} onPhone={(v) => setF((x) => ({ ...x, phone: v }))}
              countryLabel={t('common.country')} phoneLabel={t('contact.phone')} placeholderCountry={t('checkout.nationalityPh')} />
            <label className="field">{t('contact.subject')} *<input required value={f.subject} onChange={set('subject')} /></label>
            <label className="field full">{t('contact.message')} *<textarea required minLength={5} value={f.message} onChange={set('message')} /></label>
            <input className="hp" tabIndex={-1} aria-hidden="true" autoComplete="off" value={f.website} onChange={set('website')} />
            <label className="check full"><input type="checkbox" required checked={f.consent} onChange={set('consent')} />{t('contact.consent')} *</label>
            {state.error && <div className="full"><ErrorBox error={state.error} /></div>}
            <button className="btn btn--primary btn--lg full" disabled={state.sending}>{t('contact.send')}</button>
          </form>
        )}
        <aside className="card stack">
          <h2 style={{ fontSize: 20 }}>{t('contact.details')}</h2>
          {c.address && <p>{c.address}</p>}
          {telHref(c.phone) && <a className="contact-link" href={telHref(c.phone)}><Icon name="phone" size={18} />{c.phone}</a>}
          {mailHref(c.email) && <a className="contact-link" href={mailHref(c.email, 'JS Travel Tunisia')}><Icon name="mail" size={18} />{c.email}</a>}
          {waLink(c.whatsapp) && <a className="btn btn--whatsapp" href={waLink(c.whatsapp, t('hero.waText'))} target="_blank" rel="noopener noreferrer"><WhatsAppIcon />{t('hero.whatsapp')}</a>}
          {c.mapEmbed && <iframe title={t('common.map')} src={c.mapEmbed} style={{ width: '100%', height: 260, border: 0, borderRadius: 14 }} loading="lazy" />}
        </aside>
      </div>
    </>
  );
}
