/**
 * Co si posádka pamatuje z rozhodnutí uvnitř misí 12–30 (obrazovka Posádka).
 * Podmínky a důvěra zůstávají v misích; tady je jen text pro hráče.
 */
import type { MissionOutcomeChoice, Text } from './typy'

/** idVolby → idMožnosti → text */
export const ROZHODNUTI_OBLOUKU: Record<string, Record<string, Text>> = {
  m14: {
    zastaven: { cs: 'Kolchidu jsi zastavil a její posádka přežila.', en: 'You stopped Kolchida and her crew lived.' },
    znicen: { cs: 'Kolchidu jsi zničil i s třiapadesáti lidmi.', en: 'You destroyed Kolchida with fifty-three people aboard.' },
  },
  m18: {
    udrzen: { cs: 'Konvoj se udržel: přišel nejvýš o dvě lodě.', en: 'The convoy held together: it lost no more than two ships.' },
    rozbit: { cs: 'Konvoj se rozpadl: přišel o tři lodě.', en: 'The convoy broke apart: it lost three ships.' },
  },
  m26: {
    veril: { cs: 'Přeběhlíkovi jsi uvěřil a prošel dírou v minovém poli.', en: 'You trusted the defector and went through the gap in the minefield.' },
    neveril: { cs: 'Přeběhlíkovi jsi nevěřil a vzal to obchvatem.', en: 'You did not trust the defector and took the long way round.' },
  },
  m28: {
    vsichni: { cs: 'Zachránil jsi všechny tři kolonie i Esperanzu.', en: 'You saved all three colonies and the Esperanza.' },
    castecne: { cs: 'Všechny se zachránit nepodařilo.', en: 'Not everyone could be saved.' },
  },
  m29: {
    kapitulace: { cs: 'Queipovi jsi zaručil beztrestnost a válka skončila kapitulací.', en: 'You guaranteed Queipo immunity and the war ended in surrender.' },
    znicen: { cs: 'Invicto jsi zničil i s lidmi, kteří se chtěli vzdát.', en: 'You destroyed Invicto along with the people who wanted to surrender.' },
  },
}

export const sTextem = (volby: MissionOutcomeChoice[]): MissionOutcomeChoice[] => volby.map(ch => ({
  ...ch,
  options: ch.options.map(o => ({ ...o, text: ROZHODNUTI_OBLOUKU[ch.id]?.[o.id] })),
}))
