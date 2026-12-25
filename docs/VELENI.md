# Velení záměrem

Cíl: kolo zadám do 20 sekund třemi rozhodnutími. Kdo chce, sáhne na jednotlivý svaz jako dosud.

## Křídla
- Flotila má nejvýš tři křídla: **Linie** (bitevní, křižníky), **Úder** (torpédovci, stíhači), **Clona** (fregaty, zbylí stíhači). Malá flotila má dvě. Rozdělení navrhne hra, hráč ho změní v rozestavení přetažením svazu.
- Křídlo má jeden **záměr** na kolo. Bez zásahu hráče platí minulý.

## Záměry (typ `Zamysl` v src/veleni/typy.ts)
| Záměr | Gesto | Co udělá |
|---|---|---|
| Udeřit | táhnu na nepřítele | přiblíží se na dostřel a pálí na cíl |
| Obejít | táhnu na nepřítele a zvolím shora / zdola | změní hladinu a zasáhne slabou stranu |
| Držet | táhnu na prázdno | přesune se a drží místo |
| Krýt | táhnu na vlastní křídlo | clona nad jiným křídlem |
| Stáhnout | táhnu za sebe k vlastnímu kraji | odlepí se, zachrání lodě |
- Jeden bod zásahu velení za kolo zůstává jako třetí druh rozhodnutí.
- Záměr přeloží štáb na `Rozkaz[]` svazů křídla (kam, formace, hladina, cíl, postoj). Překlad je deterministický a předem vidět.
- Ručně upravený svaz má zámeček a štáb na něj do konce kola nesahá.

## Rozhraní
- Výchozí režim ukazuje jen tři velké karty křídel, šipky záměrů a jeden odhad „ztratíme / zničíme“. Podrobnosti svazu se otevřou druhým ťuknutím na křídlo.
- Přepínač „Podrobně“ vrátí dnešní lištu. Pamatuje se.

## Smlouva
```ts
rozdelKridla(stav, strana): Kridlo[]
prelozit(stav, strana, kridla, zamysly, hotove: Rozkaz[]): Rozkaz[]
navrhniZamysly(stav, strana, kridla): Zamysl[]      // pro tlačítko Štáb i nováčka
odhadKridel(stav, kridla, rozkazy, zamery): ...
```
## Důkaz
- Jednoduchý bot, který volí jen záměry, vyhraje proti střední nejvýš o 8 bodů méně než plný štáb.
- Záměr „obejít“ má proti stěně lepší výsledek než „udeřit“, „krýt“ zmenší ztráty krytého aspoň o pětinu.
