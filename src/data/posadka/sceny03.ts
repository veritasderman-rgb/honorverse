import { r, sami, t } from './pomucky'
import type { MissionScenes } from './typy'

/** Mise 3: první skutečný boj. Halvorsen odpoví na otázku z mise 1 jen napůl. */
export const sceny03: MissionScenes = {
  after: [
    {
      id: 'm03-vyhra', when: { outcome: 'win' },
      place: t('Strojovna Dauntless, čtyři hodiny po boji', 'Engineering, Dauntless, four hours after the fight'),
      lines: [
        r('engineer', 'Boční štíty na kaši, dva kompenzátory na odpis a kafe na stropě. Jinak je holka v náladě, šéfe.',
          'Sidewalls are mush, two compensators for the bin and coffee on the ceiling. Otherwise the old girl\'s in fine spirits, skipper.'),
        r('comms', 'V tom Mercatoru našli navigační jádro, pane, a je tam jedno místo pořád dokola, teda soustava, kde Impérium nic nemá. Cádiz.',
          'They found the navigation core in Mercator, sir, and one place comes up over and over, a system where the Empire has nothing. Cádiz.'),
        r('tactical', 'Jedenáct letů za rok. Na nic se tolikrát nelétá.',
          'Eleven runs in a year. Nobody flies to nothing that often.'),
        r('engineer', 'Podívejte, on se vzdal i s kuchařem. Ten chlap umí knedlíky, šéfe, nemohli bychom si ho nechat?',
          'He surrendered with his cook, skipper. The man can make dumplings, could we not keep him?', { surrendered: 2 }),
        r('xo', 'Vzdálenost jste držel, i když vás prosil, abyste se přiblížil. Takových kapitánů jsem na Akademii měla málo.',
          'You kept your distance although he begged you to come closer. I had few captains like that at the Academy.'),
        r('comms', 'To byla celá pochvala! Reyes, že to byla celá?',
          'That was a whole compliment! Reyes, that was a whole one, wasn\'t it?'),
        r('tactical', 'Tři čtvrtiny.',
          'Three quarters.'),
        sami('xo', 'Ještě se neptejte, kapitáne. Dnes nikdo neumřel.',
          'Do not ask me yet, Captain. Nobody died today.'),
      ],
    },
    {
      id: 'm03-prohra', when: { outcome: 'lose' },
      place: t('Ticho', 'Silence'),
      lines: [
        r('tactical', 'Vzdálenost při první salvě: moc malá.',
          'Range at the first salvo: too short.'),
        r('xo', 'Znovu, kapitáne. Od začátku.',
          'Again, Captain. From the top.'),
      ],
    },
  ],
}
