import { r, sami, t } from './pomucky'
import type { MissionScenes } from './typy'

/** Mise 10: poslední otázky před Cádizem a tři konce. */
export const sceny10: MissionScenes = {
  before:
    {
      id: 'm10-predvecer',
      place: t('Vladař, noc před Cádizem', 'Vladař, the night before Cádiz'),
      lines: [
        r('engineer', 'Ptáte se, jestli to vydrží. Nevím, šéfe. Všechno jsem změřil a nevím, a je mi líto, že to nevíte ode mě poprvé až dneska.',
          'You\'re asking if she\'ll hold. I don\'t know, skipper. I\'ve measured everything and I don\'t know, and I\'m sorry tonight\'s the first time you hear that from me.'),
        r('comms', 'Já už bych radši ty lodě neposlouchal, když končí. Ale když to neudělám já, tak to neuslyší nikdo, takže jo. Budu.',
          'I\'d rather not listen to ships any more when they end. But if I don\'t, nobody hears it, so yes. I will.'),
        r('xo', 'Zítra vám možná budu muset říct ne, kapitáne. Řeknu to jednou a potom udělám, co přikážete.',
          'Tomorrow I may have to tell you no, Captain. I will say it once, and then do as you order.'),
        sami('tactical', 'Čtyři tisíce šest set dvanáct. Naši i jejich, od Tharsis. Má ten součet smysl?',
          'Four thousand six hundred and twelve. Ours and theirs, since Tharsis. Does that sum mean anything?'),
      ],
    },
  after: [
    {
      id: 'm10-ciste', when: { outcome: 'win', flag: 'ending-clean' },
      place: t('Vladař, Cádiz za zádí', 'Vladař, Cádiz astern'),
      lines: [
        r('comms', 'Příměří, pane! Přišlo teď, pozdě, teda včas, já nevím, prostě je podepsané!',
          'The armistice, sir! It just came, too late, I mean in time, I don\'t know, it\'s signed!'),
        r('engineer', 'Vydržela. Nesliboval jsem to a vydržela.',
          'She held. I didn\'t promise it and she held.'),
        r('tactical', 'Přestávám počítat.',
          'I am stopping the count.'),
        r('comms', 'Arriaga se vzdal a chce vrátit zápisník, pane. Prý tam má něco i o vás.',
          'Arriaga surrendered and wants his notebook back, sir. He says there\'s something in it about you.', { surrendered: 6 }),
        r('comms', 'Arriaga vysílal do konce, pane. Poslední věta byla: Zapište, že jsem měl pravdu.',
          'Arriaga was transmitting to the end, sir. The last sentence was: Log that I was right.', { destroyed: 6 }),
        r('xo', 'Zapište to, praporčíku. Měl.',
          'Log it, Ensign. He was.', { destroyed: 6 }),
        sami('xo', 'Jednou jsem vám řekla, že vás ta hlídka naučí pokoře, nebo zabije nudou. Mýlila jsem se v obojím.',
          'I once told you that picket would teach you humility or bore you to death. I was wrong on both counts.'),
      ],
    },
    {
      id: 'm10-duch', when: { outcome: 'win', flag: 'ending-spirit' },
      place: t('Vladař, Cádiz za zádí', 'Vladař, Cádiz astern'),
      lines: [
        r('comms', 'Mám potvrdit příjem rozkazu, pane? Mám tam napsat… kdy jsme ho dostali?',
          'Should I acknowledge the order, sir? Should I put down… when we received it?'),
        r('xo', 'Napište pravdu. S časem.',
          'Write the truth. With the time.'),
        r('tactical', 'Padesát devět minut před platností. Základna: pět set lidí.',
          'Fifty-nine minutes before it took effect. The base: five hundred people.'),
        r('engineer', 'Já u soudu řeknu, že jsem měl puštěnou vrtačku a nic neslyšel. A bude to pravda, šéfe, já si ji pustil.',
          'I\'ll tell the court I had the drill running and heard nothing. And it\'ll be true, skipper, I switched it on.'),
        r('comms', 'Arriaga vysílal do konce, pane. Poslední věta byla: Zapište, že jsem měl pravdu.',
          'Arriaga was transmitting to the end, sir. The last sentence was: Log that I was right.', { destroyed: 6 }),
        sami('xo', 'Řekla jsem ne. Budu to muset zopakovat i před soudem a pak dodám, že bych s vámi letěla znovu.',
          'I said no. I shall have to repeat that in court, and then I will add that I would fly with you again.'),
      ],
    },
    {
      id: 'm10-rozkaz', when: { outcome: 'win', flag: 'ending-orders' },
      place: t('Vladař, za hyperlimitem', 'Vladař, beyond the hyper limit'),
      lines: [
        r('comms', 'Příměří platí, pane. Na všech kanálech je najednou slyšet, jak lidi dýchají.',
          'The armistice holds, sir. On every channel you can suddenly hear people breathing.'),
        r('engineer', 'A ta základna tam stojí a svítí si.',
          'And that base is sitting there with its lights on.'),
        r('tactical', 'Pět set lidí na ní dnes večer povečeří. To je taky číslo.',
          'Five hundred people on it will have supper tonight. That is a number too.'),
        r('comms', 'Arriaga poslal zprávu, pane, jenom pro vás: Já bych nepřestal. Děkuji, že vy ano.',
          'Arriaga sent a message, sir, just for you: I would not have stopped. Thank you for stopping.', { notDestroyed: 6 }),
        sami('xo', 'Čekala jsem, že vám budu muset říct ne. Nemusela jsem a nevím, jestli mě to těší.',
          'I expected to have to tell you no. I did not, and I am not sure it pleases me.'),
      ],
    },
    {
      id: 'm10-prohra', when: { outcome: 'lose' },
      place: t('Ticho', 'Silence'),
      lines: [
        r('engineer', 'Tak teď už to vím, šéfe.',
          'Well, now I know, skipper.'),
        r('xo', 'Znovu, kapitáne. Od začátku.',
          'Again, Captain. From the top.'),
      ],
    },
  ],
}
