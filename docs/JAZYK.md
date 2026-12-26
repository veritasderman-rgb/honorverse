# Jazyk hry

Platí pro všechno, co hráč čte. Příběh a zázemí drží `PRIBEH.md`, tady je, jak se to píše.

## Slovníček
| Pojem | Význam | Nepsat |
|---|---|---|
| svaz | skupina lodí jedné třídy pod jedním jménem, dostává rozkazy v bitvě | eskadra, jednotka |
| uskupení | několik svazů, které spolu letí po mapě systému (Průlom, přelety) | skupina, letka |
| flotila | všechno, co hráč má | armáda |
| křídlo | několik svazů, kterým hráč velí naráz: Linie, Úder, Clona | svaz |
| záměr | co má křídlo v kole udělat: udeřit, obejít, držet, krýt, stáhnout se | rozkaz (ten dostává svaz) |
| sestava | rozmístění celé flotily (Štít, Kleště…) | formace flotily |
| formace | tvar jednoho svazu (Stěna, Kužel, Koule, Rozptyl) | sestava svazu |
| hladina | výška v bitvě: Nahoře, Střed, Dole (s velkým písmenem) | patro, výška |
| výška | jen na mapě systému, ve světelných minutách | hladina |
| kolo | dvacet sekund boje; „v kole 4“, „4. kolo“ | tah |
| zásah velení | rozkaz za body velení (Soustředit palbu, Plný tah…) | schopnost |
| kousek | jednou za bitvu, patří veliteli | speciál, ulti |
| slabá strana | směr, odkud formaci rány bolí nejvíc | podélná palba |
| kontakt | cizí svaz nebo uskupení, dokud ho neurčíme | cíl |
| Maják | stanice, která drží průchod; vždy s velkým M | brána, portál |
| průchod | cesta skrz Maják | skok, tunel |
| střet | bitva z mapy: průlet, souboj, přepadení | |
| soupeř / nepřítel | soupeř je druhá strana, nepřítel jeden její svaz | oponent |
| Prstenec, Rada | dvě strany příběhu; „u Saturnu“, ne „na Prstenci“ | |

## Kdo koho oslovuje
- **Rozhraní hráči tyká** a říká věci rovnou: „Vyber svaz.“ „Na tenhle zásah nemáš body velení.“
- **Postavy hráči vykají** a říkají mu {osloveni}. I rada před misí a výuka, ty říká člověk.
- **Úkoly jsou v infinitivu**, stejně v poradě i v bitvě: „Vydržet do konce 5. kola.“
- Náznak u volby mluví za nás: „Rada nám to nezapomene.“ O hráči nikdy v minulém čase s rodem.
- Klikni (myš), ťukni (prst). Kde se to nerozlišuje: vyber.

## Věty s proměnnou
- Jméno svazu stojí v 1. pádě za slovem svaz, uskupení nebo loď: „svaz Jestřábi přišel o 3 lodě“, „proti uskupení Dluh“.
- Počty: 1 loď, 2 až 4 lodě, 5 a víc lodí. V úkolech `nLodi` (src/pribeh/pomoc.ts), v rozhraní `sklonuj` a `lodi` (src/ui/pomoc.ts). Kde by skloňování drhlo, číslo až za dvojtečku: „Posádky ve člunech: 3.“
- Hodiny ve 4. pádě: „o 1 hodinu blíž“.
- Kapitán může být žena: slovo „kapitán“ jen přes `postavaKapitana`.
- Krahe: Kraheho, Krahemu, Krahem; přídavné jméno Krahův. Tove, Moll, Reyes a Holt se neskloňují.

## Číslo v replice musí sedět vždycky
Hráč může vyhrát beze ztrát, nebo přijít skoro o všechno. Replika po bitvě proto neříká, kolik lodí padlo, ani jak těsné to bylo, pokud to nedrží podmínka nebo sama mise (Zvonice padne pokaždé). Svaz hrdiny mohl zaniknout a hrdina přežít: Haas mluví o Baště jen tam, kde to nevadí. Postava ví jen to, co viděla nebo jí někdo řekl.

