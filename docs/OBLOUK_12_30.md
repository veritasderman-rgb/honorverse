# Příběhový oblouk misí 12–30

Závazný podklad pro autory misí. Herní jádro každé mise je v [CAMPAIGN_30.md](CAMPAIGN_30.md), postavy v [POSTAVY.md](POSTAVY.md), tón v [DIALOGY.md](DIALOGY.md).

## Kde jsme

Mise 11 je pět let po Cádizu (rok 427). Nový oblouk začíná druhý den po simulaci. Řetěz `requires` pokračuje: mise 12 vyžaduje 11.

**Proč admirál velí malé lodi.** Mírová smlouva zakazuje v demarkačním pásmu všechno nad křižník. Kdo tam chce velet, musí si vzít křižník. Rowan si ho vzal. Od mise 17 smlouva neplatí a lodě rostou.

**O čem to je.** První válka se ptala, jestli posádka vydrží. Druhá se ptá, co předá dál. Každé dějství má jednu větu, kterou nikdo neřekne nahlas:
- III: mír je jen hlídka, kterou nikdo nechce sloužit.
- IV: kdo už jednou přežil, má se koho bát ztratit.
- V: vyhrát a přestat jsou dvě různé věci.

## Posádka po pěti letech

| Kdo | Teď | Jak mluví | Oblouk 12–30 |
|---|---|---|---|
| **Halvorsen** | první důstojnice vlajky | „admirále“, krátké hotové věty, dál známkuje | Přivedla Soamese a neřekla proč. V 21 mu přikáže zůstat na umírající lodi, protože musí, a tentokrát se jde podívat, co se s ním stane. V 29 dostane nabídku vést Akademii. |
| **Havel** | v penzi, na palubě jako „civilní poradce“ | „šéfe“ (i admirálovi), loď je „holka“ | Od 12 ví, čí je Soames bratr, a mlčí. V 15 u Tharsis mu to řekne. Znovu se naučí slovo „vydrží“, poprvé ho řekne v 27 a je to pravda. |
| **Lindqvistová** | šéfinženýrka | „admirále“, omlouvá se strojům | Ve 23 se poprvé neomluví. |
| **Reyes** | taktická důstojnice | bez oslovení, údaj, údaj, tečka | Ve 12 řekne, že nepočítá. V 18 začne znovu. V 28 počítá zachráněné, ne mrtvé. |
| **Okafor** | poručík, šéf spojení | „admirále“ se mu plete s „pane“ | Umí už mlčet a učí to Soamese. Ve 28 je to on, kdo rozkáže ticho na všech kanálech. |
| **Viktor Soames** (nový, id `soames`) | praporčík u kormidla a senzorů | „pane admirále“, drzý, rychlý, ptá se proč | Mladší bratr Soamese, který zůstal v zadním prstenci Bastionu (mise 6). Neví, že Havel ten den řekl „to vydrží“. Od vzdoru k tomu, že v 30 velí první vlastní hlídce. |
| **MacAllan** (id `claymore`) | jen když přežil misi 8 (`choice:m08:kryl`) | biblicky | Mise 20 a 27. Když padl, velí Claymoru II jeho sestra Morag MacAllanová (id `morag`): stejný patos, ale rozkazy čte. |
| **Wessexová** (id `admiral`) | první námořní lordka | suchá, zdvořilá | V 16 zakáže střílet první, ve 29 pošle rozkaz bez podpisu a řekne proč. |

**Protivníci**
- **Generál-komodor Baltasar Queipo** (id `queipo`), tvář junty. Mluví v tiskových zprávách, o sobě ve třetí osobě. Střetnutí 17, 21, 25, 29. Bojuje dobře. To je na něm to nejhorší.
- **Komisařka Pilar Ortizová** (id `ortizova`). Dřív hlídala Arriagu. Krátce, bez frází, od chvíle kdy fráze přestaly platit.
- **Tadeo Arriaga** (id `rival`). Žije, když ho hráč v misi 10 nezničil (`choice:m10a:zije`). Jinak (`choice:m10a:mrtev`) po něm zůstal zápisník a jeho roli v 26 a 29 přebírá Ortizová. Obě větve musí být stejně silné.

