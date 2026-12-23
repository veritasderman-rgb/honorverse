import { r, t } from './pomucky'
import type { MissionScenes } from './typy'

/** Mise 2: první rozhodnutí. Konvoji říct pravdu, nebo klid? */
export const sceny02: MissionScenes = {
  before:
    {
      id: 'm02-porada',
      place: t('Kajuta Dauntless, hodinu před vyplutím', 'The captain\'s cabin, Dauntless, one hour before departure'),
      lines: [
        r('comms', 'Pane, já něco zachytil a doufám, že se pletu. Piráti v Pomezí si předávají seznam a je to náš náklad, bedna po bedně, a my ještě ani nevypluli.',
          'Sir, I\'ve picked something up and I hope I\'m wrong. Pirates in the Marches are passing a list around and it\'s our cargo, crate by crate, and we haven\'t even left yet.'),
        r('tactical', 'Seznam souhlasí na sto procent. Včetně překlepu na straně tři.',
          'The list matches one hundred percent. Including the typo on page three.'),
        r('engineer', 'To jim ho musel někdo opsat na celnici. Já jim říkal, ať tam neposílají toho s tím uhlazeným knírem.',
          'So somebody at customs copied it out for them. I told them not to send the fellow with the tidy moustache.'),
        r('xo', 'Čtyři civilní kapitáni čekají na rozkazy k plavbě. Když to budou vědět, jeden z nich se může otočit. Když ne, budou se jednou ptát, proč to nevěděli.',
          'Four civilian masters are waiting for sailing orders. If they know, one of them may turn back. If they do not, one day they will ask why they did not.'),
        r('comms', 'Kapitán Argonautu má s sebou na lodi ženu, pane. Jenom říkám.',
          'Argonaut\'s master has his wife aboard, sir. I\'m just saying.'),
      ],
    },
  choice: {
    id: 'm02',
    options: [
      {
        id: 'rekni', text: t('„Řekněte jim to. Všechno."', '"Tell them. All of it."'),
        note: t('Konvoj ví, co ho čeká. Kapitáni si to budou pamatovat.', 'The convoy knows what is coming. Its masters will remember.'),
        trust: { comms: 1, xo: 1 },
      },
      {
        id: 'mlcet', text: t('„Zatím nic neříkejte. Potřebuji je v klidu."', '"Say nothing yet. I need them calm."'),
        note: t('Konvoj vypluje v klidu. Kapitáni si to budou pamatovat.', 'The convoy sails calmly. Its masters will remember.'),
        trust: { tactical: 1, comms: -1 },
      },
    ],
  },
  after: [
    {
      id: 'm02-cil', when: { outcome: 'win' },
      place: t('Jídelna Dauntless, po příletu', 'The mess on Dauntless, after arrival'),
      lines: [
        r('engineer', 'V těch vracích je munice, šéfe. Imperiální, letošní série, ještě v konzervačním tuku. Piráti nefasují nové věci. Piráti kradou staré.',
          'There\'s ordnance in those wrecks, skipper. Imperial, this year\'s run, still in preserving grease. Pirates don\'t get issued new kit. Pirates steal old kit.'),
        r('tactical', 'Náklad doručen: čtyři lodě ze čtyř.',
          'Cargo delivered: four ships out of four.', { ownLossesMax: 0 }),
        r('tactical', 'Náklad doručen. Jedna loď chybí.',
          'Cargo delivered. One ship missing.', { ownLossesMin: 1 }),
        r('comms', 'A kapitán Argonautu mi potřásl rukou, pane! Teda přes rádio, ale řekl, že mi potřásá rukou.',
          'And Argonaut\'s master shook my hand, sir! Over the radio, I mean, but he said he was shaking my hand.', { choice: 'm02:rekni', notDestroyed: 2 }),
        r('comms', 'Kapitán Argonautu se ptal, jestli jsme to věděli, pane. Já řekl, že se zeptám.',
          'Argonaut\'s master asked whether we knew, sir. I said I\'d find out.', { choice: 'm02:mlcet', notDestroyed: 2 }),
        r('comms', 'Argonaut se neozývá, pane. Já to zkouším pořád dokola, jeho žena měla v hlasu takový smích.',
          'Argonaut isn\'t answering, sir. I keep trying, his wife had this laugh in her voice.', { destroyed: 2 }),
        r('xo', 'Zapište to celé, praporčíku. I to, co jste slyšel před vyplutím.',
          'Put all of it in the log, Ensign. Including what you heard before we sailed.'),
        r('engineer', 'A za konzervu imperiálního tuku nám Admiralita pošle medaili, viďte.',
          'And for a tin of Imperial grease the Admiralty\'ll send us a medal, won\'t it.'),
        r('xo', 'Pošle nám větu: Pokračujte v hlídce.',
          'It will send us a sentence: Continue the patrol.'),
      ],
    },
    {
      id: 'm02-prohra', when: { outcome: 'lose' },
      place: t('Můstek Dauntless', 'The bridge of Dauntless'),
      lines: [
        r('comms', 'Argonaut volal až do konce, pane. Já mu pořád říkal, že letíme.',
          'Argonaut kept calling right to the end, sir. I kept telling him we were coming.'),
        r('xo', 'Znovu, kapitáne. Od začátku.',
          'Again, Captain. From the top.'),
      ],
    },
  ],
}
