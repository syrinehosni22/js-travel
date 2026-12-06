import mongoose from 'mongoose';
import { L, SeoByLang, TranslationStatus } from './common.js';

export { Excursion } from './Excursion.js';
export { Location, Zone, TransferConfig, TransferRoute } from './Transfer.js';
export { Booking, Waitlist } from './Booking.js';
export { Review } from './Review.js';

/** Équipe : administrateur, gestionnaire, rédacteur, chauffeur, partenaire (§7.2) */
export const ROLES = ['admin', 'manager', 'editor', 'driver', 'partner'];
export const User = mongoose.model('User', new mongoose.Schema({
  name: String,
  email: { type: String, unique: true, lowercase: true, required: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ROLES, default: 'manager' },
  phone: String,
  country: String,   // pays du numéro (code ISO, ex. TN)
  partner: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner' },
  twoFactorSecret: String,
  twoFactorEnabled: { type: Boolean, default: false },
  active: { type: Boolean, default: true },
  savedFilters: [{ _id: false, name: String, query: Object }],
  vehicle: { label: String, plate: String, capacity: Number },
  languages: [String],   // chauffeur : langues parlées
  notes: String,         // chauffeur : remarques internes
  unavailableDates: [String],
}, { timestamps: true }));

/** Compte client facultatif (§5.3) */
export const Customer = mongoose.model('Customer', new mongoose.Schema({
  email: { type: String, unique: true, lowercase: true },
  name: String, phone: String, country: String, passwordHash: String, lang: String,
  noShowCount: { type: Number, default: 0 },
  blocked: { type: Boolean, default: false },
}, { timestamps: true }));

export const Promo = mongoose.model('Promo', new mongoose.Schema({
  code: { type: String, unique: true, uppercase: true, trim: true },
  percent: { type: Number, min: 0, max: 100 },
  active: { type: Boolean, default: true },
  validFrom: Date, validTo: Date,
  appliesTo: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Excursion' }],
  maxUses: Number, uses: { type: Number, default: 0 },
}, { timestamps: true }));

export const Partner = mongoose.model('Partner', new mongoose.Schema({
  name: String, type: { type: String, enum: ['hotel', 'agency'] },
  discountPercent: { type: Number, default: 0 },
  commissionPercent: { type: Number, default: 10 },
  trackingCode: { type: String, unique: true, sparse: true },
  contact: { email: String, phone: String, country: String },
}, { timestamps: true }));

