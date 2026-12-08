// Sample data for the prototype.
// Break titles, team checklists and prices come from breakpodden.com (October 2026).
// Buyer names are invented usernames: no real customer data is used.

import bundesligaImg from '../assets/box-bundesliga.webp';
import futeraImg from '../assets/box-futera.webp';

export interface Slot {
  team: string;
  price: number;
  owner: string | null;
  viaFiller?: boolean;
}

export interface Order {
  order: string;
  buyer: string;
  qty: number;
}

export interface Break {
  id: string;
  number: number;
  title: string;
  box: string;
  format: 'random' | 'pyt';
  image: string;
  boxPrice: number;
  /** Random team breaks: price of one spot. */
  slotPrice?: number;
  spots: number;
  /** Day relative to today: 0 = today, -1 = yesterday. */
  day: number;
  time: string;
  /** "Tonight 20:00" for today's breaks, "20:00" for past ones. */
  startsAt: string;
  /** Random team: paid Shopify orders, in purchase order. */
  orders?: Order[];
  /** Pick your team: [team, price, owner or null when unsold]. */
  teams?: [string, number, string | null][];
  /** Filler purchases: [username, number of filler slots bought]. */
  fillers: [string, number][];
  /** Default number of filler slots (Y) the unsold spots are split into. The host can change it. */
  fillerSlots: number;
}

/** Box checklist library: the team list that loads when a box is picked. */
export const CHECKLISTS: Record<string, string[]> = {
  '2025-26 Topps Bundesliga Gold Hobby Boks': [
    'FC Bayern München', 'Borussia Dortmund', 'Bayer 04 Leverkusen', 'RB Leipzig',
    'Eintracht Frankfurt', 'VfB Stuttgart', 'SC Freiburg', 'VfL Wolfsburg',
    'Borussia Mönchengladbach', '1. FC Union Berlin', 'SV Werder Bremen', 'TSG Hoffenheim',
    'FC Augsburg', '1. FSV Mainz 05', '1. FC Heidenheim', 'FC St. Pauli',
    '1. FC Köln', 'Hamburger SV',
  ],
};

/** Mock Shopify orders for break #394, in purchase order. Some buyers hold several spots. */
export const ORDERS_394: { order: string; buyer: string; qty: number }[] = [
  { order: '#10482', buyer: 'kortkongen', qty: 2 },
  { order: '#10485', buyer: 'nordic_pulls', qty: 1 },
  { order: '#10487', buyer: 'fjordfan88', qty: 1 },
  { order: '#10490', buyer: 'ripit_rune', qty: 3 },
  { order: '#10491', buyer: 'golden_goal_gro', qty: 1 },
  { order: '#10496', buyer: 'bergen_breaks', qty: 1 },
  { order: '#10498', buyer: 'stavanger_slabs', qty: 2 },
  { order: '#10503', buyer: 'pakkeprinsen', qty: 1 },
  { order: '#10507', buyer: 'trondheim_tops', qty: 1 },
  { order: '#10511', buyer: 'auto_anders', qty: 2 },
  { order: '#10514', buyer: 'refractor_rita', qty: 1 },
  { order: '#10519', buyer: 'kortkongen', qty: 1 },
  { order: '#10522', buyer: 'hobbyboks_henrik', qty: 1 },
];

