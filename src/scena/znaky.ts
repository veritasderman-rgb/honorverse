/** Barvy a ikony kousků velitelů; sdílí je efekty v boji, znamení na lodích i štítky plánování. */
import type { Kousek } from '../jadro/typy'

export const KOUSEK_BARVA: Record<Kousek, number> = {
  prulet: 0x66c8ff, zed: 0xc8ecff, salva: 0xfff0c4, navnada: 0xff5fd2, oprava: 0x55ff9a, ruseni: 0x9f86ff, lov: 0xff7d28, slib: 0xffc94a,
}
/** cesty 24×24, jednobarevné */
export const KOUSEK_IKONA: Record<Kousek, string> = {
  prulet: 'M3 11h11V6l7 6-7 6v-5H3zM2 6h7v2H2zM2 16h7v2H2z',
  zed: 'M12 1l9.500 5.500v11L12 23l-9.500-5.500v-11z',
  salva: 'M12 1l2.600 8.400L23 12l-8.400 2.600L12 23l-2.600-8.400L1 12l8.400-2.600z',
  navnada: 'M12 9a3 3 0 100 6 3 3 0 000-6zM6 5l1.500 1.500a8 8 0 000 11L6 19A10 10 0 016 5zM18 5l-1.500 1.500a8 8 0 010 11L18 19A10 10 0 0018 5z',
  oprava: 'M9.500 2h5v7.500H22v5h-7.500V22h-5v-7.500H2v-5h7.500z',
  ruseni: 'M3 5l2-2 16 16-2 2zM12 4a8 8 0 018 8h-3a5 5 0 00-5-5zM4 12a8 8 0 008 8v-3a5 5 0 01-5-5z',
  lov: 'M11 1h2v6h-2zM11 17h2v6h-2zM1 11h6v2H1zM17 11h6v2h-6zM12 9.500a2.500 2.500 0 100 5 2.500 2.500 0 000-5z',
  slib: 'M12 2l3 6.500 7 .800-5.200 4.800 1.400 7L12 17.600 5.800 21l1.400-7L2 9.300l7-.800z',
}
