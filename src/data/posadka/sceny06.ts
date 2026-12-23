import { r, sami, t } from './pomucky'
import type { MissionScenes } from './typy'

/** Mise 6: posádka se láme. Volba o Havlovi se ozve v misi 7. */
export const sceny06: MissionScenes = {
  before: {
    id: 'm06-strojovna',
    place: t('Strojovna Bastionu, čtyři hodiny po Tharsis', 'Engineering, Bastion, four hours after Tharsis'),
    lines: [
      r('engineer', 'Zadní prstenec jede sotva na třetinu. Čtyři moji odtamtud nevyšli. Brandt, Ilić, Soames a malá Vokounová.',
        'Aft ring\'s barely giving a third. Four of mine didn\'t come out of there. Brandt, Ilić, Soames and little Vokounová.'),
      r('tactical', 'Za zádí Vega, Deneb, Mizar. Přibližují se.', 'Astern: Vega, Deneb, Mizar. Closing.'),
      r('engineer', 'Dostanu z ní víc, šéfe, ale ručně a zevnitř, a tam to ještě svítí. Půjdu já.',
        'I can get more out of her, skipper, but by hand and from inside, and it\'s still hot in there. I\'ll go.'),
      r('xo', 'Ne.', 'No.'),
      r('engineer', 'Já se neptal vás.', 'I wasn\'t asking you.'),
      r('xo', 'Přesto odpovídám. Kdo povede strojovnu, až vás vynesou?', 'I am answering regardless. Who runs engineering once they carry you out?'),
      r('comms', 'Pane, já jenom… Vytrvalou jsem ztratil v rušení, uprostřed slova. To ještě nic neznamená, že ne? Že je ticho?',
        'Sir, I just… I lost Vytrvalá in the jamming, in the middle of a word. That doesn\'t have to mean anything, does it? That it\'s quiet?'),
    ],
  },
  choice: {
    id: 'm06',
    options: [
      {
        id: 'jdi', text: t('„Běžte. Deset minut, ani o vteřinu víc."', '"Go. Ten minutes, not a second more."'),
        note: t('Zadní prstenec začne na 45 %. Havel skončí na ošetřovně.', 'The aft ring starts at 45%. Havel ends up in sickbay.'),
        trust: { engineer: 1, xo: -1 }, wounds: 'engineer', subsystems: { impellerAft: 0.45 },
      },
      {
        id: 'nikdo', text: t('„Nikdo tam nepůjde. Letíme s tím, co máme."', '"Nobody goes in there. We fly with what we have."'),
        note: t('Zadní prstenec zůstane na 35 %. Havel zůstane na nohou.', 'The aft ring stays at 35%. Havel stays on his feet.'),
        trust: { engineer: -1, xo: 1 },
      },
    ],
  },
  after: [
    {
      id: 'm06-dok', when: { outcome: 'win' },
      place: t('Dok u Křižovatky. Loď je konečně zticha.', 'The Junction docks. The ship is quiet at last.'),
      lines: [
        r('comms', 'Vytrvalá mi skončila uprostřed slova. Já si pořád říkám, že ho za ně dořeknu, jenže nevím, které to bylo.',
          'Vytrvalá stopped in the middle of a word. I keep thinking I\'ll finish it for them, only I don\'t know which word it was.', { notFlag: 'trap-sprung' }),
        r('xo', 'Ohlásil jste čtyřicet milisekund, i když jste chtěl, aby to byli oni. Lepší hlášení jsem na Akademii neslyšela.',
          'You reported forty milliseconds although you wanted it to be them. I never heard a better report at the Academy.', { notFlag: 'trap-sprung' }),
        r('comms', 'Měl jsem zakřičet. Řekl jsem to jako vtip, pane, jako vždycky, a oni po nás za to stříleli.',
          'I should\'ve shouted. I said it like a joke, sir, like I always do, and they shot at us for it.', { flag: 'trap-sprung' }),
        r('xo', 'Příště řekněte „ne". Je to krátké slovo, naučím vás ho.', 'Next time say "no". It is a short word, I will teach you.', { flag: 'trap-sprung' }),
        r('tactical', 'Ve strojovně čtyři. Na Vytrvalé… Dál jsem nepočítala.', 'Four in engineering. On Vytrvalá… I stopped counting.'),
        r('engineer', 'Říkal jsem jim, že to vydrží. Brandtovi ještě ráno, u kafe. Už to říkat nebudu.',
          'I told them she\'d hold. Told Brandt that same morning, over coffee. I won\'t be saying it again.', { notChoice: 'm06:jdi' }),
        r('engineer', '(interkomem) Doktorka říká, že si mě tu nechá. Prý jsou na palubě horší případy, ale ti už doktora nepotřebujou.',
          '(over the intercom) Doc says she\'s keeping me. Says there are worse cases aboard, only they don\'t need a doctor any more.', { choice: 'm06:jdi' }),
        r('xo', 'Velitele tří těch lodí jsem podepsala já. Jedním perem, za jedno odpoledne.',
          'I signed off the captains of three of those ships. One pen, one afternoon.'),
        sami('xo', 'Chtěl jste vědět, proč jsem si požádala o vaši loď. Podepsala jsem dvě stě čtyřicet lidí a nikdy jsem neviděla, co se s nimi stane potom.',
          'You wanted to know why I asked for your ship. I signed off two hundred and forty people and never once saw what happened to them afterwards.'),
      ],
    },
    {
      id: 'm06-porazka', when: { outcome: 'lose' },
      place: t('Ticho', 'Silence'),
      lines: [
        r('tactical', 'Záznam má jedenáct minut. Nikdo ho neuvidí.', 'The record runs eleven minutes. Nobody will see it.'),
        r('xo', 'Znovu, kapitáne. Od začátku.', 'Again, Captain. From the top.'),
      ],
    },
  ],
}
