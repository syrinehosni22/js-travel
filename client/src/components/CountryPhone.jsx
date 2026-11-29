import { useMemo, useState } from 'react';
import { countryList, dialCode, withDialCode, countryFromPhone } from '../lib/countries.js';

/**
 * Champ « Pays » puis champ « Téléphone » : choisir le pays met son indicatif dans le téléphone
 * (+216, +33…). Utilisé partout où l'on saisit un numéro (site et admin).
 *  - country / onCountry : facultatifs. Sans eux, le pays est gardé ici, deviné d'après le numéro
 *    (sinon `defaultCountry`) ; il sert seulement à l'indicatif.
 *  - variant « public » (formulaires du site) ou « admin » (classes lbl / inp).
 */
export default function CountryPhone({
  phone, onPhone, country, onCountry, lang = 'fr', defaultCountry = '',
  countryLabel = 'Pays', phoneLabel = 'Téléphone', required = false, countryRequired = required,
  placeholderCountry = '—', variant = 'admin', phoneProps = {},
}) {
  const [own, setOwn] = useState(() => countryFromPhone(phone) || defaultCountry);
  const value = onCountry ? (country || '') : own;
  const list = useMemo(() => countryList(lang), [lang]);
  function choose(e) {
    const next = e.target.value;
    onPhone(withDialCode(phone, next, value));
    if (onCountry) onCountry(next); else setOwn(next);
  }
  const star = (r) => (r ? ' *' : '');
  const admin = variant === 'admin';
  const lbl = admin ? 'lbl' : 'field';
  const inp = admin ? 'inp' : undefined;
  return (
    <>
      <label className={lbl}>{countryLabel}{star(countryRequired)}
        <select className={inp} required={countryRequired} value={value} onChange={choose} autoComplete="country">
          <option value="">{placeholderCountry}</option>
          <optgroup label="—">{list.top.map((c) => <option key={`t${c.code}`} value={c.code}>{c.name} ({dialCode(c.code)})</option>)}</optgroup>
          <optgroup label="A–Z">{list.all.map((c) => <option key={c.code} value={c.code}>{c.name} ({dialCode(c.code)})</option>)}</optgroup>
        </select>
      </label>
      <label className={lbl}>{phoneLabel}{star(required)}
        <input className={inp} type="tel" inputMode="tel" autoComplete="tel" required={required} value={phone || ''}
          placeholder={dialCode(value) ? `${dialCode(value)} …` : '+216 …'} onChange={(e) => onPhone(e.target.value)} {...phoneProps} />
      </label>
    </>
  );
}
