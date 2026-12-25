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

## Jak se píše
- Replika je řeč. Přečti ji nahlas; co by nikdo neřekl, přepiš. Jedna myšlenka, do 160 znaků, v bitvě do 110.
- Konkrétní věc místo velkého slova: hrnek, trubka, deka, teplota v ubikaci.
- Ne každá replika má pointu. Po vtipu ať je chvíli ticho. Mrtví, Alma, Lucerna a sešit se jmény jsou bez vtipu.
- V každé misi zazní, co chceme, proč teď a co ztratíme.
- Vyhýbat se: „ne X, ale Y“, trojicím, trpnému rodu (smí jen Moll), slovesným podstatným jménům, zbytečnému „můj, svůj“, poučení na konci.
- Vtip s razítkem, kolonkou, výkazem nebo formulářem patří úřadu: Moll, Mrázové, Radě. Varga ho smí nejvýš jednou za kapitolu a jen když něco říká.
- České uvozovky „ “, v replikách žádné pomlčky, výpustka jen u nedořečené věty.

## Hlasy
- **Varga**: krátké přesné věty, sucho. Všímá si, kdo nespal a co leží na stole. Cit pozná hráč z toho, co udělá: zapne někomu pás, jde křičet do skladu. Sešit se jmény není nikdy vtip.
- **Šíp**: rychle, skáče si do řeči, dvacky a sázky. Čím víc se bojí, tím víc mluví. S Danielem mluví jako malý kluk.
- **Haas**: s loděmi něžně („holka“), s lidmi pár slov. Ruce, zvuky, teplo. Žádná ironie.
- **Roth**: nejkratší věty ze všech. Řekne fakt a mlčí. Nikdy nevykřikne.
- **Reyes**: popisuje, co slyší, kdo zní jak a kde je ticho. Přeruší se, když je toho moc.
- **Rook**: obchodnická řeč, „vaše admirálstvo“, příplatky. Když jde o lidi, obchod z řeči zmizí.
- **Krahe**: pomalu, celé věty, zdvořile. Teploty, minuty, rajčata. Nikdy nezvýší hlas a nežertuje.
- **Brandl**: „prosím“, souvislé věty, přizná i to, co ho usvědčuje. O sobě lepší mínění nemá.
- **Halm**: dědeček s hrnkem. „Děti.“ Ptá se. Nejdřív na lidi.
- **Tove**: devatenáct let. Plácne to. „Hej“, „fakt“. O mámě jednou větou.
- **Ragna**: úsečně, zima a teplo, posměch úředníkům. Zraněná je tam, kde přestane být vtipná.
- **Moll**: paragrafy a podstatná jména, klidný hlas. Jediná smí mluvit úředně.
- **Dorn**: všechno je parkování. Omlouvá se.
- **Daniel**: pohoda řemeslníka. Čím je hůř, tím menší z toho dělá věc.
- **Jitka**: směna, lodě, čas. Bruna miluje a komanduje.
- **Mrázová**: archiv, úřední hodiny, žádná úcta k admirálům.
- **Alma**: dítě, které podává hlášení. Nic nevysvětluje.
- **Vypravěč**: datum, místo, jedna přesná věc. Nikdy nehodnotí.