/** Break #403, pick your team. Prices from breakpodden.com, sold status mocked to ~77%. */
const PYT_403: [string, number, string | null][] = [
  ['Argentina - Lionel Messi', 399, null],
  ['Argentina - Others', 399, null],
  ['Belgium', 149, 'fjordfan88'],
  ['Brazil - Estevao/Endrick', 99, 'pakkeprinsen'],
  ['Brazil - Ronaldinho', 129, 'golden_goal_gro'],
  ['Brazil - Kaka/R9', 149, 'kortkongen'],
  ['Brazil - Others (Pele incl.)', 399, null],
  ['Cameroon/Ghana', 129, 'bergen_breaks'],
  ['Croatia', 149, 'ripit_rune'],
  ['Czechia/Slovakia/Serbia', 69, 'nordic_pulls'],
  ['Ecuador/Colombia', 69, 'auto_anders'],
  ['Egypt', 69, 'stavanger_slabs'],
  ['England - Gerrard/Rooney', 129, 'trondheim_tops'],
  ['England - Jude/Jobe', 129, 'refractor_rita'],
  ['England - Saka/Rice', 149, 'hobbyboks_henrik'],
  ['England - Others', 349, null],
  ['France - Mbappe', 149, 'kortkongen'],
  ['France - Zidane', 129, 'ripit_rune'],
  ['France - Henry/Cantona/Pires', 199, 'tromso_trades'],
  ['France - Others', 499, null],
  ['Georgia/Uzbekistan', 49, 'nordic_pulls'],
  ['Germany', 349, null],
  ['Italy', 399, null],
  ['Ivory Coast/Nigeria', 129, 'bergen_breaks'],
  ['Japan/Australia/New Zealand', 39, 'pakkeprinsen'],
  ['Morocco/Algeria', 69, 'golden_goal_gro'],
  ['Netherlands', 199, 'auto_anders'],
  ['Norway', 399, 'kortkongen'],
  ['Poland/Ukraine', 69, 'fjordfan88'],
  ['Portugal - Cristiano', 249, null],
  ['Portugal - Others', 249, 'stavanger_slabs'],
  ['Rest of the World', 199, 'ripit_rune'],
  ['Scotland/Republic of Ireland', 49, 'trondheim_tops'],
  ['Senegal/DR Congo', 69, 'refractor_rita'],
  ['South Korea', 69, 'hobbyboks_henrik'],
  ['Spain - Lamine Yamal', 399, null],
  ['Spain - Others', 499, null],
  ['Sweden/Denmark', 149, 'tromso_trades'],
  ['Switzerland/Slovenia', 69, 'auto_anders'],
  ['Türkiye/Greece', 99, 'nordic_pulls'],
  ['United States/Mexico/Canada', 149, 'bodo_binders'],
  ['Uruguay/Paraguay/Chile', 69, 'bodo_binders'],
  ['Wales/Northern Ireland', 49, 'pakkeprinsen'],
];

CHECKLISTS['Futera World Unique 2025/26 Display Boks'] = PYT_403.map(([team]) => team);

export const initialPytSlots = (b?: Break): Slot[] =>
  (b?.teams ?? PYT_403).map(([team, price, owner]) => ({ team, price, owner }));

/** Random team break: one row per spot bought, in purchase order. */
export const spotRows = (b: Break) =>
  (b.orders ?? []).flatMap((o) => Array.from({ length: o.qty }, () => ({ buyer: o.buyer, order: o.order })));

/** Mock filler purchases for break #403: [username, number of entries]. */
const FILLER_BUYERS: [string, number][] = [
  ['kortkongen', 6], ['nordic_pulls', 3], ['fjordfan88', 4], ['ripit_rune', 8],
  ['golden_goal_gro', 2], ['bergen_breaks', 5], ['stavanger_slabs', 3], ['pakkeprinsen', 4],
  ['trondheim_tops', 2], ['auto_anders', 6], ['refractor_rita', 3], ['hobbyboks_henrik', 2],
  ['tromso_trades', 5], ['bodo_binders', 3], ['oslo_owls', 4], ['drammen_drops', 2],
  ['lofoten_lots', 3], ['kristiansand_kid', 2], ['molde_mint', 4], ['tonsberg_tins', 3],
  ['haugesund_hits', 2], ['alesund_autos', 3],
];

/** One line per filler slot, made unique with a running entry number so each can be tracked. */
export const entriesFrom = (fillers: [string, number][]): string[] => {
  const out: string[] = [];
  let n = 1;
  for (const [buyer, qty] of fillers) {
    for (let i = 0; i < qty; i++) out.push(`${buyer} · F${String(n++).padStart(2, '0')}`);
  }
  return out;
};

export const fillerEntries = (): string[] => entriesFrom(FILLER_BUYERS);

// ---- More sample breaks: tonight's later boxes and the last two days ----------

const order = (n: number, buyer: string, qty: number): Order => ({ order: `#${n}`, buyer, qty });

const ORDERS_405: Order[] = [
  order(10531, 'bergen_breaks', 2), order(10533, 'oslo_owls', 1), order(10536, 'ripit_rune', 2),
  order(10540, 'molde_mint', 1), order(10544, 'fjordfan88', 1), order(10547, 'tromso_trades', 3),
  order(10551, 'lofoten_lots', 1), order(10552, 'kortkongen', 2),
];
const FILLERS_405: [string, number][] = [
  ['nordic_pulls', 3], ['pakkeprinsen', 2], ['drammen_drops', 4], ['golden_goal_gro', 2],
  ['alesund_autos', 3], ['refractor_rita', 2], ['bodo_binders', 2], ['haugesund_hits', 2],
];

