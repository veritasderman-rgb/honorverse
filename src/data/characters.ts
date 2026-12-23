/**
 * Postavy posádky a světa: vlastní jména + krátké medailonky (CS/EN).
 * Klíčem je id mluvčího (ev.speaker / SPEAKERS v ui/panels.ts). Při PRVNÍ
 * replice mluvčího v misi se hráči ukáže intro karta (avatar, jméno, role,
 * medailonek) — postavy se představují postupně, jak do příběhu vstupují.
 */

export interface CharacterDef {
  /**
   * Stálá postava kampaně: repliky se podepisují jménem i rolí
   * („Dana Reyes · taktická důstojnice"), ne jen funkcí.
   */
  signed?: boolean
  /** vlastní jméno postavy (nepřekládá se) */
  name: string
  /** EN varianta u generických „jmen" (řízení provozu…); vlastní jména ji nemají */
  nameEn?: string
  /** role — i18n klíč (speaker.*) */
  roleKey: string
  /** medailonek na intro kartě */
  bio: { cs: string; en: string }
}

export const CHARACTERS: Record<string, CharacterDef> = {
  captain: {
    name: 'Alex Rowan',
    roleKey: 'speaker.captain',
    bio: {
      cs: 'To jsi ty. Od celní hlídky u Strážné brány po velení útočné '
        + 'eskadře — tvoje kariéra je páteř téhle války.',
      en: 'That\'s you. From customs picket at the Watchgate to strike-force '
        + 'command — your career is the spine of this war.',
    },
  },
  xo: {
    name: 'Elin Halvorsen',
    signed: true,
    roleKey: 'speaker.xo',
    bio: {
      cs: 'Na Akademii byla tvoje nejpřísnější instruktorka. Pak si '
        + 'vyžádala službu na tvé lodi a důvod neřekla. Známkuje dál.',
      en: 'Your harshest instructor at the Academy. Then she requested a '
        + 'posting to your ship and would not say why. She is still '
        + 'marking.',
    },
  },
  engineer: {
    name: 'Tomáš „Chief“ Havel',
    nameEn: 'Tomáš “Chief” Havel',
    signed: true,
    roleKey: 'speaker.engineer',
    bio: {
      cs: 'Šéfinženýr. O lodi mluví jako o živé a věří jí víc než příručkám. '
        + 'Slibuje, že to vydrží. Zatím to vždycky vydrželo.',
      en: 'Chief engineer. Talks about the ship as if she were alive and '
        + 'trusts her over any manual. He promises she will hold. So far she '
        + 'always has.',
    },
  },
  tactical: {
    name: 'Dana Reyes',
    signed: true,
    roleKey: 'speaker.tactical',
    bio: {
      cs: 'Taktická důstojnice. Mluví v číslech, protože čísla se nedají '
        + 'splést s nadějí. Počítá všechny rakety, svoje i cizí.',
      en: 'Tactical officer. Speaks in numbers, because nobody mistakes a '
        + 'number for hope. She counts every missile, hers and theirs.',
    },
  },
  comms: {
    name: 'Jules Okafor',
    signed: true,
    roleKey: 'speaker.comms',
    bio: {
      cs: 'Spojař, nejmladší na můstku. Mluví moc a rychle, ale v šumu '
        + 'slyší věci, které ostatním uniknou. Včetně toho, co by slyšet '
        + 'nechtěl.',
      en: 'Comms officer, the youngest on the bridge. Talks too much and '
        + 'too fast, but he hears things in the static that others miss. '
        + 'Including things he would rather not.',
    },
  },
  'enemy-captain': {
    name: 'imperiální velitel',
    nameEn: 'Imperial commander',
    roleKey: 'speaker.enemy',
    bio: {
      cs: 'Důstojník doradské Velké armády. Profesionál ve službách '
        + 'caudilla — nepřítel, kterého je chyba podceňovat.',
      en: 'An officer of the Doradan Grand Army. A professional in the '
        + 'caudillo\'s service — an enemy you underestimate at your peril.',
    },
  },
  pirate: {
    name: 'korzár Pomezí',
    nameEn: 'corsair of the Marches',
    roleKey: 'speaker.pirate',
    bio: {
      cs: 'Nájezdník z pásma slabých vlád. Někdo si jen přišel pro náklad; '
        + 'někomu platí palivo Impérium. Rozdíl poznáš podle kázně.',
      en: 'A raider from the belt of weak governments. Some just came for '
        + 'cargo; some have their fuel paid by the Empire. You tell them '
        + 'apart by their discipline.',
    },
  },
  station: {
    name: 'řízení provozu',
    nameEn: 'traffic control',
    roleKey: 'speaker.station',
    bio: {
      cs: 'Dispečeři stanic a terminálů. Vidí každý manifest a každý klín '
        + 'v dosahu — a když volají o pomoc, je zle.',
      en: 'Station and terminal controllers. They see every manifest and '
        + 'every wedge in range — and when they call for help, it\'s bad.',
    },
  },
  governor: {
    name: 'guvernér Pomezí',
    nameEn: 'governor of the Marches',
    roleKey: 'speaker.governor',
    bio: {
      cs: 'Civilní správa na hraně mapy. Málo lodí, hodně starostí — '
        + 'a přesně ví, co ho bude stát každá tvoje salva.',
      en: 'Civil administration at the map\'s edge. Few ships, many worries — '
        + 'and he knows exactly what every salvo of yours will cost him.',
    },
  },
  rival: {
    name: 'Tadeo Arriaga',
    signed: true,
    roleKey: 'speaker.rival',
    bio: {
      cs: 'Kapitán doradské Velké armády. Zdvořilý, přesný, všechno si '
        + 'zapisuje. Jeho hlášení doma nikdo nečte, a tak se naučil '
        + 'vyhrávat sám.',
      en: 'A captain of the Doradan Grand Army. Courteous, exact, writes '
        + 'everything down. Nobody at home reads his reports, so he has '
        + 'learned to win on his own.',
    },
  },
  lindqvist: {
    name: 'Nora Lindqvistová',
    nameEn: 'Nora Lindqvist',
    signed: true,
    roleKey: 'speaker.lindqvist',
    bio: {
      cs: 'Havlova zástupkyně. Zaskakuje, když je Chief na ošetřovně. Mluví '
        + 'tiše a trochu se strojům omlouvá.',
      en: 'Havel\'s deputy. Steps in when the Chief is in sickbay. Speaks '
        + 'softly and apologises to the machinery a little.',
    },
  },
  admiral: {
    name: 'Dame Alice Wessexová',
    nameEn: 'Dame Alice Wessex',
    signed: true,
    roleKey: 'speaker.admiral',
    bio: {
      cs: 'První námořní lordka. Třicet let služby ji naučilo říkat nejhorší '
        + 'věci nejklidnějším hlasem.',
      en: 'First Naval Lord. Thirty years in the service taught her to say '
        + 'the worst things in the calmest voice.',
    },
  },
  merchant: {
    name: 'kapitán nákladní lodi',
    nameEn: 'freighter captain',
    roleKey: 'speaker.merchant',
    bio: {
      cs: 'Civilista s termínem dodání a s papíry, které nechce ukazovat dvakrát.',
      en: 'A civilian with a delivery date and papers he would rather not show twice.',
    },
  },
  soames: {
    name: 'Viktor Soames',
    signed: true,
    roleKey: 'speaker.soames',
    bio: {
      cs: 'Praporčík čerstvě z Akademie. Je drzý, rychlý a ptá se proč. Halvorsen ho vybrala osobně a důvod neřekla.',
      en: 'An ensign fresh from the Academy. Insolent, quick, and he asks why. Halvorsen picked him herself and would not say why.',
    },
  },
  morag: {
    name: 'Morag MacAllanová',
    nameEn: 'Morag MacAllan',
    signed: true,
    roleKey: 'speaker.morag',
    bio: {
      cs: 'Sestra Ewana MacAllana. Stejné žalmy, stejný hlas, ale rozkazy si opravdu přečte.',
      en: 'Ewan MacAllan\'s sister. The same psalms, the same voice, but she does actually read her orders.',
    },
  },
  queipo: {
    name: 'Baltasar Queipo',
    signed: true,
    roleKey: 'speaker.queipo',
    bio: {
      cs: 'Tvář junty. Mluví v tiskových zprávách a o sobě ve třetí osobě. Bojuje dobře, a to je na něm to nejhorší.',
      en: 'The face of the junta. Speaks in press releases and of himself in the third person. He fights well, which is the worst thing about him.',
    },
  },
  ortizova: {
    name: 'Pilar Ortizová',
    nameEn: 'Pilar Ortiz',
    signed: true,
    roleKey: 'speaker.ortizova',
    bio: {
      cs: 'Komisařka, která dřív hlídala slova ostatním. Od chvíle, kdy fráze přestaly platit, mluví krátce.',
      en: 'A commissar who used to police other people\'s words. Since the phrases stopped working she keeps her own short.',
    },
  },
  claymore: {
    name: 'Ewan MacAllan',
    signed: true,
    roleKey: 'speaker.claymore',
    bio: {
      cs: 'Kapitán KNS Claymore. Cituje žalmy, rozkaz bere jako doporučení '
        + 'a Impériu nezapomněl bratra.',
      en: 'Captain of KNS Claymore. Quotes psalms, takes orders as advice '
        + 'and has not forgiven the Empire for his brother.',
    },
  },
  skipper: {
    name: 'Benno Krail',
    signed: true,
    roleKey: 'speaker.skipper',
    bio: {
      cs: 'Kapitán nákladní lodi Cygnus. Podle manifestu veze zemědělské '
        + 'stroje a nemá čas.',
      en: 'Master of the freighter Cygnus. According to his manifest he is '
        + 'hauling farm machinery and has no time for this.',
    },
  },
}

/**
 * Podpis repliky v komunikaci: stálé postavy jménem i rolí, ostatní rolí.
 * `role` je už přeložený název role.
 */
export function signature(id: string, role: string, en = false): string {
  const ch = CHARACTERS[id]
  return ch?.signed ? `${en ? ch.nameEn ?? ch.name : ch.name} · ${role.toLocaleLowerCase()}` : role
}
