/**
 * Situační hlásky posádky — deterministické, edge-triggered.
 * Výběr varianty jde přes rand() nad FORKEM state.rng (seed = aktuální stav
 * rng ⊕ hash klíče kategorie): volba je plně deterministická (stejný seed
 * a průběh ⇒ stejný text), ale hlavní proud rng se NEPOSOUVÁ — hlásky
 * nesmí měnit průběh bitev (deterministické E2E běhy misí zůstávají
 * bitově identické). Hrany drží state.flags s klíči `said:<kategorie>:<id>`,
 * takže se hlásky neopakují. Hlásky dostává JEN strana hráče: mluví posádka
 * lodi s doctrine 'player' (event kind 'message' se speaker — komunikační
 * panel zůstává misím a kapitulacím).
 *
 * Volající hooky: sensors (kontakt, klasifikace), weapons (příchozí salva),
 * damage (zásah vlastní lodi), defense (pozorovaný zásah nepřítele),
 * ai (útěk piráta), crew (stavové kontroly: trup/munice/CM/obálka).
 */
import type { ShipState, SimState, Speaker } from './types'
import { SHIP_CLASSES } from '../data/defs'
import { rand } from './rng'

/** trupové kódy VÁLEČNÝCH lodí (klasifikační hláška) */
const WARSHIP_HULLS = new Set(['DD', 'CL', 'CA', 'BC', 'DN', 'SD', 'LAC'])

/** práh těžkého zásahu — poškození paprsku prošlé do trupu */
export const HEAVY_HIT_DAMAGE = 12

/** podíl zásobníku, pod kterým padne hláška „dochází munice" */
export const LOW_AMMO_FRACTION = 0.25

/** první nezničená loď ovládaná hráčem (mluvčí flotilových hlášek) */
function playerShip(state: SimState): ShipState | undefined {
  return state.ships.find(s => s.doctrine === 'player' && !s.destroyed)
}

/** hrana: true jen při PRVNÍM volání s daným klíčem (flag v state.flags) */
function once(state: SimState, key: string): boolean {
  if (state.flags[key] === true) return false
  state.flags[key] = true
  return true
}

/** FNV-1a hash klíče kategorie (mix do seedu forku) */
function hashKey(key: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < key.length; i++) {
    h = Math.imul(h ^ key.charCodeAt(i), 0x01000193)
  }
  return h >>> 0
}

/**
 * Deterministický výběr varianty: rand() nad forkem rng seedovaným
 * z aktuálního state.rng.s ⊕ hash(key). Hlavní proud se neposouvá.
 * Vrací text + voId nahrávky (`<voPrefix>-<index od 1>`, viz docs/VO_LINES.md).
 */
function pick(
  state: SimState, key: string, voPrefix: string, variants: string[],
): { text: string; voId: string } {
  const fork = { s: (state.rng.s ^ hashKey(key)) >>> 0 }
  const i = Math.min(variants.length - 1, Math.floor(rand(fork) * variants.length))
  return { text: variants[i], voId: `${voPrefix}-${i + 1}` }
}

/** sehraná posádka (aspoň pět společných výher) mluví kratšími větami; flag nastavuje ui/posadka/vliv */
const veterans = (state: SimState): boolean => state.flags['crew:veterans'] === true

/** hláška posádky (kind 'message' + speaker; UI slowdown řeší jiné eventy) */
function say(
  state: SimState, ship: ShipState, speaker: Speaker,
  line: { text: string; voId: string },
): void {
  state.events.push({
    t: state.t, kind: 'message', shipId: ship.id, side: ship.side, speaker,
    text: line.text, voId: line.voId,
  })
}

// ---------- kategorie ----------

/** první nepřátelský kontakt mise (comms) — hook: sensors při contactNew */
export function voiceFirstContact(state: SimState, target: ShipState): void {
  if (target.side !== 'enemy') return
  const own = playerShip(state)
  if (!own) return
  if (!once(state, 'said:first-contact:mission')) return
  say(state, own, 'comms', veterans(state)
    ? pick(state, 'first-contact', 'crew-contact-v', [
      'Kontakt, pane. Mlčí.',
      'Cizí klín, pane, a tentokrát vím čí.',
    ])
    : pick(state, 'first-contact', 'crew-contact', [
      'Kontakt, pane, impelerový, máme ho na pasivech! Kdo to je, to ještě nevím, ale řeknu vám to první.',
      'Pane, něco tam je, teda někdo, cizí klín. Zapisuju čas a předávám Reyes.',
      'Máme společnost, pane, a nepředstavila se, takže to asi nebude pošta.',
      'Nový kontakt, pane! Zatím je to jenom tečka, ale tečka s klínem.',
    ]))
}

