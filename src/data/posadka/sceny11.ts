import { r, sami, t } from './pomucky'
import type { MissionScenes } from './typy'

/** Mise 11: po pěti letech v simulátoru. */
export const sceny11: MissionScenes = {
  after: [
    {
      id: 'm11-vyhra', when: { outcome: 'win' },
      place: t('Sál Královny Eleanor, rozsvícená světla', 'The Queen Eleanor Hall, lights up'),
      lines: [
        r('comms', 'Kadeti tleskají, pane. Můžu jim pustit tu dechovku?',
          'The cadets are clapping, sir. Can I play them the brass band?'),
        r('engineer', 'Já jsem v penzi, šéfe, já tu mám být jenom na chlebíčky. A stejně jsem celou dobu poslouchal, jestli ta kulisa drží.',
          'I\'m retired, skipper, I\'m only here for the sandwiches. And I still spent the whole time listening for whether the scenery would hold.'),
        r('xo', 'Před soudem jste tehdy mlčel. Já ne, a stejně nás oba povýšili.',
          'You said nothing in court back then. I did, and they promoted us both anyway.', { choice: 'm10:spirit' }),
        r('engineer', 'Ta základna u Cádizu prý dneska vaří pro obě flotily. Slušná kuchyně, řekl bych, že jste udělal dobře.',
          'They say that base at Cádiz cooks for both fleets now. Decent kitchen, I\'d say you did right.', { choice: 'm10:orders' }),
        r('comms', 'Příměří drží pět let, pane, a já už zase spím celou noc.',
          'The armistice has held five years, sir, and I\'m sleeping through the night again.', { choice: 'm10:clean' }),
        r('tactical', 'Simulované ztráty: nepočítám.',
          'Simulated losses: not counting.'),
        r('xo', 'Jeden kadet se mě ptal, jak to tehdy u Cádizu bylo. Řekla jsem mu, ať se zeptá vás a ať nečeká odpověď.',
          'One cadet asked me how it really went at Cádiz. I told him to ask you and not to expect an answer.'),
        r('comms', 'Počkejte, já ho mám na lince. Ptá se, jestli byste to udělal znovu, pane.',
          'Hang on, I\'ve got him on the line. He\'s asking if you\'d do it again, sir.'),
        sami('xo', 'Vybrala jsem ho pro vás, admirále. Je drzý, neposlouchá a zítra nastupuje na celní hlídku.',
          'I picked him out for you, Admiral. He is insolent, he does not listen, and tomorrow he reports to the customs picket.'),
      ],
    },
    {
      id: 'm11-prohra', when: { outcome: 'lose' },
      place: t('Sál Královny Eleanor', 'The Queen Eleanor Hall'),
      lines: [
        r('engineer', 'Aspoň že ty chlebíčky jsou skutečný.',
          'At least the sandwiches are real.'),
        r('xo', 'Znovu, admirále. Od začátku.',
          'Again, Admiral. From the top.'),
      ],
    },
  ],
}