**Zkouška repliky:** zakryj jméno. V boji nejvýš dvě věty. Avalon bez patosu.

## Dějství III: Studená válka (rok 427)

| Mise | Loď | Co se stane s lidmi |
|---|---|---|
| **12 Lov na Krakena** | ANS Aurora (CL) + návnadový konvoj | Soamesův první den. Ptá se, proč admirál honí piráty; Halvorsen: „Protože to nikdo jiný nechtěl.“ Kraken má imperiální rakety, letošní. Havel tu munici pozná podle konzervačního tuku. |
| **13 Tichá pošta** | neozbrojený kurýr ANS Vlaštovka | Bez zbraní, jen ticho. Okafor učí Soamese poslouchat. **Volba před misí (m13):** vzít na palubu civilní zprávy od rodin z Pomezí, nebo letět nalehko. |
| **14 Karanténa** | 2× DD, velí se z Dauntless | Kdo je běžec a kdo jen vystrašený kapitán? Soames chce střílet. Kapitán neutrála je starý známý z konvoje mise 2 (Argonaut, pokud přežil misi 2, jinak jeho sesterská loď). **Rozhodnutí v misi (m14):** ozbrojený běžec zastaven bez výstřelu, nebo zničen. |
| **15 Hřbitov u Tharsis** | Bastion, případně sesterská Hradba, když Bastion padl | Vraky eskadry z mise 6. Havel jmenuje čtyři: Brandt, Ilić, Vokounová, a pak se podívá na Soamese. Poslech se skrývá za trupem Vytrvalé. Po misi nejdelší scéna dějství, mluví Havel a Soames. Soames neodpustí hned. |
| **16 Incident Almadén** | Praporec + 2 CL (smlouva porušena jimi první) | Nesmíš střílet první. Queipo provokuje v přenosu pro noviny. **Volba před misí (m16):** pustit náš přenos ven taky, nebo mlčet. Konec: caudillo Salazar je mrtev, vládne junta. |

## Dějství IV: Druhá válka (rok 427–428)

| Mise | Loď | Co se stane s lidmi |
|---|---|---|
| **17 První úder** | eskadra 4 CA, studené klíny | Přepad na kotvišti v neděli. Lindqvistová startuje prstence a omlouvá se jim. Soames drží kormidlo, protože kormidelník nedoběhl. |
| **18 Konvoj smrti** | 2 DD + 6 obchodníků | Reyes začne znovu počítat. **Rozhodnutí v misi (m18):** ztráty konvoje do dvou lodí, nebo víc. |
| **19 Meteorický déšť** | Praporec | Udeř a zmiz. Halvorsen poprvé nechá Soamese spočítat únikovou dráhu a neopraví ji. Je v ní chyba, řekne mu ji až po misi. |
| **20 Bratrská pomoc** | kaledonská eskadra | Cizí lodě, horší elektronika, žalmy. MacAllan nebo Morag. **Volba před misí (m20):** velet po avalonsku, nebo je nechat bojovat po svém (jiná výchozí formace a postoj). |
| **21 Ztracená stěna** | Vladař, poškozený | Mise 6 v měřítku stěny. Halvorsen vydá rozkaz, který v misi 6 podepsala jen perem, tentokrát osobně. Soames ho splní. Přežije, zraněný (pokud mise vyhrána). |
| **22 Past na lovce** | CL + návnada, posily hyperskokem | Soames na ošetřovně velí přes interkom Okaforovi, což oba těší víc, než přiznají. Černý humor po 21. |
| **23 Pevnost Sevilla** | stěna + plošiny | Lindqvistová: „Neomlouvám se jí. Omluvím se až těm, co ji postavili.“ **Volba před misí (m23):** varovat civilní doky, nebo útočit bez varování. |