/** klasifikace VÁLEČNÉ lodi (tactical) — hook: sensors, jednou na loď */
export function voiceWarshipClassified(state: SimState, target: ShipState): void {
  if (target.side !== 'enemy') return
  const def = SHIP_CLASSES[target.classId]
  if (!def || !WARSHIP_HULLS.has(def.hullCode)) return
  const own = playerShip(state)
  if (!own) return
  if (!once(state, `said:warship:${target.id}`)) return
  say(state, own, 'tactical', veterans(state)
    ? pick(state, `warship:${target.id}`, 'crew-warship-v', [
      `${def.name}. Známe.`,
      `${def.name}. Řešení mám z minula.`,
    ])
    : pick(state, `warship:${target.id}`, 'crew-warship', [
      `Válečná loď, ${def.name}. Přepočítávám řešení.`,
      `Klasifikace: ${def.name}. Obchodník: nula procent.`,
      `Identifikace potvrzena, ${def.name}. Odstup je zatím levnější než protirakety.`,
    ]))
}

/** první příchozí salva mise (tactical) — hook: weapons.launchSalvo */
export function voiceIncomingSalvo(state: SimState, shooter: ShipState, target: ShipState, count: number): void {
  if (shooter.side !== 'enemy' || target.side !== 'player') return
  const own = playerShip(state)
  if (!own) return
  if (!once(state, 'said:first-vampire:mission')) return
  say(state, own, 'tactical', veterans(state)
    ? pick(state, 'first-vampire', 'crew-vampire-v', [
      `${count}. Čekala jsem víc.`,
      `Přilétá ${count}. Postup znáte.`,
    ])
    : pick(state, 'first-vampire', 'crew-vampire', [
      `Odpal. Raket ${count}, na nás.`,
      `Přilétá ${count}. Protirakety nabité.`,
      `Salva: ${count}. Počítám dolet.`,
      `Raket na příletu: ${count}. Bodová obrana sleduje.`,
    ]))
}

/** zásah vlastní lodi: lehký (engineer) / těžký (xo) — hook: damage.applyBeamDamage */
export function voiceOwnHit(state: SimState, ship: ShipState, hullDamage: number): void {
  if (ship.doctrine !== 'player' || ship.destroyed) return
  if (hullDamage >= HEAVY_HIT_DAMAGE) {
    if (!once(state, `said:hit-heavy:${ship.id}`)) return
    say(state, ship, 'xo', veterans(state)
      ? pick(state, `hit-heavy:${ship.id}`, 'crew-hitheavy-v', [
        'Těžký zásah. Lidé vědí, co mají dělat, a vy také, kapitáne.',
        'Tohle bolelo. Dál, kapitáne.',
      ])
      : pick(state, `hit-heavy:${ship.id}`, 'crew-hitheavy', [
        'Těžký zásah, tři paluby. Na vás je kurz, kapitáne, o škody se postarám.',
        'Prošlo to štítem i trupem. Přepážky drží.',
        'Zásah do hloubky. Další takový si nemůžeme dovolit, kapitáne.',
      ]))
  } else {
    if (!once(state, `said:hit-light:${ship.id}`)) return
    say(state, ship, 'engineer', veterans(state)
      ? pick(state, `hit-light:${ship.id}`, 'crew-hitlight-v', [
        'Škrábnutí, šéfe. Já mám horší od kočky.',
        'Další do sbírky. Drží, změřil jsem to.',
      ])
      : pick(state, `hit-light:${ship.id}`, 'crew-hitlight', [
        'Šlehla nás, potvora. Lak pryč, holka drží, šéfe.',
        'Díra jako dlaň, šéfe. Zalátám ji dřív, než to řeknete lodníkovi.',
        'Štít to sežral skoro celý. Dejte jí chvilku, šéfe, ať to stráví.',
      ]))
  }
}

/** pozorovaný zásah nepřítele (tactical) — hook: defense.resolveTerminal */
export function voiceEnemyHit(state: SimState, target: ShipState): void {
  if (target.side !== 'enemy') return
  const own = playerShip(state)
  if (!own) return
  // hlásíme jen zásah, který naše strana skutečně vidí (kontakt na cíl)
  if (!state.contacts.player.some(c => c.shipId === target.id)) return
  if (!once(state, `said:enemy-hit:${target.id}`)) return
  say(state, own, 'tactical', veterans(state)
    ? pick(state, `enemy-hit:${target.id}`, 'crew-enemyhit-v', [
      'Zásah. Zapisuji.',
      'Zásah. Tam, kam měl přijít.',
    ])
    : pick(state, `enemy-hit:${target.id}`, 'crew-enemyhit', [
      'Zásah. Cíl ztrácí atmosféru.',
      'Zásah potvrzen. Úlomky na všech pásmech.',
      'Zásah. Klín cíle kolísá o dvanáct procent.',
    ]))
}

