import React, { useEffect, useMemo, useState } from 'react';
import { getLang, persistLang, type Lang } from './tools-i18n';

/* =====================================================================
   Dôchodkový vek SK + CZ (overené 07/2026)

   SK (zákon 461/2003, tabuľky Sociálnej poisťovne):
   - všeobecný vek podľa ročníka: 1957:62r6m … 1966:64r, 1967:64r1m, 1968:64r2m
   - ročníky 1969+: naviazané na strednú dĺžku života, určuje vyhláška 5 rokov
     vopred → tu PROJEKCIA +1 mesiac/ročník (označené ako predpoklad)
   - výchova detí: −6 mesiacov za dieťa, max −18 (uplatní len jeden rodič);
     pre 5+ detí majú ročníky ≤1967 osobitné (výhodnejšie) hodnoty z tabuľky

   CZ (zákon 155/1995 + reforma 417/2024 účinná od 1.1.2026, potvrdené ČSSZ):
   - muži: 1954:62r10m …(+4m/ročník)… 1960:64r10m; 1961-1965: 65r
   - ročníky 1966-1988: 65 rokov + (ročník − 1965) mesiacov; 1989+: strop 67
   - ženy ≤1972: znížený vek podľa detí (legacy tabuľka, medzihodnoty
     interpolované → označené ako orientačné); od ročníka 1973 deti nehrajú rolu
===================================================================== */

type Country = 'sk' | 'cz';

const M = (y: number, m: number) => y * 12 + m; // age in months

// SK general age by birth year (months)
function skGeneral(r: number): { months: number; projected: boolean } {
  if (r <= 1956) return { months: M(62, 0), projected: false };
  const table: Record<number, number> = {
    1957: M(62, 6), 1958: M(62, 8), 1959: M(62, 10), 1960: M(63, 0), 1961: M(63, 2),
    1962: M(63, 4), 1963: M(63, 6), 1964: M(63, 8), 1965: M(63, 10), 1966: M(64, 0),
    1967: M(64, 1), 1968: M(64, 2),
  };
  if (table[r] != null) return { months: table[r], projected: false };
  return { months: M(64, 2) + (r - 1968), projected: true };
}

// SK 5+ children special column (more favourable than −18m for old cohorts)
const SK_FIVE_PLUS: Record<number, number> = {
  1960: M(60, 6), 1961: M(61, 3), 1962: M(61, 7), 1963: M(61, 11),
  1964: M(62, 2), 1965: M(62, 4), 1966: M(62, 6), 1967: M(62, 7),
};

function skAge(r: number, children: number): { months: number; projected: boolean } {
  const g = skGeneral(r);
  if (children >= 5 && SK_FIVE_PLUS[r] != null) return { months: SK_FIVE_PLUS[r], projected: false };
  const red = 6 * Math.min(children, 3);
  return { months: g.months - red, projected: g.projected };
}

// CZ men / unified base
function czBase(r: number): number {
  if (r <= 1953) return M(62, 8);
  const men: Record<number, number> = {
    1954: M(62, 10), 1955: M(63, 2), 1956: M(63, 6), 1957: M(63, 10),
    1958: M(64, 2), 1959: M(64, 6), 1960: M(64, 10),
  };
  if (men[r] != null) return men[r];
  if (r <= 1965) return M(65, 0);
  if (r <= 1988) return M(65, 0) + (r - 1965);
  return M(67, 0);
}

// CZ women legacy table anchors [0,1,2,3-4,5+] in months, linear interpolation
const CZ_W_ANCHORS: Array<[number, number[]]> = [
  [1954, [M(62, 4), M(61, 4), M(60, 4), M(59, 4), M(58, 4)]],
  [1959, [M(64, 0), M(63, 0), M(62, 0), M(61, 0), M(60, 0)]],
  [1962, [M(65, 0), M(64, 0), M(63, 0), M(62, 0), M(61, 0)]],
  [1963, [M(65, 0), M(64, 2), M(63, 2), M(62, 2), M(61, 2)]],
  [1971, [M(65, 0), M(65, 0), M(65, 0), M(64, 0), M(63, 0)]],
  [1972, [M(65, 0), M(65, 0), M(65, 0), M(65, 0), M(65, 0)]],
];

