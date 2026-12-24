# Bitva a mapy ve 3D

Rozhodnutí Josefa z 24. 12. 2026: v bitvě skutečná výška, hvězdná mapa k volbě
cesty, přesunu flotily a zásob a k prohlídce soustav. Tenhle dokument je závazný
pro všechny části. Nahrazuje větu zadání „taktická mapa zůstane plochá".

## Pravidla výšky (hotovo, `src/sim`)

- `Vec2.z` je výška nad ekliptikou v km a je **volitelná**; chybí-li, je nula.
  `ship.pitch` je stoupání přídě. Vektory skládej jen přes `vec.ts` (`vec3`, `zOf`,
  `add`…), nikdy ne ručně `{ x, y }`, jinak výška zmizí.
- Bitva, kde nikdo výšku nepoužije, musí vyjít bit po bitu stejně jako dřív.
- Pohyb, senzory, rakety a doby letu počítají skutečnou vzdálenost v prostoru.
- **Klín je střecha a podlaha.** Útok strměji než 50° (`ROOF_HALF_ANGLE`) skončí
  v klínu: raketa má 70 %, že se roztříští, energetická salva neprojde vůbec. Platí
  to oběma směry, vlastní klín cloní i vlastní baterie. AUTO v té poloze nepálí.
- **Odvalená loď** má klín natočený do strany, shora a zdola má proto obnažené boky.
  Kleště „jeden v rovině, druhý shora" odvalení prolomí.
- Hrdlo a záď jsou kužele kolem přídě v prostoru: křižovat T jde i shora.
- Pole asteroidů je koule, jde přeletět nebo podletět, ovšem bez krytu.

Rozkazy: `setCourse.dest.z` (výška cíle), `intercept.dz` (nálet o tolik km nad
nebo pod cíl). Nic dalšího UI nepotřebuje.

## 3D mapa bitvy (`src/ui/plot.ts`, `src/ui/plot3d/`)

- Kamera: tažení pravým tlačítkem nebo dvěma prsty natáčí a naklání, kolečko a
  sevření přibližuje až k lodi, tlačítko a klávesa vrátí pohled shora. Pohled
  přesně shora vypadá a ovládá se jako dnešní mapa.
- Každý objekt mimo rovinu má svislici k rovině a číslo výšky. Rovina má mřížku.
- Zblízka jsou lodě skutečné 3D modely z bojové kamery, z dálky značky.
- Kurz: klik do roviny, pak tažením nahoru nebo dolů výška; na telefonu posuvník.
  Rychlé rozkazy: nálet shora, nálet zdola, srovnat výšku s cílem, zpět do roviny.
- Mapa ukáže kužel klínu vybraného cíle a slovem, když je palba „do klínu".
- Bez WebGL a s vypnutým 3D zůstane všechno ovladatelné na plátně.

## Nepřítel ve výšce (`src/sim/ai.ts`, `velitele.ts`, mise)

- Výšku používají jen velitelé, kterým to povaha nebo mise dovolí. Mise 0–3 zůstanou
  rovinné, výška se učí v misi 4 a naplno přijde od mise 5.
- Nepřítel nesmí zůstat viset ve slepém kuželu: srovná výšku, aby mohl střílet.
- Obtížnost každé mise zůstane v dnešním pásmu, měří se simulací před a po.

## Hvězdná mapa (`src/ui/mapa`, `src/ui/mezimise`, `src/data`)

- **Cesta:** k další misi vedou dvě až tři trasy. Každá má cenu ve dnech a dílech
  a následek pro začátek mise, který hráč vidí předem (výška a směr příletu, náskok,
  průzkum, riziko střetu cestou). Výchozí trasa = dnešní začátek mise, zdarma.
- **Flotila a zásoby:** flotila někde stojí. Dílů je omezeně, sklady jde přesunout do
  vyčištěných soustav a hlídat eskortou. Vzdálenost od skladu určuje cenu v doku.
- **Prohlídka:** přiblížením k soustavě se otevře její 3D pohled: hvězda, planety,
  stanice, vraky z minulé bitvy a co víme o nepříteli.
- Kdo nic nezvolí, nesmí mít slabší flotilu než dnes a nikdy se nezasekne.

## Společné

- Svět je vlastní, žádné pojmy z cizích knih. Texty česky i anglicky, bez hlasu.
- Počítač i telefon (780 × 390 a 390 × 780). Nic placeného.
