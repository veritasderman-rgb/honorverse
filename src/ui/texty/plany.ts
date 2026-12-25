/** Texty bojových plánů. Klíče začínají předponou „plan.“ a do slovníku je skládá ui/i18n.ts. */
export const TEXTY: Record<string, { cs: string; en: string }> = {
  'plan.h': { cs: 'PLÁN PROTI', en: 'PLAN AGAINST' },
  'plan.detail': { cs: 'Jednotlivé rozkazy', en: 'Individual orders' },
  'plan.utok': { cs: 'Přímý útok', en: 'Direct attack' },
  'plan.kleste': { cs: 'Kleště', en: 'Pincer' },
  'plan.odstup': { cs: 'Odstup', en: 'Stand-off' },
  'plan.obrana': { cs: 'Obrana', en: 'Defence' },
  'plan.ustup': { cs: 'Ústup', en: 'Withdraw' },
  'plan.kr.utok': { cs: 'všichni na cíl', en: 'everyone at the target' },
  'plan.kr.kleste': { cs: 'ze dvou výšek naráz', en: 'from two altitudes at once' },
  'plan.kr.odstup': { cs: 'rakety zdálky, silný štít', en: 'missiles from afar, strong shield' },
  'plan.kr.obrana': { cs: 'pomalu, návnady, štíty', en: 'slow, decoys, shields' },
  'plan.kr.ustup': { cs: 'plným tahem pryč', en: 'full thrust away' },
  'plan.tip.utok': {
    cs: 'Všechny lodě nalétnou na cíl a pálí soustředěně. Rychlé, ale s vysokým tahem jsou slabé štíty. Hodí se na slabšího nebo poškozeného soupeře.',
    en: 'All ships run in and concentrate fire. Fast, but high thrust weakens the shields. Good against a weaker or damaged opponent.',
  },
  'plan.tip.kleste': {
    cs: 'Vlajková loď útočí v rovině, ostatní shora a zdola. Štít cíle se natočí jen k jedné, ostatní pálí přes jeho hranu. Hodí se proti silnějšímu soupeři.',
    en: 'The flagship attacks level, the others from above and below. The target can turn her shield to one ship only, the rest fire over its edge. Good against a stronger opponent.',
  },
  'plan.tip.odstup': {
    cs: 'Lodě drží asi 4,5 milionu km od cíle, bokem a s menším tahem. Rakety doletí, energetické zbraně nepřítele ne. Stojí to munici a čas.',
    en: 'The ships keep about 4.5 million km from the target, broadside on and at lower thrust. Missiles reach, enemy energy weapons do not. Costs ammunition and time.',
  },
  'plan.tip.obrana': {
    cs: 'Tah 40 %, štíty naplno, návnady ven, palba na nejbližšího. Přečkáš salvu nebo počkáš na opravy, bitvu tím většinou nevyhraješ.',
    en: 'Thrust 40 %, shields at full, decoys out, fire at the nearest. You ride out a salvo or wait for repairs, but it rarely wins a battle.',
  },
  'plan.tip.ustup': {
    cs: 'Plným tahem od cíle, návnady ven. Štíty jsou přitom slabé, ustupuj včas.',
    en: 'Full thrust away from the target, decoys out. The shields are weak meanwhile, so withdraw in time.',
  },
  'plan.ck.h': { cs: 'STEJNÁ BITVA, JINÝ PLÁN', en: 'SAME BATTLE, OTHER PLAN' },
  'plan.ck.ty': { cs: 'Tvoje velení', en: 'Your command' },
  'plan.ck.vyhra': { cs: 'výhra', en: 'won' },
  'plan.ck.prohra': { cs: 'prohra', en: 'lost' },
  'plan.ck.cas': { cs: 'nerozhodně', en: 'undecided' },
  'plan.ck.lodi': { cs: 'zbylo {n} z {z}', en: '{n} of {z} left' },
  'plan.ck.pocita': { cs: 'přehrávám…', en: 'replaying…' },
  'plan.ck.odveta': { cs: 'STEJNÁ BITVA ZNOVU', en: 'SAME BATTLE AGAIN' },
  'plan.ck.pozn': {
    cs: 'Každý plán zadaný jednou na začátku, bez dalších zásahů. Proužek je zbylý trup flotily.',
    en: 'Each plan given once at the start, with no further orders. The bar is the hull your fleet has left.',
  },
}