function czWomanLegacy(r: number, col: number): number {
  if (r <= 1954) return CZ_W_ANCHORS[0][1][col];
  for (let i = 0; i < CZ_W_ANCHORS.length - 1; i++) {
    const [y1, v1] = CZ_W_ANCHORS[i];
    const [y2, v2] = CZ_W_ANCHORS[i + 1];
    if (r >= y1 && r <= y2) {
      const f = (r - y1) / (y2 - y1);
      return Math.round(v1[col] + (v2[col] - v1[col]) * f);
    }
  }
  return M(65, 0);
}

function czAge(r: number, isWoman: boolean, children: number): { months: number; approx: boolean } {
  const base = czBase(r);
  if (!isWoman || children === 0 || r >= 1973) return { months: base, approx: false };
  const col = children === 1 ? 1 : children === 2 ? 2 : children <= 4 ? 3 : 4;
  if (r <= 1965) return { months: czWomanLegacy(r, col), approx: r !== 1954 && r !== 1959 && r !== 1962 && r !== 1963 };
  // 1966-1972: reforma posúva aj znížené veky o +1 mesiac/ročník (orientačne)
  const shifted = czWomanLegacy(r, col) + (r - 1965);
  return { months: Math.min(shifted, base), approx: true };
}

const fmtAge = (months: number, lang: Lang) => {
  const y = Math.floor(months / 12), m = months % 12;
  const ys = lang === 'sk' ? (y === 1 ? 'rok' : y < 5 ? 'roky' : 'rokov') : (y === 1 ? 'year' : 'years');
  const ms = lang === 'sk' ? (m === 1 ? 'mesiac' : m < 5 ? 'mesiace' : 'mesiacov') : (m === 1 ? 'month' : 'months');
  return m ? `${y} ${ys} ${m} ${ms}` : `${y} ${ys}`;
};

function addMonths(date: Date, months: number): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, date.getUTCDate()));
  // clamp overflow (e.g. 31.5. + 1m)
  if (d.getUTCDate() !== date.getUTCDate()) d.setUTCDate(0);
  return d;
}

