# Nahrávací skript hlášek ve hře (VO — 2. sada)

Doplněk k `docs/VO_SCRIPT.md` (příběhové prology/epilogy — EN sada hotová).
Tohle jsou **hlášky UVNITŘ mise**: komunikace misí, situační hlásky posádky
a statická systémová hlášení. Vygenerováno ručně z
`src/data/missions/*.ts`, `src/sim/voice.ts`, `src/sim/crew.ts`,
`src/sim/engine.ts` a `src/sim/surrender.ts`.

## Jak nahrávat

- **Formát:** MP3 (mono, 96 kbps+); hra umí i `.m4a`/`.wav` se stejným jménem.
- **Umístění:** `public/audio/vo/lines/<id>-<jazyk>.mp3` — např.
  `m01-c3-en.mp3`, `crew-contact-2-en.mp3`. Id ber PŘESNĚ z tohoto skriptu;
  zapojení do hry (přehrání při události) přijde v navazujícím PR podle
  těchto id.
- Chybějící soubor hra tiše přeskočí — jde nahrávat po částech.
- **Priorita:** ① komunikace misí (§1 — nese příběh), ② hlásky posádky
  (§2 — slyšíš je v každé bitvě), ③ jednorázovky (§3), ④ systémové (§4,
  volitelné).
- Jazyk: hra je anglicky primárně — nahrávej **EN** sloupec; CS je originál
  (a titulky, dokud není sim přeložený).
