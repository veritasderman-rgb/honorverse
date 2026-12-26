# Živá flotila

Cíl: hráč si po hodině pamatuje jméno lodi, ne číslo svazu. Hlavní místo je Průlom, tažení ji používá také.

## Jmenovité lodě
- Každý svaz má 2–4 lodě se jménem a kapitánem, celá flotila 12–28. Loď je stálý index v `Svaz.lode[]`, takže scéna i záznam ji poznají.
- `Lod { id, jmeno, trida, svaz, index, kapitan, bitev, znicila, jizvy[], rysy[], stav: 'slouzi'|'padla', konec? }`
- Zničení se počítá z událostí `ztrata` (index) a `bilance`. Zásluhy svazu se dělí deterministicky podle seedu.
- **Jizvy:** kdo ji poškodil, v kterém systému a v kolikátém kole. Zůstanou na trupu i v kartě.
- **Rysy** se získávají skutkem, ne body: *Vydržela sama* (poslední ze svazu), *Lovkyně*, *Štít konvoje*, *Dvakrát pohřbená*… Rys dává svazu malou, čitelnou výhodu a nejvýš dva rysy na loď. Některé mají i stinnou stránku.
- **Ztráta:** padlá loď má poslední větu v hlášení, zapíše se do Síně padlých a její jméno může zdědit nová loď s polovinou jednoho rysu.

## Průlom jako hlavní režim
- **Boj se musí vyplatit:** porazit pronásledovatele získá čas, palivo a ocel. Cíl na střední: bojovný i kličkující styl 40–60 % návratů, přímý pod 25 %. Těžká kolem 25 %.
- **Trvalý postup do šířky, ne do síly:** odemykají se velitelé, počáteční flotily, sestavy a události podle toho, co hráč dokázal. Nic nezvyšuje čísla.
- Loď, která se vrátila domů, může v další výpravě letět jako veterán (nejvýš jedna).
- Menu: Průlom je první, tažení druhé.

## Smlouva (`src/flotila/`)
```ts
zalozLode(svazy, seed): Lod[]
poBitve(lode, zaznamy: ZaznamKola[], kde): { lode: Lod[]; zpravy: ZpravaLodi[] }
rysySvazu(lode, svaz): string[]                 // id vylepšení, která jádro umí
postup(): Postup; zapisVypravu(postup, v): { postup, odemceno[] }
```
Všechno je JSON a čisté funkce, staré uložení se doplní při načtení.
