import { r, sami, t } from './pomucky'
import type { MissionScenes } from './typy'

/** Mise 8: spojenec, který neposlouchá. */
export const sceny08: MissionScenes = {
  after: [
    {
      id: 'm08-claymore-zije', when: { outcome: 'win', notDestroyed: 2 },
      place: t('Bastion, důstojnická jídelna. MacAllan přinesl láhev.', 'Bastion, the wardroom. MacAllan has brought a bottle.'),
      lines: [
        r('claymore', 'Bratr mi vzkázal, že na mě počká. Pil na vás, Rowane, tedy piji za něj.',
          'My brother sends word that he will wait. He drank to you, Rowan, so I shall drink for him.'),
        r('xo', 'Porušil jste sestavu, kapitáne MacAllane.',
          'You broke formation, Captain MacAllan.'),
        r('claymore', 'Porušil. A váš kapitán ji porušil po mně. Kdo z nás je horší?',
          'I did. And your captain broke it after me. Which of us is the worse?'),
        r('xo', 'On. Věděl, co dělá.',
          'He is. He knew what he was doing.'),
        r('engineer', 'To je dobrá láhev. Tohle na lodi nevydrží, a to je první věc za půl roku, kterou slibuju.',
          'That\'s a good bottle. That won\'t last aboard, and it\'s the first promise I\'ve made in half a year.'),
        r('tactical', 'Claymore: polovina šachet, celá posádka.',
          'Claymore: half her tubes, all her crew.'),
        r('comms', 'A ten žalm dozpívali, pane. Falešně, ale celý.',
          'And they finished the psalm, sir. Out of tune, but all of it.'),
      ],
    },
    {
      id: 'm08-claymore-mrtev', when: { outcome: 'win' },
      place: t('Bastion, důstojnická jídelna', 'Bastion, the wardroom'),
      lines: [
        r('comms', 'Kaledon chce nahrávku, pane. Tu se žalmem. Já ji poslal i s tím místem, kde končí.',
          'Caledon wants the recording, sir. The one with the psalm. I sent it with the place where it stops.'),
        r('tactical', 'Claymore: dvě stě devadesát lidí. Zapsala jsem je.',
          'Claymore: two hundred and ninety people. I have written them down.'),
        r('engineer', 'Já s ním mluvil den předtím, půjčil si ode mě klíč. Tak ho teda mít nebudu.',
          'I spoke to him the day before, he borrowed a spanner off me. Well, I won\'t be getting it back.'),
        r('xo', 'Mohli jsme se rozdělit a krýt ho. Vy jste se rozhodl jinak a stěna padla, kapitáne. Obojí je pravda.',
          'We could have split and covered him. You decided otherwise and the wall fell, Captain. Both are true.'),
        sami('xo', 'Aliance vydrží. Oni si to spočítali dřív než my.',
          'The alliance will hold. They had done that sum before we did.'),
      ],
    },
    {
      id: 'm08-prohra', when: { outcome: 'lose' },
      place: t('Ticho', 'Silence'),
      lines: [
        r('comms', 'Claymore pořád volá, pane.',
          'Claymore is still calling, sir.', { notDestroyed: 2 }),
        r('xo', 'Znovu, kapitáne. Od začátku.',
          'Again, Captain. From the top.'),
      ],
    },
  ],
}
