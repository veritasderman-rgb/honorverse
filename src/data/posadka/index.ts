/** Scény a volby posádky podle id mise. */
import { OBLOUK, zOblouku } from '../oblouk'
import { sceny01 } from './sceny01'
import { sceny02 } from './sceny02'
import { sceny03 } from './sceny03'
import { sceny04 } from './sceny04'
import { sceny05 } from './sceny05'
import { sceny06 } from './sceny06'
import { sceny07 } from './sceny07'
import { sceny08 } from './sceny08'
import { sceny09 } from './sceny09'
import { sceny10 } from './sceny10'
import { sceny11 } from './sceny11'
import type { MissionOutcomeChoice, MissionScenes } from './typy'

export * from './typy'

export const CREW_SCENES: Record<string, MissionScenes> = {
  mission01: sceny01, mission02: sceny02, mission03: sceny03, mission04: sceny04,
  mission05: sceny05, mission06: sceny06, mission07: sceny07, mission08: sceny08,
  mission09: sceny09, mission10: sceny10, mission11: sceny11,
  ...zOblouku(b => b.scenes),
}

/** Rozhodnutí, která padnou uvnitř mise a posádka si je pamatuje. */
export const OUTCOME_CHOICES: Record<string, MissionOutcomeChoice[]> = {
  mission04: [{
    id: 'm04',
    options: [
      { id: 'zachranil', when: { flag: 'hermes-saved' }, trust: { comms: 1, engineer: 1 } },
      { id: 'nechal', when: {}, trust: { comms: -1 } },
    ],
  }],
  // Pollux je v misi 6 falešná Vytrvalá (id 9041): zničený Arriaga se ve finále zmíní o člunu
  mission06: [{
    id: 'm06p',
    options: [
      { id: 'znicen', when: { destroyed: 9041 } },
      { id: 'ujel', when: {} },
    ],
  }],
  mission08: [{
    id: 'm08',
    options: [
      { id: 'kryl', when: { notDestroyed: 2 }, trust: { xo: 1, comms: 1 } },
      { id: 'ztratil', when: {}, trust: { comms: -1 } },
    ],
  }],
  // přežil Bastion obranu Křižovatky? (mise 15)
  mission09: [{
    id: 'm09b',
    options: [
      { id: 'padl', when: { destroyed: 3 } },
      { id: 'zije', when: {} },
    ],
  }],
  mission10: [{
    id: 'm10',
    options: [
      { id: 'clean', when: { flag: 'ending-clean' }, trust: { engineer: 1 } },
      { id: 'spirit', when: { flag: 'ending-spirit' }, trust: { engineer: 1, xo: -1 } },
      { id: 'orders', when: { flag: 'ending-orders' }, trust: { tactical: 1, xo: 1 } },
    ],
  }, {
    // přežil Arriaga (id 6)? rozhoduje, kdo přeběhne v misi 26
    id: 'm10a',
    options: [
      { id: 'mrtev', when: { destroyed: 6 } },
      { id: 'zije', when: {} },
    ],
  }],
  ...Object.fromEntries(OBLOUK.flatMap(b => (b.outcomes ? [[b.scenario.id, b.outcomes]] : []))),
}