// Break #408: a second Futera box, six teams unsold, fillers still selling.
const OPEN_408 = new Set(['Argentina - Lionel Messi', 'Brazil - Others (Pele incl.)', 'France - Others', 'Germany', 'Spain - Lamine Yamal', 'Spain - Others']);
const OWNERS_408 = ['oslo_owls', 'ripit_rune', 'molde_mint', 'kortkongen', 'bergen_breaks', 'tonsberg_tins', 'fjordfan88', 'auto_anders', 'lofoten_lots', 'trondheim_tops', 'kristiansand_kid'];
const PYT_408: [string, number, string | null][] = PYT_403.map(([team, price], i) => [team, price, OPEN_408.has(team) ? null : OWNERS_408[i % OWNERS_408.length]]);
const FILLERS_408: [string, number][] = [
  ['kortkongen', 4], ['drammen_drops', 3], ['stavanger_slabs', 2], ['nordic_pulls', 3], ['alesund_autos', 2], ['refractor_rita', 3],
];

const ORDERS_388: Order[] = [
  order(10301, 'ripit_rune', 3), order(10304, 'kortkongen', 2), order(10306, 'bodo_binders', 1),
  order(10309, 'fjordfan88', 2), order(10312, 'oslo_owls', 1), order(10315, 'stavanger_slabs', 2),
  order(10317, 'tromso_trades', 1), order(10320, 'pakkeprinsen', 2), order(10322, 'auto_anders', 2),
  order(10325, 'molde_mint', 1), order(10327, 'bergen_breaks', 1),
];
const ORDERS_390: Order[] = [
  order(10341, 'nordic_pulls', 2), order(10344, 'golden_goal_gro', 1), order(10346, 'kortkongen', 3),
  order(10349, 'lofoten_lots', 2), order(10351, 'refractor_rita', 1), order(10353, 'drammen_drops', 2),
  order(10356, 'hobbyboks_henrik', 1), order(10358, 'ripit_rune', 2), order(10360, 'oslo_owls', 1),
];
const FILLERS_390: [string, number][] = [
  ['tromso_trades', 3], ['fjordfan88', 2], ['alesund_autos', 2], ['bergen_breaks', 3], ['haugesund_hits', 2],
];

const BUNDESLIGA = { title: '2025-26 Topps Bundesliga Gold', box: '2025-26 Topps Bundesliga Gold Hobby Boks', image: bundesligaImg, boxPrice: 3299, slotPrice: 199, spots: 18, format: 'random' as const };
const FUTERA = { title: 'Futera World Unique 2025/26', box: 'Futera World Unique 2025/26 Display Boks', image: futeraImg, boxPrice: 6999, spots: 43, format: 'pyt' as const };
const when = (day: number, time: string) => ({ day, time, startsAt: day === 0 ? `Tonight ${time}` : time });

/** Every break: today's (day 0) and past ones (history). */
export const ALL_BREAKS: Break[] = [
  { id: '394', number: 394, ...BUNDESLIGA, ...when(0, '20:00'), orders: ORDERS_394, fillers: [], fillerSlots: 0 },
  { id: '403', number: 403, ...FUTERA, ...when(0, '21:00'), teams: PYT_403, fillers: FILLER_BUYERS, fillerSlots: FILLER_BUYERS.reduce((a, [, q]) => a + q, 0) },
  { id: '405', number: 405, ...BUNDESLIGA, ...when(0, '21:45'), orders: ORDERS_405, fillers: FILLERS_405, fillerSlots: 20 },
  { id: '408', number: 408, ...FUTERA, ...when(0, '22:30'), teams: PYT_408, fillers: FILLERS_408, fillerSlots: 24 },
  { id: '388', number: 388, ...BUNDESLIGA, ...when(-1, '20:00'), orders: ORDERS_388, fillers: [], fillerSlots: 0 },
  { id: '390', number: 390, ...BUNDESLIGA, ...when(-1, '21:30'), orders: ORDERS_390, fillers: FILLERS_390, fillerSlots: 12 },
];
export const TODAY = ALL_BREAKS.filter((b) => b.day === 0);
/** Tonight's breaks (kept for the dashboard). */
export const BREAKS = TODAY;
export const findBreak = (id?: string) => ALL_BREAKS.find((b) => b.id === id);

/** Calendar date of a break (local time). */
export function breakDate(b: Break) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + b.day);
  return d;
}

export const entryBuyer = (entry: string) => entry.split(' · ')[0];

/** Buyers of one break, one entry per spot or team bought. */
export const breakBuyers = (b: Break): string[] =>
  b.format === 'random' ? spotRows(b).map((r) => r.buyer) : (b.teams ?? []).flatMap(([, , o]) => (o ? [o] : []));

/** Giveaway entries: one per purchase across tonight's breaks that are sold out. */
export const giveawayEntries = (): string[] => [...breakBuyers(ALL_BREAKS[0]), ...breakBuyers(ALL_BREAKS[1])];

export const uniqueEntrants = () => [...new Set(giveawayEntries())];

export const kr = (n: number) => `${n.toLocaleString('nb-NO')} kr`;
