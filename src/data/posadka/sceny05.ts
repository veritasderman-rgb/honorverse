import { r, sami, t } from './pomucky'
import type { MissionScenes } from './typy'

/** Mise 5: poslední Havlovo „to vydrží", kterému se dá věřit. */
export const sceny05: MissionScenes = {
  after: [
    {
      id: 'm05-zeta', when: { outcome: 'win', notDestroyed: 9034 },
      place: t('Stanice Zeta, dok 2, káva zdarma', 'Station Zeta, dock 2, free coffee'),
      lines: [
        r('comms', 'Dvě stě tři lidí, pane, já je viděl vystupovat. Jeden kluk mi dal papírovou loď a prý je to Bastion, má to komín.',
          'Two hundred and three people, sir, I watched them come off. One boy gave me a paper ship and says it\'s Bastion, it\'s got a chimney.'),
        r('engineer', 'Holka komín nemá. Ale kdyby chtěla, tak jí ho udělám.',
          'The old girl hasn\'t got a chimney. But if she wants one, I\'ll make her one.'),
        r('tactical', 'Devět útočníků, z toho osm válečných lodí. Piráti: nula.',
          'Nine attackers, eight of them warships. Pirates: none.'),
        r('xo', 'Titulek, který si připravili, nevyjde. Příště už přijdou pod vlajkou.',
          'The headline they had prepared will not run. Next time they will come under their own flag.'),
        r('comms', 'A to je lepší, nebo horší?',
          'And is that better or worse?'),
        r('xo', 'Přehlednější.',
          'Clearer.'),
        r('engineer', 'To vydrží, šéfe. My, loď, všechno. Dejte na mě.',
          'She\'ll hold, skipper. Us, the ship, the lot. Take it from me.'),
      ],
    },
    {
      id: 'm05-zeta-meridian', when: { outcome: 'win' },
      place: t('Stanice Zeta, dok 2', 'Station Zeta, dock 2'),
      lines: [
        r('tactical', 'Dvě stě tři.',
          'Two hundred and three.'),
        r('comms', 'Oni zpívali, pane. Já to říkal, že zpívají.',
          'They were singing, sir. I told you they were singing.'),
        r('engineer', 'Na stanici stojí tři tisíce lidí a všichni drží hrnek a nikdo nepije.',
          'There\'s three thousand people out there holding mugs and nobody\'s drinking.'),
        r('xo', 'Do zítřka to bude titulek. Bude v něm naše jméno a bude to pravda, kapitáne. Zbytek článku ne.',
          'By tomorrow it will be a headline. It will have our name in it and it will be true, Captain. The rest of the article will not.'),
        sami('xo', 'Nebudu vám říkat, že to nešlo jinak. Šlo.',
          'I will not tell you it could not have gone otherwise. It could.'),
      ],
    },
    {
      id: 'm05-prohra', when: { outcome: 'lose' },
      place: t('Ticho', 'Silence'),
      lines: [
        r('tactical', 'Stanice: tři tisíce lidí.',
          'Station: three thousand people.'),
        r('xo', 'Znovu, kapitáne. Od začátku.',
          'Again, Captain. From the top.'),
      ],
    },
  ],
}
