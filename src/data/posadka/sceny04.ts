import { r, t } from './pomucky'
import type { MissionScenes } from './typy'

/** Mise 4: ticho, Hermes a důstojník, kterému nikdo nevěří. */
export const sceny04: MissionScenes = {
  after: [
    {
      id: 'm04-zpet', when: { outcome: 'win' },
      place: t('Aurora, první hodina s rozsvíceným klínem', 'Aurora, the first hour with her wedge lit'),
      lines: [
        r('comms', 'Už můžu mluvit nahlas? Já jsem dva dny šeptal, pane, mně už se i zdálo šeptem.',
          'Can I talk out loud now? I\'ve been whispering for two days, sir, I\'ve been dreaming in whispers.'),
        r('engineer', 'Ti z Hermes mi snědli zásobu buchet na měsíc, šéfe. Ale jeden z nich mi opravil dávkovač, takže jsme si kvit.',
          'That Hermes lot ate a month\'s worth of buns, skipper. But one of them fixed my dispenser, so we\'re quits.', { flag: 'hermes-saved' }),
        r('xo', 'Rozkaz jste porušil o šest hodin a čtrnáct lidí. Napsala jsem to do hlášení v tomhle pořadí.',
          'You broke your orders by six hours and fourteen people. I put it in the report in that order.', { flag: 'hermes-saved' }),
        r('comms', 'Hermes je pořád slyšet, pane. Slábne to. Já jenom… vy jste to slyšel taky, že jo.',
          'You can still hear Hermes, sir. It\'s getting fainter. I just… you heard it too, didn\'t you.', { notFlag: 'hermes-saved' }),
        r('xo', 'Rozkaz jste splnil přesně. Tím nemyslím, že se vám bude dobře spát.',
          'You carried out your orders exactly. I do not mean that you will sleep well.', { notFlag: 'hermes-saved' }),
        r('tactical', 'Doky na čtyřicet trupů, zásobníky na šest tisíc raket. Hotové z poloviny.',
          'Docks for forty hulls, magazines for six thousand missiles. Half finished.'),
        r('comms', 'A ten kapitán z Rigelu nás viděl, pane. Arriaga. Čtyřikrát to hlásil a čtyřikrát mu řekli, ať si jde lehnout.',
          'And that captain on Rigel saw us, sir. Arriaga. He reported it four times and four times they told him to go to bed.', { notFlag: 'detected' }),
        r('xo', 'To jméno si zapamatujte. Hlupáci nám škodit nebudou.',
          'Remember that name. It is not the fools who will hurt us.', { notFlag: 'detected' }),
        r('engineer', 'A celá soustava kvůli nám rozsvítila klíny. Hezký ohňostroj, šéfe, jen jsme neměli být důvod.',
          'And the whole system lit up behind us. Lovely fireworks, skipper, only we weren\'t meant to be the occasion.', { flag: 'detected' }),
      ],
    },
    {
      id: 'm04-prohra', when: { outcome: 'lose' },
      place: t('Ticho', 'Silence'),
      lines: [
        r('comms', 'Oni nás slyšeli, pane.',
          'They heard us, sir.'),
        r('xo', 'Znovu, kapitáne. Od začátku.',
          'Again, Captain. From the top.'),
      ],
    },
  ],
}
