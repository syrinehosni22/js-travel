import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, assetUrl } from '../api.js';
import { useApp, useFetch } from '../context.jsx';
import { LANGS, path, langName, placeName } from '../i18n.js';
import { Seo, Media, TourCard, Loading, ErrorBox, Icon, WhatsAppIcon } from '../components/ui.jsx';
import PriceCalculator from '../components/PriceCalculator.jsx';
import NotFound from './NotFound.jsx';
import RouteMap from '../components/RouteMap.jsx';
import { parseVideo } from '../components/About.jsx';
import { allVideos } from '../lib/videos.js';
import Reviews, { Stars } from '../components/Reviews.jsx';
import { waLink } from '../whatsapp.js';
import { track } from '../lib/metaTrack.js';
import { fromPrice } from '../lib/pricing.js';

const PH = ['#C7D8EA', '#EAD3B2', '#BFE0DD', '#D7D9B8', '#E3C9AE'];

/** Galerie : 1 grande + 4 petites sur ordinateur, carrousel à faire glisser sur mobile, visionneuse plein écran */
function Gallery({ images, title }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(null);
  const [idx, setIdx] = useState(0);
  const strip = useRef(null);
  const list = images?.length ? images : [{}, {}, {}];
  useEffect(() => {
    if (open == null) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setOpen(null); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [open]);
  const onScroll = () => { const el = strip.current; if (el) setIdx(Math.round(el.scrollLeft / el.clientWidth)); };
  return (
    <>
      <div className={`gyg-gallery gyg-gallery--${Math.min(list.length, 5)}`}>
        {list.slice(0, 5).map((img, i) => (
          <button type="button" key={i} className="gyg-gallery__item" onClick={() => images?.length && setOpen(i)} aria-label={t('detail.photos', { n: list.length })}>
            <Media src={img.url} alt={img.alt || title} ph={PH[i]} eager={i === 0} sizes={i === 0 ? '(max-width: 760px) 100vw, 60vw' : '20vw'} />
          </button>
        ))}
        {images?.length > 1 && <button type="button" className="gyg-gallery__all" onClick={() => setOpen(0)}><Icon name="grid" size={16} /> {t('detail.photos', { n: images.length })}</button>}
      </div>
      {/* Mobile : carrousel */}
      <div className="gyg-strip" ref={strip} onScroll={onScroll}>
        {list.map((img, i) => (
          <button type="button" key={i} className="gyg-strip__item" onClick={() => images?.length && setOpen(i)}>
            <Media src={img.url} alt={img.alt || title} ph={PH[i % PH.length]} eager={i === 0} sizes="100vw" />
          </button>
        ))}
        {list.length > 1 && <span className="gyg-strip__count" aria-hidden="true">{idx + 1} / {list.length}</span>}
      </div>
      {open != null && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label={title}>
          <button type="button" className="lightbox__close" onClick={() => setOpen(null)} aria-label={t('detail.close')}><Icon name="x" /></button>
          <div className="lightbox__list">
            {images.map((img, i) => <img key={i} src={assetUrl(img.url)} alt={img.alt || title} loading={Math.abs(i - open) < 2 ? 'eager' : 'lazy'} ref={(el) => { if (el && i === open) el.scrollIntoView({ block: 'center' }); }} />)}
          </div>
        </div>
      )}
    </>
  );
}

/** « Afficher plus » pour les longues descriptions */
function Collapsible({ text }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const paras = text.split(/\n\s*\n/);
  const long = text.length > 420;
  return (
    <div>
      <div className={`prose gyg-desc${long && !open ? ' is-clamped' : ''}`}>{paras.map((p, i) => <p key={i}>{p}</p>)}</div>
      {long && <button type="button" className="link-btn" onClick={() => setOpen(!open)} aria-expanded={open}>{open ? t('detail.showLess') : t('detail.showMore')}</button>}
    </div>
  );
}

/** Vidéo envoyée : garde son format d'origine (vertical de téléphone ou horizontal), sans déborder de l'écran */
function FileVideo({ src, title }) {
  const { t } = useTranslation();
  const [ratio, setRatio] = useState(16 / 9);
  const [loading, setLoading] = useState(true);
  const done = () => setLoading(false);
  return (
    <div className={`gyg-video__item${ratio < 1 ? ' is-portrait' : ''}`} aria-busy={loading}>
      <video className="gyg-video__file" style={{ '--r': ratio }} src={`${src}#t=0.1`} controls preload="metadata" playsInline aria-label={title}
        onLoadedMetadata={(ev) => { const v = ev.currentTarget; if (v.videoWidth && v.videoHeight) setRatio(v.videoWidth / v.videoHeight); done(); }}
        onLoadedData={done} onCanPlay={done} onPlaying={done} onSuspend={done} onError={done} onWaiting={() => setLoading(true)} />
      {loading && <span className="video-loader" role="status"><span className="video-loader__spin" aria-hidden="true" /><span className="sr-only">{t('common.loading')}</span></span>}
    </div>
  );
}