## Dějství V: Protiofenzíva a konec (rok 429)

| Mise | Loď | Co se stane s lidmi |
|---|---|---|
| **24 Záchrana Hermes II** | rychlá skupina | Zajatecký tábor. Hermes z mise 4: když tehdy zachráněn, radista z něj je mezi zajatci a pozná Okaforův hlas; jinak je tam seznam čtrnácti jmen, který někdo vyškrábal do zdi. |
| **25 Souboj admirálů** | Vladař proti Queipovu IDS Caudillo | Duel. Queipo uteče nebo odletí poškozen, neumírá. Poprvé mluví v první osobě. |
| **26 Přeběhlík** | CL | Arriaga (nebo Ortizová s jeho zápisníkem) přebíhá i s lodí. **Rozhodnutí v misi (m26):** věřil jsi, nebo ne. Zápisník obsahuje obranu Dorady. |
| **27 Dlouhá noc** | stěna 25 na 25 | Největší bitva. Havel řekne „vydrží“ a drží. Kaledon zpívá. |
| **28 Spálená země** | eskadra | Junta při ústupu pálí vlastní kolonie. Okafor přikáže ticho, aby byly slyšet nouzové majáky. Reyes počítá zachráněné. **Rozhodnutí v misi (m28):** kolonie zachráněny, nebo ne všechny. |
| **29 Dorada** | invazní flotila | Finále. Queipo nabídne kapitulaci, když mu zaručíš beztrestnost. **Dva konce (m29):** `kapitulace` (válka skončí dnes, Queipo se jednou objeví v rádě obchodní banky) a `znicen` (vlajková loď padne, s ní osm set lidí, kteří se chtěli vzdát). Zpráva Wessexové: rozhodnutí je na tobě a ona to napsala do protokolu. Arriaga nebo Ortizová přebírá hlavní město bez výstřelu. |
| **30 Poslední hlídka** | ANS Dauntless | Tichá zrcadlová mise k misi 1: celní hlídka u Strážné brány, tři nákladní lodě ke kontrole, jedna drží divný kurz. Není v ní nic. Zemědělské stroje jsou zemědělské stroje. Velí Soames, Rowan je host. Hráč zastavuje a kontroluje, nikdo nestřílí, střelba je porážka. Poslední replika kampaně patří Halvorsen: řekne známku. |

## Pravidla pro autory

1. Id `missionNN`, soubor `src/data/missions/missionNN.ts`, scény `src/data/posadka/scenyNN.ts`, registrace v `missions/index.ts`, `posadka/index.ts`, `campaign.ts`, `story.ts`, `briefings.ts`, `score.ts` (par), `leaderboardRules.ts`.
2. V každé misi mluví aspoň dvakrát Halvorsen, Havel nebo Lindqvistová, Reyes a Okafor; Soames od mise 12 aspoň jednou.
3. Po každé misi rozhovor 4–8 replik v každé větvi, po porážce 1–3. Před misí scéna tam, kde je volba.
4. Každá volba se ozve aspoň ve dvou pozdějších misích.
5. Nové repliky jsou zatím bez hlasu. Id `mNN-cX`, zápis do `docs/VO_LINES.md`, pak skripty gen-volines-en, gen-vo-script, vo-zastarale, gen-dialogy.
6. Mise musí jít vyhrát i prohrát a mít jasné „teď hrozí tohle, můžeš udělat tohle“. Ke každé test hratelnosti (automatický kapitán ji umí vyhrát, nečinný hráč ne, pokud to dává smysl).
7. Obtížnost: III uprostřed dosavadní škály, IV jako mise 7–9, V jako 9–10. Žádná mise nesmí vyžadovat bonusy posádky ani dok.
8. Délka jedné mise 10–25 minut hraní při běžné kompresi času.
