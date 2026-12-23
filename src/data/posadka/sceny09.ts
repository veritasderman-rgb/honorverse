import { r, sami, t } from './pomucky'
import type { MissionScenes } from './typy'

/** Mise 9: domov ubráněn. */
export const sceny09: MissionScenes = {
  after: [
    {
      id: 'm09-vyhra', when: { outcome: 'win' },
      place: t('Vladař, vlajkový můstek. Venku svítí Křižovatka.', 'Vladař, the flag bridge. The Junction shines outside.'),
      lines: [
        r('admiral', 'Kapitáne Rowane. Trůnní rada vzala výsledek na vědomí. Její Veličenstvo prý u toho přestalo psát.',
          'Captain Rowan. The Council has noted the result. I am told Her Majesty put down her pen.'),
        r('engineer', 'Co to znamená, že přestala psát?',
          'What does that mean, put down her pen?'),
        r('xo', 'Že jste dostal metál, šéfinženýre.',
          'It means you have a medal, Chief.'),
        r('comms', 'Ze stanice nám volají děti, pane, asi čtyřicet, a každé chce vědět něco jiného. Jedno se ptá, jestli máme na lodi psa.',
          'There are children calling from the station, sir, about forty, and each wants to know something different. One\'s asking if we have a dog aboard.', { ownLossesMax: 0 }),
        r('tactical', 'Eskadra: ztráty žádné.',
          'Squadron: no losses.', { ownLossesMax: 0 }),
        r('tactical', 'Bastion. Čtyři sta deset lidí.',
          'Bastion. Four hundred and ten people.', { destroyed: 3 }),
        r('engineer', 'Byla to hodná holka.',
          'She was a good girl.', { destroyed: 3 }),
        r('admiral', 'Odpočiňte si. V trezoru mám rok starou mapu a ráda bych ji viděla použitou.',
          'Get some rest. There is a year-old map in my safe and I should like to see it used.'),
        sami('xo', 'Přestala jsem vás známkovat, kapitáne. Někdy u Keravu. Jen abyste věděl.',
          'I have stopped marking you, Captain. Somewhere around Kerav. I thought you should know.'),
      ],
    },
    {
      id: 'm09-prohra', when: { outcome: 'lose' },
      place: t('Ticho', 'Silence'),
      lines: [
        r('comms', 'Stanice už neodpovídá, pane.',
          'The station isn\'t answering any more, sir.', { destroyed: 6 }),
        r('xo', 'Znovu, kapitáne. Od začátku.',
          'Again, Captain. From the top.'),
      ],
    },
  ],
}
