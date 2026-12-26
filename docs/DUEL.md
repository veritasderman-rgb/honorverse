# Souboj na dálku

Cíl: pošlu odkaz, oba zadáme rozkazy, kolo se přehraje oběma. Bez účtu.

## Průběh
1. Vyzývatel zvolí velikost, místo a lhůtu (10 minut, den, tři dny) a dostane odkaz `/?souboj=<id>`.
2. Druhý otevře odkaz, napíše jméno, oba rozestaví flotilu. Stejné třídy a počty lodí, zrcadlové pole.
3. Rozkazy se zadají skrytě. Jakmile je mají oba, server kolo spočítá a oba si ho přehrají.
4. Kdo nestihne lhůtu, tomu rozkazy doplní štáb. Dvě zmeškaná kola za sebou = prohra.
5. Na konci odveta jedním tlačítkem.

## Pravidla bezpečnosti
- Počítá **server** (stejné jádro), prohlížeč jen ukazuje. Hráč dostane stav jen ze svého pohledu: skryté miny a neurčená výzbroj soupeře v odpovědi nesmí být ani v JSON.
- Rozkazy soupeře se vrátí až po spočítání kola.
- Hráč se prokazuje náhodným klíčem (32 bajtů) uloženým v jeho prohlížeči, v databázi je jen otisk SHA-256. Klíč nikdy není v adrese. Odkaz pro návrat na jiném zařízení ukazuje klíč jen za `#`.
- Všechny vstupy se ověřují proti schématu, velikost těla nejvýš 64 kB, omezení počtu požadavků na otisk adresy.
- Jméno 2–20 znaků, zobrazuje se jako text. Žádné volné zprávy, jen pevné věty („Dobrá bitva“).
- Osobní údaje: jen zvolené jméno. Nedohrané souboje se mažou po 60 dnech, dohrané po roce.

## Technika
- Databáze Neon, projekt `velkoadmiral` (Frankfurt), schéma v `db/001_souboje.sql`. Připojení `DATABASE_URL` jen na serveru.
- Funkce `api/souboj/*.ts` na Vercelu, `@neondatabase/serverless` přes HTTP. `vercel.json` se nemění.
- Pohled druhého hráče: `zrcadlo(stav)` otočí pole o 180° a prohodí strany i id, takže oba hrají jako `hrac`.
- `verze_pravidel` u souboje: když se pravidla změní, rozehraný souboj se dohraje bez trestu jako remíza, nebo podle staré verze, je-li stejná.
- Kolo se zapisuje v jedné transakci s podmínkou na číslo kola, aby se při dvou požadavcích naráz nespočítalo dvakrát.
- Čekání: dotaz po 4 s, když je okno vidět, jinak po minutě. Neaktivní databáze se uspí.
- Bez serveru (náhled, výpadek) tlačítko řekne, že souboj na dálku teď nejde, zbytek hry běží.
