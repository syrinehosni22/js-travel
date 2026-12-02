import mongoose from 'mongoose';
import { Settings, Excursion, Post } from '../models/index.js';

/**
 * Corrections de texte appliquées aussi aux textes déjà enregistrés dans la base
 * (page d'accueil, présentation, descriptions et SEO des excursions, articles).
 */
const FIXES = [
  [/\b([Ss])eule ou en groupe/g, '$1eul ou en groupe'],
  [/\bvoyagiez seule\b/g, 'voyagiez seul'],
  [/\b([Aa])ccepteur\b/g, '$1ccepter'],
];

export function fixText(s) {
  return FIXES.reduce((out, [re, to]) => out.replace(re, to), s);
}

/** Applique fixText à toutes les chaînes d'un objet ; renvoie les champs modifiés ({ chemin: nouvelle valeur }) */
export function fixObject(obj, prefix = '', out = {}) {
  if (obj == null || typeof obj !== 'object' || obj instanceof Date || obj instanceof mongoose.Types.ObjectId) return out;
  for (const [k, v] of Object.entries(obj)) {
    if (k === '_id') continue;
    const p = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') { const f = fixText(v); if (f !== v) out[p] = f; }
    else fixObject(v, p, out);
  }
  return out;
}

/** Au démarrage : corrige les textes enregistrés (sans effet s'il n'y a rien à corriger) */
export async function fixSavedTexts() {
  let n = 0;
  for (const Model of [Settings, Excursion, Post]) {
    const col = Model.collection;
    for await (const doc of col.find({})) {
      const set = fixObject(doc);
      if (Object.keys(set).length) { await col.updateOne({ _id: doc._id }, { $set: set }); n += 1; }
    }
  }
  if (n) console.log(`[textes] ${n} document(s) corrigé(s) (« seul ou en groupe »…)`);
  return n;
}
