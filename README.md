# Kedy pôjdem do dôchodku? ⌛ (SK + CZ)

Kalkulačka dôchodkového veku pre Slovensko aj Česko. Zadáš dátum narodenia, pohlavie a počet vychovaných detí a hneď vidíš svoj dôchodkový vek, presný dátum odchodu do dôchodku aj odpočet, koľko ti ešte zostáva.

**▶ Živá ukážka: [mokanmart.in/dochodkovy-vek](https://mokanmart.in/dochodkovy-vek)**

![Kalkulačka dôchodkového veku](docs/screenshot.png)

## Ako počíta

Celá logika je v jednom bloku na začiatku súboru [`src/DochodkovyVek.tsx`](src/DochodkovyVek.tsx), takže pri zmene zákona sa upraví len tento blok.

**Slovensko** (zákon 461/2003 a tabuľky Sociálnej poisťovne):

* všeobecný vek podľa ročníka (1957 má 62 rokov a 6 mesiacov, 1966 má 64 rokov, 1968 má 64 rokov a 2 mesiace)
* zníženie o 6 mesiacov za každé vychované dieťa, najviac o 18 mesiacov, plus osobitný výhodnejší stĺpec pre 5 a viac detí
* ročníky 1969 a mladšie majú vek naviazaný na strednú dĺžku života, tu ide o projekciu, ktorú aplikácia jasne označí

**Česko** (zákon 155/1995 v znení reformy 417/2024, účinnej od roku 2026):

* muži do ročníka 1965 podľa tabuľky, od ročníka 1966 sa vek zvyšuje o 1 mesiac za každý ročník, strop 67 rokov od ročníka 1989
* ženám s deťmi sa vek znižuje len do ročníka 1972, od ročníka 1973 už počet detí nehrá rolu

Overené proti publikovaným hodnotám (napríklad žena 1962 s 2 deťmi má 62 rokov a 4 mesiace, ročník 1968 v ČR má 65 rokov a 3 mesiace, ročník 1973 má 65 rokov a 8 mesiacov).

## Technológie

* React 18, TypeScript, Vite, žiadne ďalšie závislosti
* beží celé v prehliadači, dvojjazyčné rozhranie (SK/EN)

## Spustenie

```bash
npm install
npm run dev
```

## Licencia

MIT © [Martin Mokaň](https://mokanmart.in), fullstack vývojár. Ďalšie bezplatné nástroje nájdeš na [mokanmart.in](https://mokanmart.in/#tools).

> Nezohľadňuje predčasný ani invalidný dôchodok. Ide o orientačný výpočet, nie právne poradenstvo.