export default function DochodkovyVek() {
  const [lang, setLang] = useState<Lang>(getLang());
  const t = (sk: string, en: string) => (lang === 'sk' ? sk : en);
  useEffect(() => { persistLang(lang); }, [lang]);

  const [country, setCountry] = useState<Country>('sk');
  const [birthStr, setBirthStr] = useState('1985-06-15');
  const [woman, setWoman] = useState(false);
  const [children, setChildren] = useState(0);

  const birth = useMemo(() => new Date(birthStr + 'T00:00:00Z'), [birthStr]);
  const valid = !isNaN(birth.getTime()) && birth.getUTCFullYear() >= 1935 && birth.getUTCFullYear() <= 2015;

  const res = useMemo(() => {
    if (!valid) return null;
    const r = birth.getUTCFullYear();
    const kids = woman || country === 'sk' ? children : 0; // SK: aj muž-rodič; CZ: len ženy
    const a = country === 'sk' ? skAge(r, kids) : czAge(r, woman, children);
    const months = (a as any).months as number;
    const date = addMonths(birth, months);
    const now = new Date();
    const nowU = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const diffDays = Math.ceil((date.getTime() - nowU) / 86400000);
    return {
      months, date, diffDays,
      projected: (a as any).projected === true,
      approx: (a as any).approx === true,
      retired: diffDays <= 0,
    };
  }, [valid, birth, country, woman, children]);

  const loc = lang === 'sk' ? 'sk-SK' : 'en-GB';
  const fmtDate = (d: Date) => d.toLocaleDateString(loc, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const yearsLeft = res ? Math.floor(res.diffDays / 365.25) : 0;
  const daysLeft = res ? Math.round(res.diffDays - yearsLeft * 365.25) : 0;

  return (
    <div className="rv-app">
      <header className="rv-top">
        <div className="rv-logo"><span className="sym" aria-hidden="true">⌛</span>{t('Kedy pôjdem do dôchodku?', 'When do I retire?')}</div>
        <span className="rv-spacer" />
        <div className="lang-switch">
          <button className={lang === 'sk' ? 'on' : ''} onClick={() => setLang('sk')}>SK</button>
          <button className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>EN</button>
        </div>
        <a className="rv-back" href="/#tools">← {t('Portfólio', 'Portfolio')}</a>
      </header>

      <div className="rv-body">
        <section className="rv-form">
          <div className="rv-seg" role="tablist" aria-label={t('Krajina', 'Country')}>
            <button role="tab" aria-selected={country === 'sk'} className={country === 'sk' ? 'on' : ''} onClick={() => setCountry('sk')}>🇸🇰 Slovensko</button>
            <button role="tab" aria-selected={country === 'cz'} className={country === 'cz' ? 'on' : ''} onClick={() => setCountry('cz')}>🇨🇿 Česko</button>
          </div>

          <label className="rv-field">
            <span>{t('Dátum narodenia', 'Date of birth')}</span>
            <input type="date" value={birthStr} min="1935-01-01" max="2015-12-31" onChange={(e) => setBirthStr(e.target.value)} />
          </label>

          <label className="rv-field">
            <span>{t('Pohlavie', 'Gender')}</span>
            <div className="rv-two">
              <button className={!woman ? 'on' : ''} onClick={() => setWoman(false)}>{t('Muž', 'Man')}</button>
              <button className={woman ? 'on' : ''} onClick={() => setWoman(true)}>{t('Žena', 'Woman')}</button>
            </div>
          </label>

          <label className="rv-field">
            <span>{t('Počet vychovaných detí', 'Children raised')}</span>
            <div className="rv-kids">
              {[0, 1, 2, 3, 4, 5].map((n) => (
                <button key={n} className={children === n ? 'on' : ''} onClick={() => setChildren(n)}>{n === 5 ? '5+' : n}</button>
              ))}
            </div>
            <small>
              {country === 'sk'
                ? t('Zníženie o 6 mes./dieťa (max 18) si uplatní len jeden rodič, prednostne matka.', 'The 6-month/child reduction (max 18) goes to one parent, the mother by default.')
                : t('V ČR znižujú deti vek len ženám narodeným do roku 1972.', 'In Czechia, children lower the age only for women born up to 1972.')}
            </small>
          </label>
        </section>

        <section className="rv-results">
          {res && valid ? (
            <>
              <div className="rv-hero">
                <p>{t('Do dôchodku pôjdeš', 'You will retire on')}</p>
                <strong>{fmtDate(res.date)}</strong>
                <div className="age">{t('vo veku', 'at the age of')} <b>{fmtAge(res.months, lang)}</b></div>
              </div>
              <div className="rv-count">
                {res.retired ? (
                  <span className="done">🎉 {t('Dôchodkový vek si už dosiahol/dosiahla.', 'You have already reached retirement age.')}</span>
                ) : (
                  <>
                    <span>{t('Zostáva', 'Remaining')}:</span>
                    <b>{yearsLeft} {t(yearsLeft === 1 ? 'rok' : yearsLeft < 5 ? 'roky' : 'rokov', yearsLeft === 1 ? 'year' : 'years')}</b>
                    <b>{daysLeft} {t('dní', 'days')}</b>
                  </>
                )}
              </div>
              {(res.projected || res.approx) && (
                <p className="rv-warn">
                  {res.projected && t('⚠ Pre tvoj ročník zákon vek ešte pevne neurčil, hodnota je projekcia (+1 mesiac za ročník) podľa doterajšieho vývoja; oficiálne ho určí vyhláška 5 rokov pred dôchodkom.', '⚠ For your birth cohort the age is not yet fixed by law, this is a projection (+1 month per cohort); the official value is set by decree 5 years ahead.')}
                  {res.approx && t('⚠ Hodnota pre ženy s deťmi v prechodných ročníkoch je orientačná, presný vek over na ČSSZ.', '⚠ The value for women with children in transitional cohorts is approximate, verify with the Czech authority (ČSSZ).')}
                </p>
              )}
              <p className="rv-note">
                {country === 'sk'
                  ? t('Podľa zákona č. 461/2003 Z. z. a tabuliek Sociálnej poisťovne. Nezohľadňuje predčasný ani invalidný dôchodok.', 'Under Act 461/2003 and Social Insurance Agency tables. Early or disability pensions are not covered.')
                  : t('Podľa zákona č. 155/1995 Sb. v znení reformy 417/2024 (strop 67 rokov od ročníka 1989). Nezohľadňuje predčasný dôchodok.', 'Under Act 155/1995 as amended by the 417/2024 reform (67-year cap from cohort 1989). Early retirement is not covered.')}
              </p>
            </>
          ) : (
            <p className="rv-err">{t('Zadaj platný dátum narodenia (1935-2015).', 'Enter a valid date of birth (1935-2015).')}</p>
          )}
        </section>
      </div>
    </div>
  );
}
