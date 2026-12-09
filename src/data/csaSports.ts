/**
 * The sports of Centrum sportovních aktivit (CSA), for the Sport card in Přidat.
 *
 * Sources, read 2026-12-09:
 * - Codes and names: IS's catalogue, Předměty dle pracovišť, faculty "Centrum
 *   sportovních aktivit" (`fakulta=43980932`, period-faculty 849 = ZS 2026/27,
 *   873 = LS 2026/27). 38 codes; YOT is winter only, CUR, PAD and POS summer only.
 * - Place and page: each sport's page on csa.mendelu.cz. IS does not know where a
 *   sport takes place, so this table is kept by hand; a sport whose page names no
 *   place sits under "other" and links its page.
 * - Rules and fees: csa.mendelu.cz 26229 (offer), 26311 (registration and zápis),
 *   26317 (fees): Bc. 3 sports free, NMgr. 2, for the whole study; each further one
 *   540 Kč a semester (12 × 45 Kč); Posilovna always 1 200 Kč, outside the free ones.
 *
 * Names stay IS's Czech ones: reIS talks to IS in Czech (design decision 15).
 * Refresh this table when CSA's offer changes (each September and February).
 */

export type CsaPlace = 'areal' | 'vodova' | 'tesla' | 'other';
/** A place CSA names for one sport under "other". */
export type CsaVenue = 'viktoria' | 'lednice';
export type CsaSemester = 'ZS' | 'LS';
export type CreditCode = 'KRED' | 'KRED2';

export interface CsaSport {
  code: string;
  name: string;
  place: CsaPlace;
  venue?: CsaVenue;
  /** The sport's page on csa.mendelu.cz: place, what to bring, description. */
  url: string;
  /** Semesters it is offered in; absent = both. */
  only?: CsaSemester;
  /** `quota` uses one of the free sports, then 540 Kč; `gym` is always 1 200 Kč. */
  fee: 'quota' | 'gym';
  /** Whether Sport – kredit can ride with it. Posilovna: no. */
  carriesCredit: boolean;
}

/** The two credit subjects, KRED first. In IS they are subjects of their own. */
export const CSA_CREDIT_CODES: readonly CreditCode[] = ['KRED', 'KRED2'];

export const SPORT_FEE_CZK = 540;
export const GYM_FEE_CZK = 1200;
/** CSA's offer page: rules and fees, and the place of a sport with no page of its own. */
export const CSA_OFFER_URL = 'https://csa.mendelu.cz/26229';
export const CSA_FEES_URL = 'https://csa.mendelu.cz/26317';

const page = (id: number) => `https://csa.mendelu.cz/${id}`;
const OFFER = 26229;

type Row = [code: string, name: string, place: CsaPlace, pageId: number, extra?: Partial<CsaSport>];

// prettier-ignore
const ROWS: Row[] = [
  ['PIL', 'Pilates', 'areal', 26289],
  ['PWY', 'Power yoga', 'areal', 26291],
  ['STRD', 'Street dance', 'areal', 26294],
  ['POS', 'Posilovna', 'areal', 28993, { only: 'LS', fee: 'gym', carriesCredit: false }],
  ['KRT', 'Kruhový trénink', 'areal', 26286],
  ['TAIC', 'Taiči', 'areal', 26295],
  ['FTB', 'Fitbox', 'areal', 26277],
  ['PLA', 'Plavání', 'tesla', 26290],
  ['KOP', 'Kondiční plavání', 'tesla', 28339],
  ['VOL1', 'Volejbal', 'vodova', 26297],
  ['FLO', 'Florbal', 'vodova', 26278],
  ['FUT', 'Futsal', 'vodova', 26280],
  ['BAS', 'Basketbal', 'vodova', 26272],
  ['BAD', 'Badminton', 'other', 26270, { venue: 'viktoria' }],
  ['SAL', 'Sportovní aktivity Lednice', 'other', 26292, { venue: 'lednice' }],
  ['BĚH', 'Běh - outdoor running', 'other', 26883],
  ['BDF', 'Bodyform', 'other', 26273],
  ['BOX', 'Box', 'other', 29263],
  ['KBX', 'Kickbox', 'other', 26973],
  ['KIBL', 'KIN-BALL', 'other', 26284],
  ['KRV', 'Krav Maga', 'other', 26972],
  ['PRT', 'Párové tance - pokročilí', 'other', 26974],
  ['PTZ', 'Párové tance - začátečníci', 'other', 26974],
  ['TRX', 'TRX', 'other', 26975],
  ['VES', 'Veslování', 'other', 30098],
  ['YOG', 'Yoga', 'other', 26884],
  ['YOT', 'Yoga training', 'other', 26884, { only: 'ZS' }],
  ['LEZ', 'Sportovní lezení', 'other', OFFER],
  ['SAC', 'Šachy', 'other', OFFER],
  ['CAP', 'Capoeira', 'other', OFFER],
  ['CUR', 'Curling', 'other', OFFER, { only: 'LS' }],
  ['PAD', 'Padel', 'other', OFFER, { only: 'LS' }],
  ['UBL', 'Univerzitní liga - Basketbal', 'other', 32678],
  ['UFL', 'Univerzitní liga - Futsal', 'other', 32678],
  ['UVL', 'Univerzitní liga - Volejbal', 'other', 32678],
  ['ZBROJ', 'Přípravný kurz pro získání zbrojního oprávnění', 'other', OFFER],
];

export const CSA_SPORTS: readonly CsaSport[] = ROWS.map(([code, name, place, id, extra]) => ({
  code,
  name,
  place,
  url: page(id),
  fee: 'quota',
  carriesCredit: true,
  ...extra,
}));

const norm = (code: string) => code.normalize('NFC').trim();
const BY_CODE = new Map(CSA_SPORTS.map((s) => [s.code, s]));

export function csaSportByCode(code: string): CsaSport | undefined {
  return BY_CODE.get(norm(code));
}

export function csaCreditCode(code: string): CreditCode | null {
  const c = norm(code);
  return (CSA_CREDIT_CODES as readonly string[]).includes(c) ? (c as CreditCode) : null;
}

/** A sport or a credit subject of CSA. */
export function isCsaCode(code: string): boolean {
  return Boolean(csaSportByCode(code) || csaCreditCode(code));
}

/** The sports IS offers in a semester, in the table's order (by place). */
export function sportsOffered(semester: CsaSemester): CsaSport[] {
  return CSA_SPORTS.filter((s) => !s.only || s.only === semester);
}
