import { r, sami, t } from './pomucky'
import type { MissionScenes } from './typy'

/** Mise 1: lidé se představí. Volba tu není, hráč se teprve rozkoukává. */
export const sceny01: MissionScenes = {
  after: [
    {
      id: 'm01-vzdal', when: { outcome: 'win', surrendered: 2 },
      place: t('Nákladový prostor Cygnusu, o tři hodiny později', 'The hold of Cygnus, three hours later'),
      lines: [
        r('engineer', 'Zemědělské stroje. Šéfe, jestli je tohle pluh, tak já jsem baletka. Impelerové spojky, doradské, ještě v tovární mastnotě.',
          'Farm machinery. Skipper, if that\'s a plough, I\'m a ballerina. Impeller couplings, Doradan, still in factory grease.'),
        r('comms', 'A já to říkal! Teda já říkal šifrování, ne spojky, ale kdo by si pamatoval podrobnosti.',
          'I said so! Well, I said encryption, not couplings, but who remembers details.'),
        r('xo', 'Já.', 'I do.'),
        r('tactical', 'Sto šedesát kusů. Čtyři na trup, čtyřicet trupů.', 'One hundred and sixty units. Four per hull, forty hulls.'),
        r('comms', 'Čtyřicet lodí na co?', 'Forty ships for what?'),
        r('xo', 'Na to se zítra zeptá Admiralita. Poslední odpal byl čistý, kapitáne. Rozhodnutí před ním přišlo pozdě.',
          'The Admiralty will ask that tomorrow. The last launch was clean, Captain. The decision before it came late.'),
        r('engineer', 'Reyes, to byla pochvala?', 'Reyes, was that a compliment?'),
        r('tactical', 'Polovina.', 'Half of one.'),
        sami('xo', 'Celou směnu se chcete zeptat, proč jsem si o tuhle loď požádala. Zeptejte se, až bude mít odpověď smysl.',
          'You have wanted to ask all watch why I requested this ship. Ask me when the answer will mean something.'),
      ],
    },
    {
      id: 'm01-vybuchl', when: { outcome: 'win' },
      place: t('Můstek Dauntless', 'The bridge of Dauntless'),
      lines: [
        r('comms', 'Oni ještě vysílali, pane. Když to… oni prostě vysílali. Ne nám. Někdo tam říkal číslo na kajutu.',
          'They were still transmitting, sir. When it… they were just transmitting. Not to us. Somebody was reading out a cabin number.'),
        r('tactical', 'Dvaadvacet lidí podle manifestu.', 'Twenty-two people on the manifest.'),
        r('engineer', 'Podle manifestu taky vezli pluhy.', 'The manifest also said ploughs.'),
        r('xo', 'Důkaz jsme rozstříleli na kusy menší než dlaň. Najděte mi kus s výrobním číslem, šéfinženýre.',
          'We shot our evidence into pieces smaller than my hand. Find me one with a serial number, Chief.'),
        r('engineer', 'Mám ho v kapse. Doradské loděnice, letošní.', 'It\'s in my pocket. Doradan yards, this year\'s.'),
        r('comms', 'Pane, já ten záznam… mám ho smazat?', 'Sir, that recording… should I delete it?'),
        r('xo', 'Ne. Archivujte ho. Zapomínat se naučíte sám.', 'No. Archive it. Forgetting you will learn on your own.'),
      ],
    },
    {
      id: 'm01-unikl', when: { outcome: 'lose' },
      place: t('Můstek Dauntless', 'The bridge of Dauntless'),
      lines: [
        r('tactical', 'Jedna minuta. Tolik chybělo.', 'One minute. That was the difference.', { notDestroyed: 1 }),
        r('engineer', 'Holka by ho dala, šéfe. Kdybychom jí to řekli včas.', 'The old girl would\'ve had him, skipper. If we\'d told her in time.', { notDestroyed: 1 }),
        r('comms', 'Tak napíšem, co jsme slyšeli, ne? Vojenské šifrování, vojenský kompenzátor, to přece někdo musí číst!',
          'So we write up what we heard, right? Military encryption, military compensator, somebody has to read that!', { notDestroyed: 1 }),
        r('xo', 'Napište to. Přečte se to, až se to stane podruhé.', 'Write it. It will be read when it happens a second time.', { notDestroyed: 1 }),
        r('xo', 'Znovu, kapitáne. Od začátku.', 'Again, Captain. From the top.', { destroyed: 1 }),
      ],
    },
  ],
}