## Jak se píšou dialogy
První verze zněla uměle: skoro každá replika končila pointou, všichni měli stejný suchý humor a vtipkovalo se i nad mrtvými. Proto platí:

1. **Každá scéna je střet.** Než ji napíšeš, řekni si, co kdo od druhého chce a proč to nedostane. Kde nikdo nic nechce, scéna nemá být.
2. **Odpovídá se na to, co zaznělo**: otázkou, odmítnutím, uhnutím k něčemu jinému. Replika, která by mohla stát sama na hrnku, je špatně.
3. **Žádné pointy.** Poslední věta repliky se zkusí škrtnout; když nic nechybí, ven. Žádná přirovnání, přísloví, slovní hříčky ani metafory.
4. **Vtip nejvýš jeden na misi**, jen od postavy, která by ho v té chvíli opravdu řekla, a ostatní na něj nemusí reagovat. Nad ztrátami nikdy.
5. **Cit se neříká, dělá se.** Varga pošle čluny potřetí. Nikdo nepopisuje, jak mu je.
6. **V boji věcně**: kdo, co, odkud, co s tím. Hláška musí hráči něco říct o bitvě. Osobní je jen to, na co si kdo stěžuje první.
7. **Co hráč ví, to mu nikdo nevypráví.** Vysvětluje se jen to, co by si lidé v té místnosti opravdu řekli.
8. **Mluvená čeština bez šaržování.** Celé věty i útržky podle situace, žádné „ehm“, žádné postavičky s jedním slovníkem.
9. Replika do 160 znaků, hláška do 70, scéna do 15 replik i s otázkou před volbou. Většinou je kratší lepší.

Kontrola: zakryj jména. Když nepoznáš, kdo mluví, nesmí za to moct vtip, ale to, co ten člověk chce.

## Kdo co chce a jak mluví
- **Varga** chce flotilu dostat domů a mít v tom pořádek. Mluví přesně a zdvořile. Nelže; když neví, řekne to.
- **Šíp** chce bratra zpátky. Mluví rychle a hovorově, na věci se ptá rovnou.
- **Haas** chce, aby lodě a lidé vydrželi. Mluví o technice, o ostatním jen prakticky.
- **Roth** chce, aby se říkalo nahlas, co co stojí. Krátce, čísla, bez omluvy.
- **Reyes** předává, co slyší, i když to nikdo nechce slyšet. Ptá se, co má odpovědět.
- **Rook** chce přežít a neprodělat. Smlouvá. Když jde o jeho lidi, přestane.
- **Krahe** chce splatit, co se stalo v zimě, a nemuset se za to stydět. Klidně, celé věty, neuhýbá, jen když jde o Halma.
- **Brandl** chce udržet Radu. Zdvořilý, vysvětluje, prosí.
- **Halm** nechce nikoho nechat za sebou. Na nepříjemnou otázku odpoví jinou.
- **Tove** chce domů a chce vědět, kdo zabil její matku. Mluví jako devatenáctiletá, bez obalu.
- **Ragna** chce, aby Rada platila. Rozkazuje, nevysvětluje.
- **Moll** chce poslušnost. Úředně, bez vtipu o úřadu.
- **Dorn** chce ochránit svoje kapitány. Civilista, bojí se a přizná to.
- **Daniel** chce, aby Adam odletěl. O sobě mluví, jen když se ho někdo zeptá.
- **Jitka** chce dokončit směnu a dostat lidi ven. **Mrázová** chce, aby ty spisy někdo konečně četl. **Alma** je dítě, které podává hlášení.
- **Vypravěč**: datum, místo, co se stalo. Nehodnotí.

Jména lodí a svazů: `JMENA.md`.