- Pár hlášek má ve hře v textu dynamické číslo/jméno — VO verze je záměrně
  obecná (označeno „(VO obecná)"): audio zůstane pravdivé, přesné číslo řekne
  titulek.

## Mluvčí (obsazení)

| Klíč | Postava | Poznámka |
| --- | --- | --- |
| `comms` | Spojař | mladší hlas, rychlé hlášení |
| `tactical` | Taktický důstojník | věcný, úsečný |
| `xo` | První důstojník | klidná autorita |
| `engineer` | Inženýr | zadýchaný, praktický |
| `station` | Stanice / řízení provozu | rádiový filtr |
| `pirate` | Pirát | hrubý, výhrůžný |
| `rival` | Tadeo Arriaga | zdvořilý, přesný, bez zvýšení hlasu |
| `lindqvist` | Nora Lindqvistová | tichá, omluvná |
| `admiral` | Dame Alice Wessexová | klidná, suchá |
| `claymore` | Ewan MacAllan | kázání před bitvou |
| `skipper` | Kapitán Cygnusu | uražený živnostník |
| `enemy-captain` | Nepřátelský kapitán | chladný, formální |
| `governor` | Guvernér | státnický |

---

## §1 Komunikace misí

### mission01 — Hlídka u Strážné brány

**`m01-c1` · station**
- CS: Kontrola Brány volá Cygnus: „Nákladní lodi Cygnus, vypněte klín a připravte se na celní kontrolu. Dauntless je na cestě k vám."
- EN: Gate Control to Cygnus: "Freighter Cygnus, strike your wedge and stand by for customs inspection. Dauntless is on her way to you."

**`m01-c2` · skipper**
- CS: Cygnus: „Kontrolo, vezeme zemědělské stroje a máme skluz. Tohle si vyřídíme s vaším guvernérem — nezdržujte nás."
- EN: Cygnus: "Control, we're hauling farm machinery and we're behind schedule. We'll take this up with your governor — don't hold us up."

**`m01-c3` · comms**
- CS: Pane, ten Cygnus mluví slušně, ale šifruje to vojenskou třídou D, a tu si traktorista nepořídí, teda leda že by ty traktory střílely. Můžu se plést, ale já se fakt nepletu.
- EN: Sir, Cygnus is being very polite, but he's encrypting in military class D, and no tractor salesman can afford that, well, not unless the tractors shoot back. I could be wrong, except I'm really not.

**`m01-c4` · comms**
- CS: Cygnusi, zastavte a vypněte klín! A nic, pane, vůbec nic, oni mi normálně zavěsili, takhle se přece traktory nevozí.
- EN: Cygnus, heave to and strike your wedge! And nothing, sir, not a thing, they actually hung up on me, nobody hauls tractors like that.

**`m01-c5` · tactical**
- CS: Plný tah: my přibereme 306 kilometrů za sekundu každou minutu, on 247. Minuta čekání teď, statisíce kilometrů u hyperlimitu.
- EN: Full throttle: we gain 306 kilometres per second every minute, he gains 247. One minute's delay now, hundreds of thousands of kilometres at the hyper limit.

**`m01-c6` · xo**
- CS: Nebrzděte, kapitáne. Proletíme kolem něj, salva zdědí naši rychlost a jeho obraně nezbude čas.
- EN: Don't brake, Captain. We fly past him, the salvo inherits our speed and his defences run out of time.

**`m01-c7` · xo**
- CS: Na osmdesát procent bychom ho nedohonili, kapitáne. Plný tah oslabí boční štíty, ale on skoro nemá čím střílet.
- EN: At eighty percent we would not catch him, Captain. Full throttle weakens the sidewalls, but he has next to nothing to shoot with.

**`m01-c8` · tactical**
- CS: Milion kilometrů. Obrana cíle stihne jeden pokus, my tři rakety na bok.
- EN: One million kilometres. The target's defence gets one attempt, we get three missiles per broadside.

**`m01-c9` · station**
- CS: Kontrola Brány: „Cygnus kapituloval a vypnul klín. Výsadková četa je na cestě — výborná práce, Dauntless."
- EN: Gate Control: "Cygnus has surrendered and struck her wedge. The boarding party is on its way — fine work, Dauntless."

**`m01-c10` · tactical**
- CS: Hmotnost Cygnusu sedí na dvě procenta. Kompenzátor je o dvě třídy silnější, než ten trup potřebuje.
- EN: Cygnus's mass checks out to two percent. Her compensator is two classes stronger than that hull needs.

**`m01-c11` · xo**
- CS: To byla první užitečná věta, kterou od vás dnes slyším, praporčíku Okafore. Kapitáne, čekám na kurz.
- EN: That was the first useful sentence I have heard from you today, Ensign Okafor. Captain, I am waiting for a course.

**`m01-c12` · engineer**
- CS: Štíty holce klidně odložte, stejně ji škrtí v ramenou. Jen mi ji nežeňte přes stovku, šéfe, to pak prstence zpívají a není to veselá písnička.
- EN: Go on, let the old girl drop her shields, they pinch her shoulders anyway. Just don't run her past a hundred, skipper, the rings start singing and it's not a cheerful tune.

**`m01-c13` · engineer**
- CS: Julesi, ta nová první důstojnice mi přeměřila vůli u ventilů. Seděla na mikron a ona se tvářila, že jsem ji zklamal.
- EN: Jules, that new first officer re-measured the clearance on my valves. It was right to the micron, and she looked at me like I'd let her down.

**`m01-c14` · xo**
- CS: Máte otevřený interkom, šéfinženýre. Zklamal mě až ten hrnek na reaktoru.
- EN: Your intercom is open, Chief. What let me down was the mug on the reactor.

### mission02 — Konvoj Pomezím

**`m02-c1` · comms**
- CS: Tak je to jistý, pane, piráti si v éteru čtou náš manifest, i s pořadím beden. Půjdou po obchodnících, ne po nás.
- EN: It's certain, sir, the pirates are reading our manifest over the air, crate by crate. They'll go for the freighters, not for us.

**`m02-c2` · pirate**
- CS: „Konvoji Pomezím: vypněte stroje a opusťte lodě, a možná vás necháme dýchat. Ta plechovka od námořnictva vás nezachrání."
- EN: "Convoy through the Marches: shut down your drives and abandon ship, and maybe we'll let you keep breathing. That Navy tin can won't save you."

**`m02-c3` · comms**
- CS: Argonaut volá: „Doprovode, kde jste?! Máme impelerové kontakty ze dvou stran — proboha, vraťte se ke konvoji!"
- EN: Argonaut calling: "Escort, where are you?! We have impeller contacts from two sides — for God's sake, get back to the convoy!"

**`m02-c4` · tactical**
- CS: Tři cíle, dva vektory. Plošina má šest raket: na prvního, zblízka.
- EN: Three targets, two vectors. The pod holds six missiles: for the first one, up close.

**`m02-c5` · xo**
- CS: Zůstaňte mezi nimi a konvojem, kapitáne. Kdo se nechá vytáhnout, přijde o náklad i o práci.
- EN: Stay between them and the convoy, Captain. Whoever lets himself be drawn out loses the cargo and the job.

**`m02-c6` · engineer**
- CS: Ty bárky táhnou jak líná telata, šéfe. Holka se vedle nich stydí, že umí běhat.
- EN: Those scows pull like lazy calves, skipper. The old girl's embarrassed she knows how to run.

**`m02-c7` · tactical**
- CS: Jeden kontakt. Na konvoj se čtyřmi loděmi a eskortou je to o dva míň, než dává smysl.
- EN: One contact. For a convoy of four with an escort, that is two fewer than makes sense.

**`m02-c8` · xo**
- CS: Zpět ke konvoji, kapitáne. Ať zkrátí vzdálenost oni.
- EN: Back to the convoy, Captain. Let them close the range.

**`m02-c9` · engineer**
- CS: Boční štíty jsou nahoře a holka má vztek. Teď ji nechte kousat, šéfe.
- EN: Sidewalls are up and the old girl's angry. Let her bite now, skipper.

**`m02-c10` · comms**
- CS: Argonaut hlásí, že to čekali, pane, drží se u sebe a ten jejich kapitán mi normálně poděkoval!
- EN: Argonaut says they were expecting it, sir, they're holding together and that captain of theirs actually thanked me!

### mission03 — Q-ship

**`m03-c1` · comms**
- CS: Mercator: „Díky, že jste tu, Dauntless, přední prstenec sotva drží pohromadě. Zůstaňte prosím blízko, ať nás máte na dosah, kdyby se něco utrhlo."
- EN: Mercator: "Thank you for coming, Dauntless, the forward ring is barely holding together. Please stay close, so you can reach us if something breaks loose."

**`m03-c2` · enemy-captain**
- CS: „Vaše Království si myslí, že mu Pomezí patří, a tohle je odpověď Impéria, Dauntless. Doufám, že jste si užili eskortní službu."
- EN: "Your Kingdom thinks the Marches belong to it, and this is the answer of the Empire, Dauntless. I do hope you enjoyed escort duty."

**`m03-c3` · comms**
- CS: Mercatore, složte zbraně a vypněte klín! No, tak odpověděli, pane, raketama.
- EN: Mercator, lay down your arms and strike your wedge! Well, they answered, sir, with missiles.

**`m03-c4` · xo**
- CS: Otevřete vzdálenost na dva a půl milionu, hned. Jsme rychlejší, kapitáne, tak ať střílí zdaleka, dokud má co.
- EN: Open the range to two and a half million, now. We are faster, Captain, so let him shoot from far off until he runs dry.

**`m03-c5` · comms**
- CS: Hledal jsem Mercatora v rejstříku, pane, a on tam není, teda ani jako vrak, ani jako dluh. Každá loď má přece aspoň dluh.
- EN: I looked Mercator up in the registry, sir, and she isn't there, I mean not as a wreck, not even as a debt. Every ship has at least a debt.

**`m03-c6` · engineer**
- CS: Kapitáni z konvoje nám nechali v doku bednu pomerančů, šéfe. Prý za to, že jste jim neřekl, že to bude dobrý.
- EN: The convoy masters left us a crate of oranges at the dock, skipper. Say it's for not telling them it'd be fine.

**`m03-c7` · xo**
- CS: Kapitáni z konvoje si stěžovali Admiralitě, že jsme o pirátech věděli a mlčeli. Mají pravdu, kapitáne.
- EN: The convoy masters have complained to the Admiralty that we knew about the pirates and said nothing. They are right, Captain.

**`m03-c8` · engineer**
- CS: Že mu kulhá prstenec, šéfe? Já kulhavej prstenec poznám po hlase a tenhle si zpívá.
- EN: Limping ring, my foot, skipper. I know a limping ring by its voice and that one's singing.

**`m03-c9` · tactical**
- CS: Mercator: tři miliony tun. Obchodník té délky má mít čtyři.
- EN: Mercator: three million tons. A freighter that long should have four.

**`m03-c10` · xo**
- CS: Držte odstup dva a půl milionu, kapitáne. Zdvořilost se dá projevit i na dálku.
- EN: Keep two and a half million between us, Captain. Courtesy works at a distance too.

**`m03-c11` · tactical**
- CS: Pět šachet na bok proti našim třem. Jeho zásobníky jsou mělčí.
- EN: Five tubes a side against our three. His magazines are shallower.

### mission04 — Tichý pozorovatel

**`m04-c1` · comms**
- CS: Zachycené nouzové volání: „…tady kurýr Hermes, pohon vyřazen, driftujeme… kyslík na dva dny… prosím, slyší nás někdo?"
- EN: Intercepted distress call: "…this is courier Hermes, drive disabled, we're drifting… oxygen for two days… please, is anyone hearing us?"

**`m04-c2` · rival**
- CS: IDS Rigel na všech frekvencích: „Neznámá lodi, jste v prostoru Doradského impéria, vypněte pohon a vzdejte se. Druhá výzva nebude."
- EN: IDS Rigel on all frequencies: "Unknown ship, you are in space of the Dorado Empire, cut your drive and surrender. There will be no second call."

**`m04-c3` · engineer**
- CS: Reaktor jsem ztlumil, že si holka jenom pobrukuje. Kdo kýchne, šéfe, toho vysadím.
- EN: I've turned the reactor down till the old girl's only humming. Anyone sneezes, skipper, I'm putting them off.

**`m04-c4` · xo**
- CS: Na trysky máme pět gé. Kurz opravujte s hodinovým předstihem, kapitáne.
- EN: On thrusters we have five gees. Correct your course an hour ahead, Captain.

**`m04-c5` · rival**
- CS: Řízení Cádiz, tady Rigel, kapitán Arriaga. Stín bez klínu, směr nula dva sedm, zapište čas.
- EN: Cádiz Control, this is Rigel, Captain Arriaga. A shadow without a wedge, bearing zero two seven; log the time.

**`m04-c6` · comms**
- CS: Řízení mu řeklo, že tam nic není, pane. A on, ať to tedy zapíšou jako nic, i s časem… to jsme my, ten stín?
- EN: Control told him there's nothing there, sir. And he said fine, log it as nothing, with the time… that shadow, is that us?

**`m04-c7` · tactical**
- CS: My.
- EN: Us.

**`m04-c8` · tactical**
- CS: Doky na čtyřicet trupů. Pro hlídku tří lodí.
- EN: Docks for forty hulls. For a picket of three.

**`m04-c9` · xo**
- CS: Rozkaz zní zmapovat a zmizet. Hermes v něm není, kapitáne, takže to bude vaše rozhodnutí a váš podpis.
- EN: The order says map and vanish. Hermes is not in it, Captain, so it will be your decision and your signature.

**`m04-c10` · comms**
- CS: Čtrnáct lidí, pane. Oni mi tam řekli všech čtrnáct jmen, já to ani nechtěl vědět.
- EN: Fourteen people, sir. They gave me all fourteen names, I didn't even want to know.

**`m04-c11` · engineer**
- CS: Čtrnáct hladovejch krků na palubě, šéfe. Ať na nic nesahají a hlavně ať nikdo netancuje.
- EN: Fourteen hungry mouths aboard, skipper. They're to touch nothing, and nobody dances.

### mission05 — Stanice Zeta

**`m05-c1` · station**
- CS: Stanice Zeta: „Bastione, vidíme je taky. Tři tisíce lidí na palubě spoléhá, že je nepustíte blíž."
- EN: Station Zeta: "Bastion, we see them too. Three thousand people aboard are counting on you not to let them any closer."

**`m05-c2` · pirate**
- CS: „Stanice Zeta, tohle je poslední nabídka: otevřete doky a vydejte sklady, nebo je rozbijeme i s vámi."
- EN: "Station Zeta, this is the last offer: open your docks and hand over the stores, or we break them open with you inside."

**`m05-c3` · comms**
- CS: Nestřílet, pane, ten čtvrtý je Meridian, unesený, jsou tam lidi! Já je slyším, oni tam zpívají dětem, proboha nestřílet!
- EN: Don't shoot, sir, the fourth one's Meridian, hijacked, there are people on her! I can hear them, they're singing to the kids, for God's sake don't shoot!

**`m05-c4` · xo**
- CS: Meridian je pryč. Dvě stě lidí, a ten rozkaz byl náš, kapitáne.
- EN: Meridian is gone. Two hundred people, and the order was ours, Captain.

**`m05-c5` · comms**
- CS: Radista z Hermes mi poslal obrázek od dcery, pane. Je na něm Aurora, teda má kola a kouří, ale je to ona.
- EN: The radioman from Hermes sent me a picture his daughter drew, sir. It's Aurora, I mean she's got wheels and a chimney, but it's her.

**`m05-c6` · comms**
- CS: Hermes vysílal ještě dva dny, pane. Já ho poslouchal, někdo přece musel.
- EN: Hermes went on transmitting for two more days, sir. I listened, well, somebody had to.

**`m05-c7` · engineer**
- CS: Tak tohle je Bastion, šéfe. Hrubá, široká a poslouchá na první slovo, s tou se dá zestárnout.
- EN: So this is Bastion, skipper. Rough, wide, and she does what she's told first time; a man could grow old with her.

**`m05-c8` · tactical**
- CS: Protirakety: 420. Vlny: nevíme.
- EN: Counter-missiles: 420. Waves: unknown.

**`m05-c9` · xo**
- CS: Zůstaňte u stanice, kapitáne. Od obranného úkolu se neodbíhá za slávou.
- EN: Stay with the station, Captain. One does not leave a defence to go looking for glory.

**`m05-c10` · tactical**
- CS: Rozestupy drželi na kilometr přesně. Piráti takhle nelétají.
- EN: They held their spacing to the kilometre. Pirates do not fly like that.

**`m05-c11` · engineer**
- CS: Záplatuju za jízdy, šéfe. To vydrží, slibuju, a kdyby ne, tak vám to osobně přijdu vysvětlit.
- EN: I'm patching her on the run, skipper. She'll hold, that's a promise, and if she doesn't I'll come and explain in person.

**`m05-c12` · xo**
- CS: Cíle rozdělte ručně, kapitáne. Přesně na tu chybu čekají, i s titulkem.
- EN: Assign targets by hand, Captain. That is the mistake they are waiting for, headline and all.

### mission06 — Ústup od Tharsis

**`m06-c1` · engineer**
- CS: Zadní prstenec kulhá a víc mi holka nedá. Nedivím se jí, šéfe, dneska už toho odnesla dost.
- EN: Aft ring's limping and that's all the old girl will give me. Can't blame her, skipper, she's carried enough for one day.

**`m06-c2` · comms**
- CS: Vytrvalá a Naděje, kódy sedí, pane, oni žijí! Jenom ten signál je 40 ms mimo protokol, a Vytrvalá nikdy nebyla mimo ani o jednu.
- EN: Vytrvalá and Naděje, the codes are good, sir, they're alive! It's just the signal's forty milliseconds off protocol, and Vytrvalá was never off by even one.

**`m06-c3` · rival**
- CS: Kapitán Arriaga, IDS Pollux. Jméno Vytrvalá jsem si jen půjčil, kapitáne Rowane, její posádka už ho nepotřebuje.
- EN: Captain Arriaga, IDS Pollux. I have only borrowed the name Vytrvalá, Captain Rowan; her crew no longer needs it.

**`m06-c4` · comms**
- CS: Já to slyšel, pane. Slyšel jsem to a řekl jsem to moc potichu.
- EN: I heard it, sir. I heard it and I said it too quietly.

**`m06-c5` · tactical**
- CS: Tři lodě za zádí, 35 milionů kilometrů. Přibližují se o tisíc za sekundu.
- EN: Three ships astern, 35 million kilometres. Closing at one thousand per second.

**`m06-c6` · xo**
- CS: Pravý boční štít druhou salvu neunese. Vypusťte návnadu, kapitáne, dřív než k nám doletí první.
- EN: The starboard sidewall will not take a second salvo. Deploy a decoy, Captain, before the first one reaches us.

**`m06-c7` · comms**
- CS: Volám eskadru dokola, pane, Vytrvalou, Naději, kohokoli. Na tom kanálu slyším jenom sebe.
- EN: I keep calling the squadron, sir, Vytrvalá, Naděje, anybody. The only voice on that channel is mine.

**`m06-c8` · tactical**
- CS: Eskadra měla sedm lodí. Počítám jednu.
- EN: The squadron had seven ships. I am counting one.

**`m06-c9` · engineer**
- CS: Vokounová, podej mi ten… Nic. Prstenec drží.
- EN: Vokounová, pass me the… Never mind. The ring is holding.

**`m06-c10` · engineer**
- CS: Rozladěný vysílač má po takovém dni každý. Oni mají doktora, šéfe, a já dole pět lidí, co ho potřebujou.
- EN: After a day like this everyone's transmitter is off. They've got a doctor, skipper, and I've got five people down here who need one.

**`m06-c11` · tactical**
- CS: Dva lehké křižníky, klíny čisté. Poškození po Tharsis: nula.
- EN: Two light cruisers, clean wedges. Damage since Tharsis: zero.

**`m06-c12` · xo**
- CS: Strojovna jim věřit chce, spojař nemůže. Rozhodnout musíte vy, kapitáne.
- EN: Engineering wants to believe them, comms cannot. The decision has to be yours, Captain.

**`m06-c13` · rival**
- CS: Kapitán Arriaga, IDS Pollux. Čtyřicet milisekund, kapitáne Rowane, zapíšu si, že u vás někdo poslouchá.
- EN: Captain Arriaga, IDS Pollux. Forty milliseconds, Captain Rowan; I shall make a note that someone over there is listening.

**`m06-c14` · comms**
- CS: On o té chybě věděl, pane. Věděl o ní a stejně ho tak poslali, tak… kdo koho tam vlastně neposlouchá?
- EN: He knew about it, sir. He knew it was off and they sent him in anyway, so… who is it over there that isn't listening?

**`m06-c15` · engineer**
- CS: Ještě kousek, holka. Doma ti vyměním, co si řekneš, i kdybych to měl ukrást Admiralitě ze dveří.
- EN: Bit further, old girl. When we're home I'll swap out anything you ask for, even if I have to steal it off the Admiralty's front door.

### mission07 — Zlatá flotila

**`m07-c1` · enemy-captain**
- CS: IDS Centinela: „Avalonské plavidlo, zlatá flotila pluje pod ochranou caudilla a není bez zubů. Otočte se, dokud můžete."
- EN: IDS Centinela: "Avalonian vessel, the treasure fleet sails under the protection of the caudillo and it is not without teeth. Turn back while you can."

**`m07-c2` · enemy-captain**
- CS: IDS Centinela: „Máme pro tebe překvapení, avalonský pirátě."
- EN: IDS Centinela: "We have a surprise for you, Avalonian pirate."

**`m07-c3` · engineer**
- CS: Prstence jedou na devadesát čtyři. Změřil jsem to, šéfe, neslibuju.
- EN: Rings are at ninety-four. That's measured, skipper, not promised.

**`m07-c4` · lindqvist**
- CS: Prstence jsou v pořádku, kapitáne. Pan Havel volal z ošetřovny a chtěl je slyšet, tak jsem jim podržela sluchátko.
- EN: The rings are fine, Captain. Mr Havel called from sickbay and wanted to hear them, so I held the handset up to them.

**`m07-c5` · xo**
- CS: Udeřit, potopit tři, zmizet. Kořist si počítejte až doma, kapitáne.
- EN: Strike, sink three, vanish. Count your prizes at home, Captain.

**`m07-c6` · tactical**
- CS: Eskorta: čtrnáct šachet na bok dohromady. My deset.
- EN: Escort: fourteen tubes a side between them. We have ten.

**`m07-c7` · tactical**
- CS: Čtyřiadvacet raket. Křižník má šest šachet, zbytek táhl na plošinách.
- EN: Twenty-four missiles. The cruiser has six tubes; the rest came off towed pods.

**`m07-c8` · engineer**
- CS: Loď drží. Víc vám k tomu neřeknu, dokud to nepřepočítám.
- EN: She's holding. That's all you get, skipper, till I've counted twice.

**`m07-c9` · lindqvist**
- CS: Štíty se zlobí, kapitáne, ale drží. Omluvila jsem se jim.
- EN: The sidewalls are cross, Captain, but they are holding. I have apologised to them.

**`m07-c10` · comms**
- CS: Volají o pomoc na otevřeném kanálu, pane. Nemám jim co říct, tak aspoň potvrzuju příjem.
- EN: They're calling for help in the clear, sir. I've nothing to tell them, so I'm at least acknowledging.

**`m07-c11` · xo**
- CS: Tři. To stačí, kapitáne, k hyperlimitu.
- EN: Three. That is enough, Captain; make for the hyper limit.

**`m07-c12` · rival**
- CS: Kapitáne Rowane, tady Arriaga. Žádal jsem pro ten konvoj šest lodí a dostal jsem tři a kopii zamítnutí.
- EN: Captain Rowan, Arriaga here. I asked for six ships for that convoy and was given three, with a copy of the refusal.

**`m07-c13` · comms**
- CS: On nám to snad vyčítá, pane. Nebo se nám omlouvá, já u něj nepoznám rozdíl.
- EN: I think he's blaming us, sir. Or apologising, with him I can't tell.

### mission08 — Kaledonská hvězda

**`m08-c1` · claymore**
- CS: Bastione, tady MacAllan z Claymoru. Poletíme vedle vás, protože Hospodin neřekl nic o tom, že za vámi.
- EN: Bastion, this is MacAllan of Claymore. We shall fly beside you, for the Lord said nothing about behind you.

**`m08-c2` · enemy-captain**
- CS: IDS Polaris: „Avalonsko-kaledonská hlídko, Impérium vám dává jedinou možnost: vypněte klíny. Nevyužijete-li ji, poneseme my vaše jména do hlášení."
- EN: IDS Polaris: "Avalonian-Caledonian patrol, the Empire gives you a single chance: strike your wedges. Decline it, and we will carry your names in our report."

**`m08-c3` · xo**
- CS: Claymore se odtrhl a jde na jejich stěnu sám. Kryjte ho, nebo ho nechte, kapitáne, ale rozhodněte hned.
- EN: Claymore has broken away and is going at their wall alone. Cover him or leave him, Captain, but decide now.

**`m08-c4` · engineer**
- CS: Holka je z doku jako nová, šéfe. Já míň, ale mě nikdo nelakoval.
- EN: The old girl's out of dock good as new, skipper. I'm less so, but nobody repainted me.

**`m08-c5` · tactical**
- CS: Jejich tři lodě. Naše dvě.
- EN: Three of theirs. Two of ours.

**`m08-c6` · xo**
- CS: Jedna a půl. Ta druhá neposlouchá.
- EN: One and a half. The other one does not listen.

**`m08-c7` · comms**
- CS: Claymore zpívá, pane. Celá loď, na otevřeném kanálu, a falešně.
- EN: Claymore's singing, sir. The whole ship, in the clear, and out of tune.

**`m08-c8` · tactical**
- CS: Dva Burgosy, dvacet šachet na bok. První salva za čtyři minuty dosahu.
- EN: Two Burgoses, twenty tubes a side. First salvo in four minutes of closing.

**`m08-c9` · claymore**
- CS: Bratře Rowane, dnes povečeřím s bratrem. Kterým z vás dvou, to nechám na Pánu.
- EN: Brother Rowan, tonight I shall dine with my brother. Which of the two of you, I leave to the Lord.

**`m08-c10` · engineer**
- CS: Jestli za ním chcete, šéfe, dám vám sto procent. Naměřených.
- EN: If you mean to go after him, skipper, you've a hundred percent. Measured.

**`m08-c11` · comms**
- CS: Claymore mlčí, pane. Ten žalm nedozpívali.
- EN: Claymore has gone quiet, sir. They never finished the psalm.

### mission09 — Velká armáda

**`m09-c1` · admiral**
- CS: Kapitáne Rowane, tady Wessexová. Za vámi jsou tři obydlené světy a byli bychom rádi, kdyby jimi zůstaly.
- EN: Captain Rowan, Wessex here. Behind you are three inhabited worlds, and we should be glad if they stayed that way.

**`m09-c2` · enemy-captain**
- CS: IDS Toledo: „Hvězdné království Avalon, historické právo Impéria dorazilo na váš práh a váží šest a půl milionu tun. Vydejte Křižovatku, dokud caudillo Salazar ještě nabízí milost."
- EN: IDS Toledo: "Star Kingdom of Avalon, the historic right of the Empire has arrived on your doorstep and it weighs six and a half million tons. Surrender the Junction while caudillo Salazar still offers mercy."

**`m09-c3` · xo**
- CS: První sled je pryč. Podívejte se na geometrii, kapitáne: jsme daleko od stanice a letíme od ní.
- EN: The first echelon is gone. Look at the geometry, Captain: we are far from the station and heading away from it.

**`m09-c4` · station**
- CS: Kontrola Křižovatka: „Nové translační stopy — mínus sto devadesát na mínus šedesát! Jsou za vámi, opakuji, druhý sled je MEZI vámi a stanicí! Vladaři, tady jsou tři tisíce lidí!"
- EN: Junction Control: "New translation footprints — minus one-ninety by minus sixty! They're behind you — I say again, the second echelon is BETWEEN you and the station! Vladař, there are three thousand people here!"

**`m09-c5` · engineer**
- CS: Šest milionů tun, šéfe, a všechny na mě koukají. Naměřil jsem devadesát osm a víc ze mě nedostanete.
- EN: Six million tons, skipper, and all of it's looking at me. I measured ninety-eight and that's all you'll get out of me.

**`m09-c6` · claymore**
- CS: Rowane, Kaledon hlídá vnější doky, o ty se nestarejte. Zpívat budeme, až bude po všem.
- EN: Rowan, Caledon has the outer docks; give them no thought. We shall sing when it is over.

**`m09-c7` · comms**
- CS: Kaledon poslal lodě k vnějším dokům, pane. Místo jména velitele napsali jenom Claymore.
- EN: Caledon's sent ships to the outer docks, sir. Where the commander's name goes they just wrote Claymore.

**`m09-c8` · tactical**
- CS: Toledo: šestnáct šachet na bok. Vladař: čtrnáct.
- EN: Toledo: sixteen tubes a side. Vladař: fourteen.

**`m09-c9` · comms**
- CS: Chcete mu odpovědět, pane? Ne, to jsem si myslel.
- EN: Do you want to answer him, sir? No, I thought not.

**`m09-c10` · xo**
- CS: Pomalu, kapitáne. Šedesát procent tahu a plné štíty, oni spěchají za nás.
- EN: Slowly, Captain. Sixty percent throttle and full sidewalls; they are doing the hurrying for us.

**`m09-c11` · xo**
- CS: Otočte svaz, kapitáne. Hned a plným tahem.
- EN: Turn the squadron, Captain. Now, at full throttle.

**`m09-c12` · tactical**
- CS: Na stanici tři tisíce lidí. Na jejich lodích zhruba stejně.
- EN: Three thousand people on the station. About as many aboard their ships.

**`m09-c13` · engineer**
- CS: Plný tah má, šéfe. Jestli vydrží, to se ptejte jí.
- EN: Full throttle's yours, skipper. Whether she'll hold, ask her.

### mission10 — Cádiz

**`m10-c1` · xo**
- CS: Hlídky stojí na metr tam, kde je Aurora našla. To se mi nelíbí, kapitáne, za rok by se posunul i nábytek.
- EN: The pickets stand to the metre where Aurora found them. I do not like it, Captain; in a year even furniture moves.

**`m10-c2` · rival**
- CS: Kapitáne Rowane, hlídka soustavy Cádiz, velí Arriaga. Loni jste mi proletěl pod nosem, letos jsem si spočítal kudy.
- EN: Captain Rowan, Cádiz system picket, Arriaga commanding. Last year you flew past under my nose; this year I have worked out the route.

**`m10-c3` · tactical**
- CS: Dvaatřicet raket z plošin, přesně na naší dráze. Spočítal si nás.
- EN: Thirty-two missiles off pods, exactly on our track. He worked us out.

**`m10-c4` · comms**
- CS: Rozkaz Admirality, pane: okamžitě přerušte útok a stáhněte se, příměří je podepsané. Pod tím je Wessexová.
- EN: Admiralty order, sir: break off the attack immediately and withdraw, the armistice is signed. It carries Wessex's name.

**`m10-c5` · tactical**
- CS: Nový je jen dreadnought. A na naší ose je čtyřicet milionů kilometrů prázdna, kde má něco být.
- EN: Only the dreadnought is new. And on our axis there are forty million empty kilometres where something ought to be.

**`m10-c6` · rival**
- CS: Pollux vám nevyčítám, kapitáne. Ale v záchranném člunu je dlouhá noc a já měl papír a tužku.
- EN: I do not hold Pollux against you, Captain. But a night in a lifeboat is long, and I had paper and a pencil.

**`m10-c7` · comms**
- CS: Jemu konečně někdo uvěřil, pane. Škoda že zrovna teď.
- EN: Somebody finally believed him, sir. Pity it had to be now.

**`m10-c8` · engineer**
- CS: Nevím, šéfe. Ptal jste se, jestli to vydrží, a já pořád nevím.
- EN: I don't know, skipper. You asked if she'll hold and I still don't know.

**`m10-c9` · xo**
- CS: Poslechnete, a oni ji dostaví. Neposlechnete, a postaví vás před soud, kapitáne.
- EN: Obey, and they will finish it. Disobey, and they will finish you, Captain.

**`m10-c10` · engineer**
- CS: Za rok stojí, šéfe. A poletěj sem ti, co dneska nosej kafe.
- EN: A year and she's built, skipper. And it'll be the kids who fetch the coffee who fly out here.

### mission11 — Stěna proti stěně

**`m11-c1` · xo**
- CS: Simulace běží, admirále. Dívá se na vás osmnáct kadetů a já jim známkuji poznámky.
- EN: The simulation is running, Admiral. Eighteen cadets are watching you and I am marking their notes.

**`m11-c2` · enemy-captain**
- CS: IDS Toledo: „Dvacet trupů, avalonský admirále, a stěna se neláme elegancí, láme se tonáží. Ukažte, co jste se u Cádizu naučili."
- EN: IDS Toledo: "Twenty hulls, Avalonian admiral, and a wall is not broken by elegance, it is broken by tonnage. Show me what you learned at Cádiz."

**`m11-c3` · tactical**
- CS: Jejich stěna: šedesát procent tahu, plné štíty. Na sto procent máme boky z papíru.
- EN: Their wall: sixty percent throttle, full sidewalls. At a hundred our flanks are paper.

**`m11-c4` · engineer**
- CS: Tenhle reaktor je namalovanej, šéfe. Stejně mu nevěřím.
- EN: This reactor's painted on, skipper. I still don't trust it.

**`m11-c5` · comms**
- CS: Ten šum je moc čistý, pane. Doopravdy to šumí jinak, já jim to říkám každý rok.
- EN: The static is too clean, sir. The real thing sounds different; I tell them every year.

**`m11-c6` · engineer**
- CS: Doopravdy bych teď držel ventil a klel. Takhle držím kafe.
- EN: For real I'd be holding a valve and swearing. This way I'm holding a coffee.

**`m11-c7` · comms**
- CS: Kadeti se ptají, jestli to tak bylo, pane. Řekl jsem jim, že hlasitější.
- EN: The cadets want to know if it was like this, sir. I told them louder.

**`m11-c8` · tactical**
- CS: Toleda pryč, všechna čtyři. Počítám dál.
- EN: Toledos gone, all four. Still counting.

**`m11-c9` · xo**
- CS: Stěna praskla. Nespěchejte, admirále, na tohle čekají hlavně oni.
- EN: The wall has cracked. Do not rush, Admiral; that is what they are waiting for.

### Boční operace

**`s01-c1` · pirate** (side01 — Nouzové volání)
- CS: „Kurýre, vypni stroje. Ta korveta od námořnictva k tobě nedoletí včas."
- EN: "Courier, shut down your drives. That Navy corvette won't reach you in time."

**`s01-c2` · comms**
- CS: Wren volá, pane, je tam jenom kapitánka a dva kluci od pošty. Já jim řekl, že letíme, tak ať doopravdy letíme.
- EN: Wren's calling, sir, it's just the captain and two boys from the mail service. I told them we're coming, so let's really be coming.

**`s01-c3` · tactical**
- CS: Dva pronásledovatelé. Třináct milionů kilometrů za kurýrem.
- EN: Two pursuers. Thirteen million kilometres behind the courier.

**`s01-c4` · xo**
- CS: Postavte se mezi ně, kapitáne. Honit je můžete potom.
- EN: Put yourself between them, Captain. You can chase them afterwards.

**`s01-c5` · engineer**
- CS: Půjčená loď, šéfe. Cizí holka, studený ruce, ale běhat umí.
- EN: Borrowed ship, skipper. Somebody else's girl, cold hands, but she can run.

**`s01-c6` · tactical**
- CS: Zbývá jeden.
- EN: One left.

**`s01-c7` · engineer**
- CS: Slyšíte ji, šéfe? Ona se rozehřála.
- EN: Hear that, skipper? She's warmed up.

**`s01-c8` · comms**
- CS: Wren už vidí bóji, pane, a ti kluci tam křičí radostí, já je musel ztlumit.
- EN: Wren can see the buoy, sir, and those boys are cheering, I had to turn them down.

**`s01-c9` · xo**
- CS: Ještě neskočila. Dívejte se dozadu, kapitáne.
- EN: She has not jumped yet. Look behind you, Captain.

**`s02-c1` · pirate** (side02 — Pirátský sklad)
- CS: „Máme společnost — námořnictvo našlo přístav! Kryjte sklad, ať stihnou naložit!"
- EN: "We've got company — the Navy found the haven! Cover the depot until they finish loading!"

**`s02-c2` · xo**
- CS: Nejdřív stráže, potom sklad. V opačném pořadí to zkoušel každý, koho jsem nechala propadnout, kapitáne.
- EN: Guards first, then the depot. Everyone I ever failed tried it the other way round, Captain.

**`s02-c3` · tactical**
- CS: Depot: šest šachet na bok. Stráže: dvě lodě.
- EN: Depot: six tubes a side. Guards: two ships.

**`s02-c4` · engineer**
- CS: Sklad plnej munice, šéfe. Střílejte zdaleka, já mám rád obočí.
- EN: A depot full of munitions, skipper. Shoot from a distance, I'm fond of my eyebrows.

**`s02-c5` · comms**
- CS: Oni si tam čtou objednávku nahlas, pane. Normálně formulář, i s kolonkou pro razítko.
- EN: They're reading an order form out loud in there, sir. A proper form, with a box for the stamp.

**`s02-c6` · tactical**
- CS: Stráže: jedna.
- EN: Guards: one.

**`s02-c7` · comms**
- CS: Ten druhý volá do skladu, ať zavřou vrata, pane. Ony se nezavírají, slyším, jak tam nadávají.
- EN: The other one's telling the depot to shut the doors, sir. They won't shut, I can hear them swearing.

**`s02-c8` · xo**
- CS: Teď sklad, kapitáne. V klidu a po řadě.
- EN: Now the depot, Captain. Calmly, and in order.

**`s02-c9` · engineer**
- CS: A to obočí, šéfe. Prosím.
- EN: And mind the eyebrows, skipper. Please.

**`s03-c1` · enemy-captain** (side03 — Předsunutá hlídka)
- CS: „Neznámé impelerové kontakty — dvě lodě, míří na nás. Vyšlete varování k Cádizu!"
- EN: "Unknown impeller contacts — two ships, heading for us. Send the warning to Cádiz!"

**`s03-c2` · xo**
- CS: Nesmějí odeslat ani slovo. Rychle a oba najednou, kapitáne.
- EN: They must not send a word. Quickly, and both at once, Captain.

**`s03-c3` · tactical**
- CS: Dva torpédoborce, čtyři šachty na bok. My deset a pět.
- EN: Two destroyers, four tubes a side. We have ten and five.

**`s03-c4` · comms**
- CS: Ruším je na třech pásmech, pane. Na čtvrtém jim pustím dechovku, ať mají co hlásit.
- EN: I'm jamming them on three bands, sir. On the fourth I'll play them a brass band, so they've something to report.

**`s03-c5` · engineer**
- CS: Jede čistě, šéfe. Změřeno dvakrát.
- EN: She's running clean, skipper. Measured twice.

**`s03-c6` · tactical**
- CS: Jeden. Druhý má čas na jednu zprávu.
- EN: One. The other has time for one message.

**`s03-c7` · comms**
- CS: Nemá, pane. Držím ho pod dechovkou.
- EN: He hasn't, sir. I've got him under the brass band.

**`s03-c8` · xo**
- CS: Teď, kapitáne.
- EN: Now, Captain.

**`s03-c9` · engineer**
- CS: Šachty jsou teplé, šéfe, štíty celé. Víc nevím a víc neříkám.
- EN: Tubes are warm, skipper, sidewalls whole. That's all I know and all I'm saying.

---

## §2 Situační hlásky posádky (`-v-` = sehraná posádka, `src/sim/voice.ts`)

Hra vybírá variantu deterministicky — nahraj **všechny varianty** kategorie.

### První kontakt mise · comms

**`crew-contact-1`**
- CS: Kontakt, pane, impelerový, máme ho na pasivech! Kdo to je, to ještě nevím, ale řeknu vám to první.
- EN: Contact, sir, impeller, got it on passives! Don't know who yet, but you'll be the first to hear.

**`crew-contact-2`**
- CS: Pane, něco tam je, teda někdo, cizí klín. Zapisuju čas a předávám Reyes.
- EN: Sir, there's something out there, I mean somebody, an unknown wedge. Logging the time and passing it to Reyes.

**`crew-contact-3`**
- CS: Máme společnost, pane, a nepředstavila se, takže to asi nebude pošta.
- EN: We've got company, sir, and they haven't introduced themselves, so it's probably not the mail.

**`crew-contact-4`**
- CS: Nový kontakt, pane! Zatím je to jenom tečka, ale tečka s klínem.
- EN: New contact, sir! Only a dot so far, but a dot with a wedge.

**`crew-contact-v-1`**
- CS: Kontakt, pane. Mlčí.
- EN: Contact, sir. Not talking.

**`crew-contact-v-2`**
- CS: Cizí klín, pane, a tentokrát vím čí.
- EN: Unknown wedge, sir, and this time I know whose.

### Klasifikace válečné lodi · tactical — (VO obecná: titulek doplní třídu)

**`crew-warship-1`**
- CS: Válečná loď, <třída>. Přepočítávám řešení.
- EN: Warship. Recomputing the solution.

**`crew-warship-2`**
- CS: Klasifikace: <třída>. Obchodník: nula procent.
- EN: Classified: warship. Merchantman: zero percent.

**`crew-warship-3`**
- CS: Identifikace potvrzena, <třída>. Odstup je zatím levnější než protirakety.
- EN: Identity confirmed, warship. Distance is cheaper than counter-missiles for now.

**`crew-warship-v-1`**
- CS: <třída>. Známe.
- EN: Warship. We know the type.

**`crew-warship-v-2`**
- CS: <třída>. Řešení mám z minula.
- EN: Warship. I have the solution from last time.

### První příchozí salva · tactical — (VO obecná: titulek doplní počet)

**`crew-vampire-1`**
- CS: Odpal. Raket <počet>, na nás.
- EN: Launch. Missiles inbound, on us.

**`crew-vampire-2`**
- CS: Přilétá <počet>. Protirakety nabité.
- EN: Vampires inbound. Counter-missiles loaded.

**`crew-vampire-3`**
- CS: Salva: <počet>. Počítám dolet.
- EN: Salvo inbound. Computing time of flight.

**`crew-vampire-4`**
- CS: Raket na příletu: <počet>. Bodová obrana sleduje.
- EN: Missiles on approach. Point defence tracking.

**`crew-vampire-v-1`**
- CS: <počet>. Čekala jsem víc.
- EN: Inbound. I expected more.

**`crew-vampire-v-2`**
- CS: Přilétá <počet>. Postup znáte.
- EN: Inbound. You know the drill.

### Těžký zásah vlastní lodi · xo

**`crew-hitheavy-1`**
- CS: Těžký zásah, tři paluby. Na vás je kurz, kapitáne, o škody se postarám.
- EN: Heavy hit, three decks. You see to the course, Captain; I will see to the damage.

**`crew-hitheavy-2`**
- CS: Prošlo to štítem i trupem. Přepážky drží.
- EN: It went through sidewall and hull. The bulkheads are holding.

**`crew-hitheavy-3`**
- CS: Zásah do hloubky. Další takový si nemůžeme dovolit, kapitáne.
- EN: A deep hit. We cannot afford another like it, Captain.

**`crew-hitheavy-v-1`**
- CS: Těžký zásah. Lidé vědí, co mají dělat, a vy také, kapitáne.
- EN: Heavy hit. The crew know what to do, and so do you, Captain.

**`crew-hitheavy-v-2`**
- CS: Tohle bolelo. Dál, kapitáne.
- EN: That one hurt. Carry on, Captain.

### Lehký zásah vlastní lodi · engineer

**`crew-hitlight-1`**
- CS: Šlehla nás, potvora. Lak pryč, holka drží, šéfe.
- EN: Bastard clipped us. Paint's gone, the old girl's fine, skipper.

**`crew-hitlight-2`**
- CS: Díra jako dlaň, šéfe. Zalátám ji dřív, než to řeknete lodníkovi.
- EN: Hole the size of my hand, skipper. I'll have it patched before you tell the bosun.

**`crew-hitlight-3`**
- CS: Štít to sežral skoro celý. Dejte jí chvilku, šéfe, ať to stráví.
- EN: Sidewall ate most of it. Give her a minute to digest.

**`crew-hitlight-v-1`**
- CS: Škrábnutí, šéfe. Já mám horší od kočky.
- EN: A scratch, skipper. I've had worse off the cat.

**`crew-hitlight-v-2`**
- CS: Další do sbírky. Drží, změřil jsem to.
- EN: One more for the collection. She's holding, I measured.

### Zásah nepřítele · tactical

**`crew-enemyhit-1`**
- CS: Zásah. Cíl ztrácí atmosféru.
- EN: Hit. Target is losing atmosphere.

**`crew-enemyhit-2`**
- CS: Zásah potvrzen. Úlomky na všech pásmech.
- EN: Hit confirmed. Fragments on all bands.

**`crew-enemyhit-3`**
- CS: Zásah. Klín cíle kolísá o dvanáct procent.
- EN: Hit. Target wedge wavering by twelve percent.

**`crew-enemyhit-v-1`**
- CS: Zásah. Zapisuji.
- EN: Hit. Logging it.

**`crew-enemyhit-v-2`**
- CS: Zásah. Tam, kam měl přijít.
- EN: Hit. Where it was meant to go.

### Nepřítel prchá · tactical

**`crew-fleeing-1`**
- CS: Cíl se otáčí. Vektor od nás, plný výkon.
- EN: Target is turning. Vector away from us, full power.

**`crew-fleeing-2`**
- CS: Utíká. Dohnat ho stojí čas, nechat ho stojí méně raket.
- EN: He is running. Catching him costs time; letting him go costs fewer missiles.

**`crew-fleeing-3`**
- CS: Kontakt opouští boj. Řešení držím ještě minutu.
- EN: Contact is leaving the fight. I can hold the solution one more minute.

**`crew-fleeing-v-1`**
- CS: Utíká. Rozumný.
- EN: He is running. Sensible.

**`crew-fleeing-v-2`**
- CS: Otočil se. Další na seznam živých.
- EN: He has turned. One more for the list of the living.

### Trup pod 50 % · xo

**`crew-hull50-1`**
- CS: Trup je pod polovinou, kapitáne. Jestli máte plán, chci ho slyšet teď.
- EN: Hull is below half, Captain. If you have a plan, I want to hear it now.

**`crew-hull50-2`**
- CS: Polovina trupu je pryč. Rozhodněte, co z té druhé chcete zachránit.
- EN: Half the hull is gone. Decide what you want to save of the other half.

**`crew-hull50-3`**
- CS: Hlášení škod čtu už jen od nejhoršího, kapitáne.
- EN: I am reading damage reports worst first, Captain.

**`crew-hull50-v-1`**
- CS: Pod polovinou. Věřím vám, kapitáne, ale pospěšte si.
- EN: Below half. I trust you, Captain, but be quick.

**`crew-hull50-v-2`**
- CS: Půl lodi. Vrátili jsme se i s menším kusem.
- EN: Half a ship. We have come home with less.

### Docházejí rakety · tactical

**`crew-ammolow-1`**
- CS: Rakety: pod čtvrtinou.
- EN: Missiles: below a quarter.

**`crew-ammolow-2`**
- CS: Zásobník pod pětadvacet procent. Doporučuji poloviční salvy.
- EN: Magazines under twenty-five percent. I recommend half salvos.

**`crew-ammolow-3`**
- CS: Raket zbývá na pár salv. Vyberte cíle.
- EN: Missiles left for a few salvos. Choose your targets.

**`crew-ammolow-v-1`**
- CS: Čtvrtina raket. Šetřím bez rozkazu.
- EN: A quarter of the missiles. Economising without orders.

**`crew-ammolow-v-2`**
- CS: Rakety docházejí. Každou jsem si napsala.
- EN: Missiles running out. I have written down every one.

### Docházejí protirakety · tactical

**`crew-cmlow-1`**
- CS: Protirakety: pod čtvrtinou. Obrana řídne.
- EN: Counter-missiles: below a quarter. The defence is thinning.

**`crew-cmlow-2`**
- CS: Protiraket zbývá málo. Zbytek je na bodové obraně a klínu.
- EN: Few counter-missiles left. The rest is up to point defence and the wedge.

**`crew-cmlow-3`**
- CS: Obrana má poslední čtvrtinu. Pouštím ji jen na jisté zásahy.
- EN: Defence is on its last quarter. I spend it only on certain hits.

**`crew-cmlow-v-1`**
- CS: Protirakety docházejí. Tohle už jsme přežili, dvakrát.
- EN: Counter-missiles running out. We have survived this before, twice.

**`crew-cmlow-v-2`**
- CS: Čtvrtina protiraket. Vím, které pustit.
- EN: A quarter of the counter-missiles. I know which ones to let through.

### Cíl v poháněné obálce · tactical

**`crew-envelope-1`**
- CS: Cíl v dosahu. Řešení připraveno.
- EN: Target in range. Solution ready.

**`crew-envelope-2`**
- CS: Vzdálenost vyhovuje. Šachty nabité.
- EN: Range is good. Tubes loaded.

**`crew-envelope-3`**
- CS: Dolet pod hranicí pohonu. Čekám na rozkaz.
- EN: Flight time within drive range. Awaiting orders.

**`crew-envelope-v-1`**
- CS: V dosahu. Kdy chcete.
- EN: In range. Whenever you like.

**`crew-envelope-v-2`**
- CS: Dosah. Už jsem začala počítat.
- EN: Range. I have already started counting.

---

## §3 Jednorázovky a odpovědi (8 replik)

### Nouzový výkon (`src/sim/engine.ts`, `src/sim/crew.ts`) · engineer

**`eng-redline-warn`** — první přepnutí nad 100 %
- CS: Nad sto procent? Jak chcete, šéfe. Každá minuta navíc je ruleta a ta holka nemá náhradní prstence.
- EN: Over a hundred percent? Suit yourself, skipper. Every extra minute is roulette and she's got no spare rings.

**`eng-redline-1`** — poškození prstence — (VO obecná: titulek doplní subsystém a %)
- CS: Kompenzátor je za červenou, šéfe. Uberte, nebo ta holka přijde o prstenec!
- EN: Compensator's past the red, skipper. Ease off or the old girl loses a ring!

**`eng-redline-2`**
- CS: Slyšíte, jak zpívá? To jsou alfa uzly a tahle písnička má krátký text!
- EN: Hear her singing? That's the alpha nodes, and it's a song with very few verses!

**`eng-redline-3`**
- CS: Prstenec se peče. Pod sto procent, šéfe, prosím vás, já ji znám!
- EN: Ring's cooking. Below a hundred, skipper, please, I know her!

### Náhodné události posádky (`src/sim/crew.ts`)

**`crew-event-lock`** · tactical
- CS: Mezera v jejich obraně. Deset minut, zámek o dvacet procent lepší.
- EN: Gap in their defence. Ten minutes, lock twenty percent better.

**`crew-event-repair`** · engineer
- CS: Přepojil jsem záložní okruhy, šéfe. Pět minut to půjde čtyřikrát rychlejc, pak se radši nedívejte.
- EN: I've rerouted the backup circuits, skipper. Five minutes at four times the speed, and after that don't look.

**`crew-event-sigint`** · comms — (varianta bez odhalení; s odhalením je dynamická → jen text)
- CS: Něco si tam šifrujou, pane, nahrávám to. Podle tónu se hádají.
- EN: They're sending something encrypted, sir, I'm recording. By the tone of it they're arguing.

### Odpovědi na výzvu ke kapitulaci (`src/sim/surrender.ts`) — (VO obecná: titulek doplní jméno lodi)

Mluvčího volí hra podle doktríny cíle (pirát ⟷ imperiální kapitán) — nahraj
každou repliku **oběma hlasy**, id nese mluvčího.

**`sur-accept-pirate`** · pirate / **`sur-accept-imperial`** · enemy-captain
- CS: „Dost… dost! Vypínáme klín a skládáme zbraně. Kapitulujeme — nestřílejte."
- EN: "Enough… enough! We're striking the wedge and laying down arms. We surrender — hold your fire."

**`sur-refuse-pirate`** · pirate / **`sur-refuse-imperial`** · enemy-captain
- CS: „Kapitulovat? Zapomeňte. Ještě jsme neskončili."
- EN: "Surrender? Forget it. We're not finished yet."

---

## §4 Statické systémové hlášky (volitelné, 13 replik)

Krátká potvrzení rozkazů — nahrávat až nakonec, hra je bez VO jen zobrazí.

| Id | Mluvčí | CS | EN |
| --- | --- | --- | --- |
| `sys-rolled` | tactical | Jsme odvalení — boky kryje klín, palba nemožná. | We're rolled — the wedge is covering our flanks, no fire possible. |
| `sys-magsdry` | tactical | Prázdné zásobníky raket! | Missile magazines empty! |
| `sys-tubesout` | tactical | Všechny raketové šachty vyřazeny! | All missile tubes knocked out! |
| `sys-jammer3` | tactical | Eskortní rušička potřebuje salvu aspoň 3 raket — odpal zrušen. | The escort jammer needs a volley of at least three — launch cancelled. |
| `sys-autohold-roll` | tactical | Jsme odvalení — AUTO palba čeká na návrat do normální polohy. | We're rolled — AUTO fire is waiting for normal attitude. |
| `sys-autoresume` | tactical | Zpět v normální poloze — AUTO palba pokračuje. | Back in normal attitude — AUTO fire resuming. |
| `sys-autodone` | tactical | Cíl zničen nebo ztracen — auto palba ukončena. | Target destroyed or lost — AUTO fire ended. |
| `sys-autosurr` | tactical | Cíl kapituloval — zastavuji palbu. | Target has surrendered — checking fire. |
| `sys-autoempty` | tactical | Prázdné zásobníky raket — auto palba ukončena. | Missile magazines empty — AUTO fire ended. |
| `sys-decoyout` | tactical | Zásobník návnad prázdný! | Decoy stores empty! |
| `sys-decoyup` | tactical | Návnada už je za lodí. | The decoy is already trailing. |
| `sys-nosurr-neutral` | comms | To není nepřátelské plavidlo — výzva ke kapitulaci nemá smysl. | That's not a hostile vessel — a surrender demand makes no sense. |
| `sys-nosurr-unid` | comms | Kontakt není klasifikován — nejdřív ho identifikuj. | Contact not classified — identify it first. |

## Jen text (pro VO nevhodné — dynamický obsah)

Nenahrávat: hlášky s proměnnými čísly/jmény v každém výskytu — odpočty
přebíjení („další salva za N s"), ŠKOLA PALBY se vzdálenostmi, „Palebné
řešení na `<jméno>` — zahajuji palbu", vrstvená/alfa salva s časy, hlášení
inženýra o konkrétním subsystému a procentech, „`<subsystém>` znovu
online", rozpuštění formace se jménem lodi, odeslaná výzva ke kapitulaci
s ETA, odhalený kontakt „#N je `<třída>`", systémová hlášení senzorů
(„Nový kontakt: …", „Kontakt identifikován: …"). Ta zůstanou titulky.