/** Paramètres globaux (document unique) */
export const Settings = mongoose.model('Settings', new mongoose.Schema({
  calendar: {
    seasons: [{ _id: false, name: { type: String, enum: ['low', 'mid', 'high'] }, from: String, to: String }],
    holidays: [String],
    blocked: [String],
  },
  earlyBooking: { daysBefore: Number, percent: Number },
  fx: { mode: { type: String, default: 'auto' }, USD: Number, GBP: Number, CAD: Number, TND: Number, updatedAt: Date },
  contact: { phone: String, country: String, whatsapp: String, whatsappCountry: String, viber: String, email: String, address: String, mapEmbed: String },
  social: { tripadvisor: String, facebook: String, instagram: String, tiktok: String, googleReviews: String,
    // Liens affichés dans « Suivez-nous » (pied de page), dans l'ordre choisi
    links: [{ _id: false, network: String, name: String, url: String }],
    showFollow: { type: Boolean, default: true },
  },
  reviews: { rating: Number, count: Number },
  cancellationHours: { type: Number, default: 24 },
  noShowBlockAfter: { type: Number, default: 2 },
  faq: [{ _id: false, q: L(), a: L() }],
  legal: { privacy: L(), cancellation: L(), terms: L() },
  emailTemplates: Object,   // surcharges par clé et par langue
  seoHome: { type: SeoByLang(), default: () => ({}) },
  siteKeywords: L(),
  /** Déplacement depuis une autre ville : prix communs à toutes les excursions (une excursion peut les remplacer) */
  cityTransfers: [{ _id: false, city: String, price: Number, per: { type: String, enum: ['person', 'vehicle', 'booking'], default: 'booking' } }],
  /** Commission versée sur les réservations réglées (Rapports → Commission) */
  /** Mises à jour uniques déjà appliquées au démarrage (ex. 'child-prices-2026-12') */
  appliedUpdates: [String],
  commission: { name: { type: String, default: 'Syrine' }, percent: { type: Number, default: 10 } },
  /** Alertes WhatsApp à l'équipe (nouvelle réservation) */
  notifications: {
    adminWhatsapp: String,      // un ou plusieurs numéros, séparés par des virgules (format international)
    teamByEmail: { type: Boolean, default: true },      // équipe prévenue par e-mail à chaque réservation
    teamByWhatsapp: { type: Boolean, default: true },   // équipe prévenue par WhatsApp à chaque réservation
    adminEmail: String,         // e-mail(s) de l'équipe pour chaque réservation, séparés par des virgules (sinon TEAM_EMAIL)
    callmebotKey: String,       // clé CallMeBot, si l'API WhatsApp Business n'est pas configurée
    /** E-mail séparé à l'équipe pour chaque type d'événement (absent = activé) */
    emailEvents: { clientUpdate: Boolean, clientCancel: Boolean, teamUpdate: Boolean, deleted: Boolean, contact: Boolean, review: Boolean, waitlist: Boolean },
  },        // mots-clés de tout le site, par langue (séparés par des virgules)
  /** Contenu modifiable de la page d'accueil (vide = textes et photos par défaut du site) */
  home: {
    hero: { title: L(), text: L(), slides: [String] },          // photos : clé de la photothèque ou /uploads/…
    banner: {
      enabled: { type: Boolean, default: true },
      title: L(), text: L(), button: L(),
      target: { type: String, default: 'transfers' },             // transfers | excursions | custom | contact
    },
    destinationsTitle: L(),
    destinations: [{ _id: false, name: L(), image: String, category: String, q: String }],
  },
  /** Rubrique « Notre entreprise » de la page d'accueil */
  about: {
    enabled: { type: Boolean, default: true },
    title: L(), text: L(),
    image: String,                  // photo envoyée depuis l'admin (/uploads/…)
    video: String,                  // lien YouTube / Vimeo, ou vidéo MP4 envoyée (/uploads/….mp4)
    stats: [{ _id: false, value: String, label: L() }],   // chiffres clés (ex. « 10 ans » d'expérience)
  },
}, { timestamps: true }));

/** Véhicule de la flotte : choisi pour chaque prestation, indépendamment du chauffeur */
export const FleetVehicle = mongoose.model('FleetVehicle', new mongoose.Schema({
  label: { type: String, required: true },   // ex. Toyota Hiace
  plate: String,                             // immatriculation
  capacity: Number,                          // places passagers
  notes: String,
  active: { type: Boolean, default: true },
}, { timestamps: true }));

export const Post = mongoose.model('Post', new mongoose.Schema({
  slug: L(), title: L(), excerpt: L(), body: L(),
  category: String, image: String, imageAlt: L(),
  seo: { type: SeoByLang(), default: () => ({}) },
  translation: { type: TranslationStatus(), default: () => ({}) },
  published: { type: Boolean, default: false }, publishedAt: Date,
}, { timestamps: true }));

export const Message = mongoose.model('Message', new mongoose.Schema({
  name: String, email: String, phone: String, country: String, subject: String, message: String, lang: String,
  consent: Boolean, handled: { type: Boolean, default: false },
}, { timestamps: true }));

/** Journal des actions : qui a modifié quoi et quand (§7.2), y compris l'historique des prix (§3.6) */
export const AuditLog = mongoose.model('AuditLog', new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  userName: String,
  action: String, entity: String, entityId: String,
  before: Object, after: Object,
}, { timestamps: true }));

/** Redirections 301 automatiques quand une URL change (§8.1) */
export const Redirect = mongoose.model('Redirect', new mongoose.Schema({
  from: { type: String, unique: true }, to: String,
}, { timestamps: true }));
