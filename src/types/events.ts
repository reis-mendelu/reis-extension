export type FacultyKey = 'mendelu' | 'pef' | 'af' | 'ldf' | 'zf' | 'frrms';

export interface EventOrganizer {
  key: FacultyKey;
  cz: string;
  en: string;
  color: string;
}

export type EventCategory =
  | 'party'
  | 'boardgames'
  | 'trip'
  | 'quiz'
  | 'sports'
  | 'film'
  | 'karaoke'
  | 'culture'
  | 'social'
  | 'other';

export interface MendeluEvent {
  title: string;
  url: string;
  date: string;
  endDate: string | null;
  time: string | null;
  location: string | null;
  imageUrl: string | null;
  organizerKey: FacultyKey;
}

export const ORGANIZERS: Record<FacultyKey, EventOrganizer> = {
  mendelu: { key: 'mendelu', cz: 'MENDELU', en: 'MENDELU', color: '#79be15' },
  af: { key: 'af', cz: 'Agronomická fakulta', en: 'Faculty of AgriSciences', color: '#c87800' },
  ldf: {
    key: 'ldf',
    cz: 'Lesnická a dřevařská fakulta',
    en: 'Faculty of Forestry and Wood Technology',
    color: '#0a5028',
  },
  pef: {
    key: 'pef',
    cz: 'Provozně ekonomická fakulta',
    en: 'Faculty of Business and Economics',
    color: '#0046a0',
  },
  zf: { key: 'zf', cz: 'Zahradnická fakulta', en: 'Faculty of Horticulture', color: '#8c0a00' },
  frrms: {
    key: 'frrms',
    cz: 'Fakulta regionálního rozvoje a mezinárodních studií',
    en: 'Faculty of Regional Development and International Studies',
    color: '#c32897',
  },
};

export const COLOR_TO_FACULTY: Record<string, FacultyKey> = Object.fromEntries(
  Object.values(ORGANIZERS).map((o) => [o.color, o.key])
) as Record<string, FacultyKey>;

export const ALL_FACULTY_KEYS: FacultyKey[] = ['mendelu', 'pef', 'af', 'ldf', 'zf', 'frrms'];

// A student society/union that authors map events (ESN, SU PEF, AU FRRMS). The
// catalog lives in the Supabase `societies` table and reaches the app through
// the societies slice; `src/data/societies.ts` is only the first-launch seed.
// The pin ring + list dot use `color`; `glyph` is the tile fallback for a
// missing logo. `facultyKey` drives first-run auto-follow and the audience label.
export interface Society {
  id: string;
  name: string;
  /** Short label for compact UI (host line, chips): "SUPEF" vs "SU PEF". */
  shortName: string;
  color: string;
  /** Text shown on the colour tile when there is no logo, derived from shortName. */
  glyph: string;
  /** Public URL of the logo in the society-logos bucket. Absent until one is
   *  uploaded, and in the bundled seed; every call site falls back to `glyph`. */
  logo?: string;
  facultyKey: FacultyKey;
  /** New students of `facultyKey` follow this society on first run. */
  autoFollowFaculty: boolean;
  /** Who the society is for when no faculty says it (ESN: the Erasmus students). */
  audienceLabel: 'erasmus' | null;
  sortOrder: number;
  /** Hidden societies still resolve for their old events; they leave lists. */
  isActive: boolean;
  /** Instagram handle without @ — the "details" link on events that have none. */
  instagram?: string;
  /** 'partner' = a company shown only to its audience (spec 2026-10-09). Absent = society. */
  kind?: 'society' | 'partner';
  /** Partner audience: 'pef' (whole faculty) or 'pef:B-OI' (one programme). */
  audience?: string[] | null;
  /** Public URL of the partner's transparent colour mark for light mode. */
  markLight?: string;
  /** Optional dark-mode mark; the light one is used when absent. */
  markDark?: string;
}

/** A society post: an EVENT (map pins, the Akce list, Novinky) or a NOTICE
 *  (an announcement, Novinky only). `spolky_events.kind`, default 'event'. */
export type PostKind = 'event' | 'notice';

// An event placed on the campus map. Extends the bell-feed event with an
// explicit picked coordinate (null = off-campus, list-only), the authoring
// society, and an optional room code for the "fly there" affordance.
export interface MapEvent extends MendeluEvent {
  id: string;
  societyId: string;
  coord: [number, number] | null; // [lng, lat]
  roomCode: string | null;
  /** A campus event held in a whole building, with no hall named: its letter
   *  ('Q'), spolky_events.building_code. Read only on a campus event with no
   *  room (eventBuilding). Optional so hand-built fixtures need not carry it. */
  buildingCode?: string | null;
  /** 'tba' = the society has not said where yet: no pin, list-only. */
  venueKind: 'campus' | 'online' | 'offcampus' | 'tba';
  category: EventCategory;
  /** Its own Twemoji code ('26f8'), or null for its category's emoji. Optional
   *  so hand-built fixtures need not carry it. Render through eventEmojiSrc. */
  emoji?: string | null;
  /** The society's optional description (spolky_events.body), trimmed; null
   *  when there is none. Optional so hand-built fixtures need not carry it. */
  description?: string | null;
  /** Show only to students who follow this society. Noise control, not access
   *  control — see utils/eventAudience. Absent on rows written before the
   *  column existed, which are open to everyone. */
  subscribersOnly?: boolean;
  /** When the society published it (ISO). Null on fixtures and unknown rows. */
  createdAt?: string | null;
  /** A 'notice' never reaches the student map (fetchMapEvents drops it); only
   *  the society's own console list carries one. Absent = event. */
  kind?: PostKind;
  /** Other societies that posted the same event (utils/sameOccasion): the
   *  card names them beside `societyId`. Set on the student's device only. */
  coHostIds?: string[];
}

export const FACULTY_LABEL_TO_KEY: Record<string, FacultyKey> = {
  PEF: 'pef',
  AF: 'af',
  LDF: 'ldf',
  ZF: 'zf',
  FRRMS: 'frrms',
  ICV: 'mendelu',
};