/** nepřítel prchá (tactical) — hook: ai.ts při přechodu piráta do útěku */
export function voiceEnemyFleeing(state: SimState, enemy: ShipState): void {
  if (enemy.side !== 'enemy') return
  const own = playerShip(state)
  if (!own) return
  // hláška jen když hráčova strana loď vidí (kontakt drží)
  if (!state.contacts.player.some(c => c.shipId === enemy.id)) return
  if (!once(state, `said:enemy-fleeing:${enemy.id}`)) return
  say(state, own, 'tactical', veterans(state)
    ? pick(state, `enemy-fleeing:${enemy.id}`, 'crew-fleeing-v', [
      'Utíká. Rozumný.',
      'Otočil se. Další na seznam živých.',
    ])
    : pick(state, `enemy-fleeing:${enemy.id}`, 'crew-fleeing', [
      'Cíl se otáčí. Vektor od nás, plný výkon.',
      'Utíká. Dohnat ho stojí čas, nechat ho stojí méně raket.',
      'Kontakt opouští boj. Řešení držím ještě minutu.',
    ]))
}

// ---------- stavové kontroly (tick z updateCrew) ----------

/** trup lodi hráče pod 50 % (xo, jednou) */
function checkHull(state: SimState, ship: ShipState): void {
  const def = SHIP_CLASSES[ship.classId]
  if (!def || ship.hull >= 0.5 * def.hullPoints) return
  if (!once(state, `said:hull50:${ship.id}`)) return
  say(state, ship, 'xo', veterans(state)
    ? pick(state, `hull50:${ship.id}`, 'crew-hull50-v', [
      'Pod polovinou. Věřím vám, kapitáne, ale pospěšte si.',
      'Půl lodi. Vrátili jsme se i s menším kusem.',
    ])
    : pick(state, `hull50:${ship.id}`, 'crew-hull50', [
      'Trup je pod polovinou, kapitáne. Jestli máte plán, chci ho slyšet teď.',
      'Polovina trupu je pryč. Rozhodněte, co z té druhé chcete zachránit.',
      'Hlášení škod čtu už jen od nejhoršího, kapitáne.',
    ]))
}

/** rakety pod 25 % zásobníku (tactical, jednou) */
function checkMissiles(state: SimState, ship: ShipState): void {
  const def = SHIP_CLASSES[ship.classId]
  if (!def || def.magazineMissiles <= 0) return
  if (ship.missiles >= LOW_AMMO_FRACTION * def.magazineMissiles) return
  if (!once(state, `said:ammo-low:${ship.id}`)) return
  say(state, ship, 'tactical', veterans(state)
    ? pick(state, `ammo-low:${ship.id}`, 'crew-ammolow-v', [
      'Čtvrtina raket. Šetřím bez rozkazu.',
      'Rakety docházejí. Každou jsem si napsala.',
    ])
    : pick(state, `ammo-low:${ship.id}`, 'crew-ammolow', [
      'Rakety: pod čtvrtinou.',
      'Zásobník pod pětadvacet procent. Doporučuji poloviční salvy.',
      'Raket zbývá na pár salv. Vyberte cíle.',
    ]))
}

/** protirakety pod 25 % zásobníku (tactical, jednou) */
function checkCMs(state: SimState, ship: ShipState): void {
  const def = SHIP_CLASSES[ship.classId]
  if (!def || def.magazineCMs <= 0) return
  if (ship.cms >= LOW_AMMO_FRACTION * def.magazineCMs) return
  if (!once(state, `said:cm-low:${ship.id}`)) return
  say(state, ship, 'tactical', veterans(state)
    ? pick(state, `cm-low:${ship.id}`, 'crew-cmlow-v', [
      'Protirakety docházejí. Tohle už jsme přežili, dvakrát.',
      'Čtvrtina protiraket. Vím, které pustit.',
    ])
    : pick(state, `cm-low:${ship.id}`, 'crew-cmlow', [
      'Protirakety: pod čtvrtinou. Obrana řídne.',
      'Protiraket zbývá málo. Zbytek je na bodové obraně a klínu.',
      'Obrana má poslední čtvrtinu. Pouštím ji jen na jisté zásahy.',
    ]))
}

/**
 * Cíl vstoupil do naší poháněné obálky (tactical, jednou na cíl).
 * Obálku hlásí volající (crew.ts počítá poweredEnvelope) — voice drží hranu.
 */
export function voiceTargetInEnvelope(state: SimState, ship: ShipState, target: ShipState): void {
  if (ship.doctrine !== 'player' || target.side !== 'enemy') return
  if (!once(state, `said:in-envelope:${target.id}`)) return
  say(state, ship, 'tactical', veterans(state)
    ? pick(state, `in-envelope:${target.id}`, 'crew-envelope-v', [
      'V dosahu. Kdy chcete.',
      'Dosah. Už jsem začala počítat.',
    ])
    : pick(state, `in-envelope:${target.id}`, 'crew-envelope', [
      'Cíl v dosahu. Řešení připraveno.',
      'Vzdálenost vyhovuje. Šachty nabité.',
      'Dolet pod hranicí pohonu. Čekám na rozkaz.',
    ]))
}

/** stavové kontroly jedné lodi hráče (volá updateCrew každý tick) */
export function voiceShipStatus(state: SimState, ship: ShipState): void {
  if (ship.doctrine !== 'player' || ship.destroyed) return
  checkHull(state, ship)
  checkMissiles(state, ship)
  checkCMs(state, ship)
}