/** Espace vidéo de la fiche : affiche l'aperçu, la vidéo ne se charge qu'au clic */
function VideoBlock({ url, poster, title }) {
  const { t } = useTranslation();
  const [playing, setPlaying] = useState(false);
  const video = parseVideo(url);
  if (!video) return null;
  if (video.kind === 'file') return <FileVideo src={video.src} title={title} />;
  const cover = video.poster || poster;
  return (
    <div className="company__media gyg-video">
      {playing ? (
        video.kind === 'iframe'
          ? <iframe src={video.src} title={title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
          : <video src={video.src} poster={cover ? assetUrl(cover) : undefined} controls autoPlay playsInline />
      ) : (
        <Media src={cover} photo={cover ? undefined : 'sidiBouSaidMosque'} alt="" sizes="(max-width: 900px) 100vw, 60vw">
          <button type="button" className="company__play" onClick={() => setPlaying(true)}>
            <span className="company__play-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="26" height="26"><path d="M8 5.5v13l11-6.5z" fill="currentColor" /></svg></span>
            <span>{t('detail.watchVideo')}</span>
          </button>
        </Media>
      )}
    </div>
  );
}

function AboutItem({ icon, title, children }) {
  return (
    <li><span className="about__icon"><Icon name={icon} size={22} /></span><div><strong>{title}</strong>{children && <p>{children}</p>}</div></li>
  );
}

export default function ExcursionDetail() {
  const { t } = useTranslation();
  const { slug } = useParams();
  const { lang, settings, money } = useApp();
  const nav = useNavigate();
  const { data: e, loading, error } = useFetch(() => api.get(`/excursions/${encodeURIComponent(slug)}`, { lang }), [slug, lang]);

  // Ancien slug ou slug d'une autre langue : redirection vers l'URL de la langue courante
  useEffect(() => { if (e?.redirect) nav(path(lang, 'excursions', e.redirect), { replace: true }); }, [e, lang, nav]);
  // Meta « ViewContent » une fois les données chargées
  useEffect(() => {
    if (!e || e.redirect || !e.id) return;
    track('ViewContent', { content_ids: [e.id], content_name: e.title, content_type: 'product', value: e.from?.amount ?? fromPrice(e, 'mid')?.amount, currency: 'EUR' });
  }, [e?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <Loading />;
  if (error?.status === 404) return <NotFound />;
  if (error) return <div className="container"><ErrorBox error={error} /></div>;
  if (!e || e.redirect) return null;

  const seo = e.seo || {};
  const c = settings?.contact || {};
  const cancelH = e.cancellationFreeHours || 24;
  const cities = (e.departureCities || []).map((x) => placeName(x, lang));
  const languages = (e.guideLanguages || []).map((l) => langName(l, lang));
  // hreflang : seulement les langues vraiment traduites (comme le sitemap) ; les autres restent visibles mais non indexées
  const idx = e.indexLangs || LANGS.filter((l) => e.slugs?.[l]);
  const alternates = Object.fromEntries(idx.filter((l) => e.slugs?.[l]).map((l) => [l, path(l, 'excursions', e.slugs[l])]));
  const jsonLd = [
    {
      '@context': 'https://schema.org', '@type': ['TouristTrip', 'Product'], name: e.title, description: e.summary,
      image: e.images?.map((i) => i.url), touristType: 'Private group',
      offers: e.from?.amount ? { '@type': 'Offer', price: e.from.amount, priceCurrency: 'EUR', availability: 'https://schema.org/InStock' } : undefined,
      ...(e.rating?.value && { aggregateRating: { '@type': 'AggregateRating', ratingValue: e.rating.value, reviewCount: e.rating.count } }),
    },
    e.faq?.length && { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: e.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: t('nav.home'), item: `${location.origin}/${lang}` },
      { '@type': 'ListItem', position: 2, name: t('nav.excursions'), item: location.origin + path(lang, 'excursions') },
      { '@type': 'ListItem', position: 3, name: e.title },
    ] },
  ].filter(Boolean);
  const videos = allVideos(e).filter((v) => parseVideo(v));
  const hasImportant = e.toBring?.length > 0 || e.minAge > 0 || e.notIncluded?.length > 0;

  return (
    <>
      <Seo title={seo.metaTitle || e.title} description={seo.metaDescription || e.summary} canonical={seo.canonical || path(lang, 'excursions', e.slug)}
        alternates={alternates} image={seo.ogImage || e.images?.[0]?.url} noindex={seo.index === false || !idx.includes(lang)} jsonLd={jsonLd} keywords={[seo?.focusKeyword, ...(seo?.secondaryKeywords || [])]} />
      <div className="container gyg">
        <nav aria-label={t('common.breadcrumb')} className="gyg-crumbs">
          <a href={`/${lang}`}>{t('nav.home')}</a><span aria-hidden="true">›</span><a href={path(lang, 'excursions')}>{t('nav.excursions')}</a>{e.category && <><span aria-hidden="true">›</span><a href={`${path(lang, 'excursions')}?category=${e.category}`}>{t(`cat.${e.category}`)}</a></>}
        </nav>

        <header className="gyg-head">
          <div className="row" style={{ gap: 8 }}>{e.badges?.map((b) => <span key={b} className={`tag tag--${b}`}>{t(`badge.${b}`)}</span>)}</div>
          <h1>{seo.h1 || e.title}</h1>
          <div className="gyg-head__meta">
            {e.rating?.value && <a href="#reviews" className="stars stars--count">{t('rev.count', { count: e.rating.count || 0 })} <Stars value={+e.rating.value} size={16} label={`${e.rating.value} / 5`} /></a>}
            {e.durationLabel && <span><Icon name="clock" size={16} /> {e.durationLabel}</span>}
            {cities.length > 0 && <span><Icon name="pin" size={16} /> {cities.join(', ')}</span>}
          </div>
        </header>

        <Gallery images={e.images} title={e.title} />

        <div className="gyg-body">
          <div className="gyg-top">
            {e.summary && <p className="gyg-summary">{e.summary}</p>}
            <section className="gyg-sec">
              <h2>{t('detail.about')}</h2>
              <ul className="about">
                <AboutItem icon="check" title={t('detail.freeCancelTitle')}>{t('detail.freeCancelText', { h: cancelH })}</AboutItem>
                <AboutItem icon="wallet" title={t('detail.payLaterTitle')}>{t('detail.payLaterText')}</AboutItem>
                {e.durationLabel && <AboutItem icon="clock" title={`${t('detail.duration')} : ${e.durationLabel}`}>{e.startTimes?.length ? t('detail.startAt', { times: e.startTimes.join(', ') }) : null}</AboutItem>}
                {languages.length > 0 && <AboutItem icon="guide" title={t('detail.guideTitle')}>{languages.join(', ')}</AboutItem>}
                {cities.length > 0 && <AboutItem icon="pin" title={t('detail.pickupTitle')}>{t('detail.pickupText', { cities: cities.join(', ') })}</AboutItem>}
                <AboutItem icon="users" title={t('detail.privateTitle')}>{t('detail.privateText')}</AboutItem>
                <AboutItem icon="bolt" title={e.availability?.mode === 'instant' ? t('calc.instant') : t('detail.confirmTitle')}>{e.availability?.mode === 'instant' ? null : t('calc.onRequest')}</AboutItem>
              </ul>
            </section>
          </div>

          <aside className="gyg-aside" id="calculator">
            <PriceCalculator excursion={e} />
          </aside>

          <div className="gyg-rest">
            {(e.highlights?.length > 0 || e.description) && (
              <section className="gyg-sec">
                <h2>{t('detail.experience')}</h2>
                {e.highlights?.length > 0 && <div className="gyg-row"><h3>{t('detail.highlights')}</h3><ul className="dots">{e.highlights.map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
                {e.description && <div className="gyg-row"><h3>{t('detail.fullDescription')}</h3><Collapsible text={e.description} /></div>}
              </section>
            )}

            {videos.length > 0 && (
              <section className="gyg-sec">
                <h2>{t(videos.length > 1 ? 'detail.videos' : 'detail.video')}</h2>
                <div className="gyg-videos">
                  {videos.map((v) => <VideoBlock key={v} url={v} poster={e.images?.[0]?.url} title={e.title} />)}
                </div>
              </section>
            )}

            {(e.included?.length > 0 || e.notIncluded?.length > 0) && (
              <section className="gyg-sec">
                <h2>{t('detail.includes')}</h2>
                <ul className="incl">
                  {e.included?.map((x, i) => <li key={`i${i}`} className="yes"><Icon name="check" size={18} />{x}</li>)}
                  {e.notIncluded?.map((x, i) => <li key={`n${i}`} className="no"><Icon name="x" size={18} />{x}</li>)}
                </ul>
              </section>
            )}

            {e.pricing?.options?.length > 0 && (
              <section className="gyg-sec" aria-labelledby="extras-title">
                <h2 id="extras-title">{t('detail.extras')}</h2>
                <p className="muted" style={{ marginTop: -6 }}>{t('detail.extrasHint')}</p>
                <ul className="extras-ul">
                  {e.pricing.options.map((o) => (
                    <li key={o.key}><span><strong>{o.label}</strong>{o.description && <small>{o.description}</small>}</span>
                      <span className="extra__price">+{money(o.price)} <small>{t(o.per === 'person' ? 'calc.perPersonOpt' : o.per === 'vehicle' ? 'calc.perVehicleOpt' : 'calc.perBookingOpt')} {t('price.ttc')}</small></span></li>
                  ))}
                </ul>
              </section>
            )}

            {e.program?.length > 0 && (
              <section className="gyg-sec">
                <h2>{t('detail.program')}</h2>
                <ol className="timeline">{e.program.map((s, i) => <li key={i}>{s.time && <time>{s.time}</time>}<span>{s.text}</span></li>)}</ol>
              </section>
            )}

            {e.itinerary?.stops?.length > 1 && (
              <section className="gyg-sec" aria-labelledby="route-title">
                <h2 id="route-title">{t('detail.route')}</h2>
                <RouteMap stops={e.itinerary.stops} path={e.itinerary.path} label={t('detail.routeMap')} height={360} />
                <ol className="route-stops">
                  {e.itinerary.stops.map((x, i) => (
                    <li key={i}>
                      <span className={`map-pin map-pin--${i === 0 ? 'start' : i === e.itinerary.stops.length - 1 ? 'end' : 'stop'}`} aria-hidden="true">{i + 1}</span>
                      <strong>{x.name}</strong>
                      {x.note && <small>{x.note}</small>}
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {cities.length > 0 && (
              <section className="gyg-sec">
                <h2>{t('detail.meetingPoint')}</h2>
                <p>{t('detail.pickupText', { cities: cities.join(', ') })}</p>
                {e.pricing?.zones?.some((z) => z.fee) && <p className="muted">{e.pricing.zones.filter((z) => z.fee).map((z) => `${placeName(z.label || z.key, lang)} +${money(z.fee)}`).join(' · ')}</p>}
              </section>
            )}

            {hasImportant && (
              <section className="gyg-sec">
                <h2>{t('detail.importantInfo')}</h2>
                {e.toBring?.length > 0 && <div className="gyg-row"><h3>{t('detail.bring')}</h3><ul className="dots">{e.toBring.map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
                <div className="gyg-row"><h3>{t('detail.knowBefore')}</h3>
                  <ul className="dots">
                    {e.minAge > 0 && <li>{t('detail.minAgeText', { n: e.minAge })}</li>}
                    <li>{t('detail.privateText')}</li>
                    <li>{t('detail.freeCancelText', { h: cancelH })}</li>
                  </ul>
                </div>
              </section>
            )}

            {e.faq?.length > 0 && (
              <section className="gyg-sec">
                <h2>{t('detail.faq')}</h2>
                <div className="faq" style={{ margin: 0 }}>{e.faq.map((f, i) => <details key={i}><summary>{f.q}</summary><p>{f.a}</p></details>)}</div>
              </section>
            )}

            <Reviews excursionId={e.id} rating={e.rating} lang={lang} />

            <section className="gyg-sec gyg-contact">
              <strong>{t('detail.contact')}</strong>
              <div className="row">
                {waLink(c.whatsapp) && <a className="btn btn--whatsapp" href={waLink(c.whatsapp, t('detail.waBook', { title: e.title }))} target="_blank" rel="noopener noreferrer"><WhatsAppIcon />{t('hero.whatsapp')}</a>}
                {c.viber && <a className="btn btn--outline" href={`viber://chat?number=${encodeURIComponent(c.viber)}`}>Viber</a>}
                {c.email && <a className="btn btn--outline" href={`mailto:${c.email}?subject=${encodeURIComponent(e.title)}`}>{t('detail.email')}</a>}
              </div>
            </section>
          </div>
        </div>
      </div>

      {e.related?.length > 0 && (
        <section className="section section--alt">
          <div className="container">
            <h2 className="section__title" style={{ marginBottom: 24 }}>{t('detail.like')}</h2>
            <div className="tour-grid">{e.related.map((r) => <TourCard key={r.id} e={r} />)}</div>
          </div>
        </section>
      )}
    </>
  );
}
