import { r, sami, t } from './pomucky'
import type { MissionScenes } from './typy'

/** Mise 7: Havel přestal slibovat, Reyes počítá znovu. */
export const sceny07: MissionScenes = {
  after: [
    {
      id: 'm07-vyhra', when: { outcome: 'win' },
      place: t('Praporec, hyperprostor', 'Praporec, hyperspace'),
      lines: [
        r('comms', 'Na záchranných člunech jich bylo sto osmdesát, pane. Poslal jsem Impériu souřadnice, teda já vím, že jsem se měl zeptat.',
          'There were a hundred and eighty in the lifeboats, sir. I sent the Empire the coordinates, and I know I should have asked.'),
        r('xo', 'Měl. Příště se zeptejte a já řeknu ano.',
          'You should. Next time ask, and I shall say yes.'),
        r('engineer', 'Prstence devadesát jedna, štíty šedesát. Tehdy jste mě tam nepustil, šéfe. Pořád nevím, jestli vám mám poděkovat.',
          'Rings ninety-one, sidewalls sixty. You didn\'t let me in there that time, skipper. I still don\'t know if I should thank you.', { choice: 'm06:nikdo' }),
        r('lindqvist', 'Pan Havel zítra nastupuje, kapitáne. Uklidila jsem mu hrnek přesně tam, kde vadí.',
          'Mr Havel is back tomorrow, Captain. I have put his mug exactly where it gets in the way.', { wounded: 'engineer' }),
        r('comms', 'Reyes, proč máš v taktickém deníku sloupec, kde je napsáno sto osmdesát?',
          'Reyes, why is there a column in the tactical log that says one hundred and eighty?'),
        r('tactical', 'Překlep.',
          'A typing error.'),
        r('comms', 'Je tam dvacet sedm řádků.',
          'It has twenty-seven rows.'),
        sami('xo', 'Nechte ji. Já jsem to dělala jedenáct let a neřekla jsem to nikomu.',
          'Let her be. I did that for eleven years and never told anyone.'),
      ],
    },
    {
      id: 'm07-prohra', when: { outcome: 'lose' },
      place: t('Ticho', 'Silence'),
      lines: [
        r('tactical', 'Čtyřiadvacet raket. Čekala jsem deset.',
          'Twenty-four missiles. I expected ten.'),
        r('xo', 'Znovu, kapitáne. Od začátku.',
          'Again, Captain. From the top.'),
      ],
    },
  ],
}
