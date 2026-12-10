import type { StudyOption } from '../utils/userParams/studyOptions';
import type { SimilarSuggestion } from '../types/schemas/similarSubjects.schema';
import type { StateCreator } from 'zustand';
import type { BlockLesson, HiddenItems, CalendarCustomEvent } from '../types/calendarTypes';
import type { ExamSubject } from '../types/exams';
import type { IsPageId, SyncDomain } from '../types/messages/base';
import type {
  SyllabusRequirements,
  ParsedFile,
  SubjectsData,
  SubjectSuccessRate,
  SubjectAttendance,
} from '../types/documents';
import type { ClassmatesData, Classmate } from '../types/classmates';
import type { DualLanguageStudyPlan, StudyStats, StudyComparison } from '../types/studyPlan';
import type { GradeHistory } from '../types/documents';
import type { CvicnyTest } from '../api/cvicneTests';
import type { Odevzdavarna } from '../api/odevzdavarny';
import type { SyncStatus } from '../services/sync';
import type { ErasmusCountryData, ErasmusConfig, University } from '../types/erasmus';
import type { BulletinPost } from '../types/bulletin';
import type { OutletMenu, PizzeriaMenu } from '../types/menuTypes';
import type { PageCategory } from '../data/pages/types';
import type { SpolekNotification } from '../services/spolky/types';
import type { SubjectZaznamnik } from '../types/zaznamnik';
import type { NewPoint } from '../utils/zaznamnik/newPoints';
import type {
  RoomsCollection,
  MapSelection,
  PoiProperties,
  RoomProperties,
} from '../types/campusMap';
import type { MapEvent } from '../types/events';

export type Status = 'idle' | 'loading' | 'success' | 'error';
export type Theme = 'mendelu' | 'mendelu-dark';
export type Language = 'cz' | 'en';

export interface CourseDeadline {
  week: number;
  label: string;
}

export interface ScheduleSlice {
  schedule: {
    data: BlockLesson[];
    status: Status;
  };
  fetchSchedule: () => Promise<void>;
  setSchedule: (data: BlockLesson[]) => void;
  /** A student-asked timetable refresh is in flight (the calendar's pull). */
  scheduleRefreshing: boolean;
  triggerScheduleRefresh: () => void;
}

export interface ExamSlice {
  exams: {
    data: ExamSubject[];
    status: Status;
    error: string | null;
  };
  lastExamsFetchedAt: number | null;
  examsRefreshing: boolean;
  fetchExams: () => Promise<void>;
  setExams: (data: ExamSubject[]) => void;
  triggerExamsRefresh: () => void;
  /** terminId → flat classmate list */
  examClassmates: Record<string, Classmate[]>;
  examClassmatesLoading: Record<string, boolean>;
  lastExamClassmatesFetchedAt: Record<string, number>;
  examClassmatesError: Record<string, string>;
  fetchExamClassmatesPriority: (terminId: string) => Promise<void>;
  refreshExamClassmatesForTermin: (terminId: string) => Promise<void>;
  fetchAllExamClassmates: () => Promise<void>;
  hydrateLastExamClassmatesFetchedAt: () => Promise<void>;
  /** terminId → teacher's Poznámka (always fetched in CZ; teacher-authored text is shown as-is to all UI languages). null = fetched-no-note. undefined = not fetched. In-memory only (session-bound TTL). */
  examNotes: Record<string, import('../api/terminyInfo').TermNote | null>;
  examNotesLoading: Record<string, boolean>;
  examNotesError: Record<string, string>;
  lastExamNotesFetchedAt: Record<string, number>;
  /** terminId → "Délka trvání akce" in minutes, read by the same request as the note. null = page had none. */
  examTermDurations: Record<string, number | null>;
  fetchExamNotePriority: (terminId: string) => Promise<void>;
}

export interface ZaznamnikSlice {
  zaznamnik: Record<string, SubjectZaznamnik | null>;
  zaznamnikHydrated: boolean;
  /** A drawer retry is in flight for this subject. */
  zaznamnikLoading: Record<string, boolean>;
  setZaznamnikBatch: (data: Record<string, SubjectZaznamnik | null>) => void;
  fetchZaznamnik: () => Promise<void>;
  /** Refetch one subject on demand — the failed state's retry. */
  refetchZaznamnik: (courseCode: string) => Promise<void>;
  /** Subjects whose drawer opened before the store could say whether to fetch their past-semester points. */
  pendingPastZaznamnik: Record<string, true>;
  /** Opening a past-semester subject's Záznamník: fetch its points for its own period, once. */
  loadPastZaznamnik: (courseCode: string) => Promise<void>;
  /** Points the teacher added since the last sync, per subject, until its záznamník is opened. */
  zaznamnikNewPoints: Record<string, NewPoint[]>;
  setZaznamnikNewPoints: (unseen: Record<string, NewPoint[]>) => void;
  /** The student opened this subject's záznamník: its highlight goes. */
  markZaznamnikSeen: (courseCode: string) => Promise<void>;
}

export interface SyllabusSlice {
  syllabuses: {
    cache: Record<string, SyllabusRequirements>;
    loading: Record<string, boolean>;
  };
  fetchSyllabus: (courseCode: string, courseId?: string, subjectName?: string) => Promise<void>;
}

export interface FilesSlice {
  files: Record<string, ParsedFile[]>;
  filesLoading: Record<string, boolean>;
  /** The last fetch for this subject failed. Distinct from `files[code]` being
   *  `[]`, which is an answer: the folder is empty. */
  filesError: Record<string, boolean>;
  lastFilesFetchedAt: Record<string, number>;
  fetchFiles: (courseCode: string) => Promise<void>;
  fetchFilesPriority: (courseCode: string) => Promise<void>;
  fetchAllFiles: () => Promise<void>;
  refreshFiles: (courseCode: string) => Promise<void>;
  refreshFilesForSubject: (courseCode: string) => Promise<void>;
  hydrateLastFilesFetchedAt: () => Promise<void>;
  prefetchTodaySubjects: () => void;
  speculativeRefreshFiles: (courseCode: string) => void;
}

export interface NotesSlice {
  documentNotes: Record<string, string>;
  documentNotesLoading: Record<string, boolean>;
  documentNotesSaving: Record<string, boolean>;
  documentNotesError: Record<string, boolean>;
  fetchDocumentNote: (courseCode: string, fileLink: string) => Promise<void>;
  setDocumentNote: (courseCode: string, fileLink: string, value: string, fileName: string) => void;
  flushDocumentNotes: () => void;
  /** Push a snapshot of all notes to the content script for Drive backup. */
}

export interface ClassmatesSlice {
  /** courseCode → flat list of seminar classmates */
  classmates: Record<string, ClassmatesData>;
  classmatesLoading: Record<string, boolean>;
  lastClassmatesFetchedAt: Record<string, number>;
  classmatesError: Record<string, string>;
  /** courseCode → true when the subject has no seminar group (lecture-only). */
  classmatesNoSeminar: Record<string, boolean>;
  fetchClassmatesPriority: (courseCode: string) => Promise<void>;
  fetchAllClassmates: () => Promise<void>;
  refreshClassmatesForSubject: (courseCode: string) => Promise<void>;
  hydrateLastClassmatesFetchedAt: () => Promise<void>;
}

export interface SubjectsSlice {
  subjects: SubjectsData | null;
  subjectsLoading: boolean;
  courseNicknames: Record<string, string>;
  courseDeadlines: Record<string, CourseDeadline[]>;
  attendance: Record<string, SubjectAttendance[]>;
  fetchSubjects: () => Promise<void>;
  setAttendance: (data: Record<string, SubjectAttendance[]>) => void;
  setCourseNickname: (courseCode: string, nickname: string | null) => void;
  setCourseDeadlines: (courseCode: string, deadlines: CourseDeadline[] | null) => void;
}

export interface SyncSlice {
  syncStatus: SyncStatus;
  isSyncing: boolean;
  /**
   * Whether a sync has run to completion since the app started.
   *
   * `handshakeDone` cannot answer that question: it flips on the FIRST status
   * message, and a sync posts one as it starts. Screens that show "you have
   * nothing" need to know the difference between nothing and not-yet.
   */
  firstSyncSettled: boolean;
  /**
   * Per-domain arrival, so one screen need not wait for the whole crawl.
   *
   * `firstSyncSettled` alone is too coarse: a student with no lessons and no
   * exams — every summer — would sit on two loading screens for the twenty
   * seconds the full crawl takes, to be told nothing twice.
   */
  syncLoaded: Partial<Record<SyncDomain, boolean>>;
  markSyncLoaded: (domains: SyncDomain[]) => void;
  /**
   * Per core page, what the last sync that fetched it learned: true when IS
   * answered with a page reIS could not read (UIS spec §4), false when it was
   * read. A screen with no data shows "U vaší školy to zatím neumíme" only on
   * true; with cached data it keeps showing the data.
   */
  unreadablePages: Partial<Record<IsPageId, boolean>>;
  applyUnreadable: (update: Partial<Record<IsPageId, boolean>>) => void;
  /** Boot: the stored map, for pages no sync this session has reported on yet. */
  seedUnreadable: (stored: Partial<Record<IsPageId, boolean>>) => void;
  seedLastSync: (lastSync: number) => void;
  setSyncStatus: (status: Partial<SyncStatus>) => void;
}

export interface ThemeSlice {
  theme: Theme;
  isThemeLoading: boolean;
  setTheme: (theme: Theme) => Promise<void>;
  loadTheme: () => Promise<void>;
}

export interface I18nSlice {
  language: Language;
  isLanguageLoading: boolean;
  /**
   * The active persona's language (the Erasmus persona's English), held in
   * memory only and never saved. Null = the student's own saved language.
   */
  personaLanguage: Language | null;
  /**
   * The "view as" request token current when the student last picked a
   * language: a persona request that began at or before it does not set its
   * own language when it lands (that pick is newer).
   */
  languagePickedAt: number;
  setLanguage: (lang: Language) => Promise<void>;
  loadLanguage: () => Promise<void>;
  /** Set or clear the persona's language; the impersonation apply and exit call it. */
  setPersonaLanguage: (lang: Language | null) => Promise<void>;
}

export interface SuccessRateSlice {
  successRates: Record<string, SubjectSuccessRate>;
  successRatesLoading: Record<string, boolean>;
  successRatesGlobalLoaded: boolean;
  fetchSuccessRate: (courseCode: string) => Promise<void>;
  fetchSuccessRateBatch: (courseCodes: string[]) => Promise<void>;
}

export interface SimilarSubjectsSlice {
  /** Old subjects offered to preview for a course code with no stats of its
   * own. Absent = not asked yet; [] = nothing to suggest. */
  similarSubjects: Record<string, SimilarSuggestion[]>;
  fetchSimilarSubjects: (courseCode: string) => Promise<void>;
}

export interface EduroamSlice {
  isEduroamOpen: boolean;
  /** Device the drawer opens on, skipping its picker. Null = let them pick. */
  eduroamInitialTarget: 'mac' | 'windows' | null;
  setIsEduroamOpen: (open: boolean) => void;
  /** Opens the drawer straight on one device — the welcome modal's hand-off. */
  openEduroamFor: (target: 'mac' | 'windows') => void;
}

export interface DocumentsSlice {
  isDocumentsOpen: boolean;
  setIsDocumentsOpen: (open: boolean) => void;
}

export interface StudyPlanSlice {
  studyPlanDual: DualLanguageStudyPlan | null;
  /** true once the first fetchStudyPlan() call has fully resolved */
  studyPlanLoaded: boolean;
  studyStats: StudyStats | null;
  studyComparison: StudyComparison | null;
  gradeHistory: GradeHistory | null;
  fetchStudyPlan: () => Promise<void>;
  fetchStudyStats: () => Promise<void>;
  setStudyStats: (stats: StudyStats) => void;
  fetchStudyComparison: () => Promise<void>;
  setStudyComparison: (c: StudyComparison) => void;
  loadGradeHistory: () => Promise<void>;
  setGradeHistory: (g: GradeHistory) => void;
  /**
   * The zaměření the student picked (normalised names), shared by Studijní plán
   * and Registrace so a pick in one shows in the other at once. Null until read
   * from IndexedDB (`subjects_zamerani_picks`; IS does not record it).
   */
  zameraniPicks: string[] | null;
  loadZameraniPicks: () => Promise<void>;
  toggleZameraniPick: (normalizedName: string) => void;
}

export interface ErasmusStudentInfo {
  firstName: string;
  lastName: string;
  dob: string;
  studyCode: string;
  semester: 'WS' | 'SS' | '';
  studentId: string;
}

export interface ErasmusUniversityOption {
  id: string;
  institutionName: string;
  erasmusCode: string;
  country: string;
  link: string;
  courses: { code: string; name: string; credits: number }[];
}

export interface ErasmusSlice {
  erasmusData: ErasmusCountryData | null;
  erasmusLoading: boolean;
  erasmusCountryFile: string;
  erasmusConfig: ErasmusConfig | null;
  erasmusTableBCourses: Record<string, string[]>;
  erasmusTableBManualCourses: Record<string, { code: string; name: string; credits: number }[]>;
  erasmusStudentInfo: ErasmusStudentInfo;
  erasmusTableAOptions: ErasmusUniversityOption[];
  erasmusPdfAssignments: Record<string, string>; // courseCode → filename
  erasmusPinnedUniversities: string[];
  erasmusUploadedPdfs: Record<string, { text: string; base64: string }>; // filename → extracted text + raw base64
  erasmusActiveTab: 'plan' | 'explore';
  erasmusPlanPhase: 'select' | 'review';
  universities: Record<string, University[]>;
  universitiesLoading: Record<string, boolean>;
  fetchUniversities: (alpha2: string) => Promise<void>;
  addErasmusUploadedPdf: (filename: string, text: string, base64: string) => void;
  removeErasmusUploadedPdf: (filename: string) => void;
  clearErasmusUploadedPdfs: () => void;
  setErasmusPdfAssignment: (courseCode: string, filename: string | null) => void;
  setErasmusCountry: (file: string) => Promise<void>;
  setErasmusActiveTab: (tab: 'plan' | 'explore') => void;
  setErasmusPlanPhase: (phase: 'select' | 'review') => void;
  fetchErasmusReports: () => Promise<void>;
  fetchErasmusConfig: () => Promise<void>;
  toggleErasmusTableBCourse: (optionId: string, code: string) => void;
  reorderErasmusTableBCourse: (optionId: string, fromIndex: number, toIndex: number) => void;
  setErasmusStudentInfo: (data: Partial<ErasmusStudentInfo>) => void;
  initErasmusStudentInfo: (params: {
    fullName?: string;
    studyProgram?: string;
    studentId?: string;
  }) => void;
  pinErasmusUniversity: (name: string) => void;
  unpinErasmusUniversity: (name: string) => void;
  addErasmusTableAOption: () => void;
  removeErasmusTableAOption: (id: string) => void;
  updateErasmusTableAOptionHeader: (
    id: string,
    data: Partial<Omit<ErasmusUniversityOption, 'id' | 'courses'>>
  ) => void;
  addErasmusTableACourse: (
    optionId: string,
    course: { code: string; name: string; credits: number }
  ) => void;
  removeErasmusTableACourse: (optionId: string, index: number) => void;
  reorderErasmusTableACourse: (optionId: string, fromIndex: number, toIndex: number) => void;
  addErasmusTableBManualCourse: (
    optionId: string,
    course: { code: string; name: string; credits: number }
  ) => void;
  removeErasmusTableBManualCourse: (optionId: string, index: number) => void;
  reorderErasmusTableBManualCourse: (optionId: string, fromIndex: number, toIndex: number) => void;
  loadErasmusState: () => Promise<void>;
}

export interface CvicneTestsSlice {
  cvicneTests: CvicnyTest[];
  cvicneTestsStatus: Status;
  fetchCvicneTests: () => Promise<void>;
  setCvicneTests: (tests: CvicnyTest[]) => void;
  odevzdavarny: Odevzdavarna[];
  odevzdavarnyStatus: Status;
  fetchOdevzdavarny: () => Promise<void>;
  setOdevzdavarny: (assignments: Odevzdavarna[]) => void;
  /** Keys (boxKey) of boxes new since an earlier sync whose subject is not opened yet. */
  odevzdavarnyNew: string[];
  setOdevzdavarnyNew: (keys: string[]) => void;
  /**
   * New boxes seen since the app started. In memory only: they keep their
   * "Nová" mark and lead the list for the rest of the run, so a tab that
   * remounts (loading, failed, retried) still opens on the box.
   */
  odevzdavarnySeenNew: string[];
  /** The subject's Záznamník is on screen: its new boxes are seen. */
  markBoxesSeen: (courseCode: string) => Promise<void>;
}

export interface UseThemeResult {
  theme: Theme;
  isDark: boolean;
  isLoading: boolean;
  toggle: () => void;
  setTheme: (theme: Theme) => void;
}

export interface MenuSlice {
  menu: OutletMenu[] | null;
  /** SKM's pizzeria, from the same page as `menu` and replaced with it. */
  pizzeria: PizzeriaMenu | null;
  menuLoading: boolean;
  menuError: boolean;
  /** The language `menu` (or the request in flight) was fetched for. */
  menuLanguage: Language | null;
  /** When `menu` last arrived (ms epoch); null before the first success. */
  menuFetchedAt: number | null;
  fetchMenu: () => Promise<void>;
  /** Capacitor resume: retry a failed or missing menu, refresh one older than `minGapMs`. */
  refreshMenuIfStale: (minGapMs: number) => Promise<void>;
}

export interface HiddenItemsSlice {
  hiddenItems: HiddenItems;
  loadHiddenItems: () => Promise<void>;
  hideCourse: (
    courseCode: string,
    courseName: string,
    type?: 'lecture' | 'seminar' | 'all'
  ) => Promise<void>;
  unhideCourse: (courseCode: string, type?: 'lecture' | 'seminar' | 'all') => Promise<void>;
  hideEvent: (id: string, courseCode: string, courseName: string, date: string) => Promise<void>;
  unhideEvent: (id: string, date?: string) => Promise<void>;
}

export interface TeachingWeekSlice {
  teachingWeekData: { weeks: { week: number; from: string; to: string }[]; total: number } | null;
  fetchTeachingWeek: () => Promise<void>;
}

export interface NavPagesSlice {
  navPages: PageCategory[] | null;
  setNavPages: (pages: PageCategory[]) => void;
}

export interface ContextSlice {
  studiumId: string | null;
  studentId: string | null;
  obdobiId: string | null;
  facultyId: string | null;
  userFaculty: string | null;
  /** Base study-programme code from IS ('B-OI'): partner targeting on the device. */
  userProgramme: string | null;
  userSemester: string | null;
  isErasmus: boolean;
  fullName: string | null;
  userEmail: string | null;
  /** IS has named the faculty this session; until then loadContext is worth re-asking. */
  contextResolved: boolean;
  /** IS's study switcher, for a student with more than one study; else empty. */
  studies: StudyOption[];
  /** A switch to another study is under way, or the last one failed. */
  studySwitch: 'idle' | 'switching' | 'failed';
  /** Run the app on the student's other study. Restarts the app on success. */
  switchStudy: (studium: string) => Promise<void>;
  loadContext: () => Promise<void>;
}

export interface CalendarCustomEventsSlice {
  customEvents: CalendarCustomEvent[];
  loadCalendarCustomEvents: () => Promise<void>;
  addCalendarCustomEvent: (event: CalendarCustomEvent) => Promise<void>;
  updateCalendarCustomEvent: (id: string, patch: Partial<CalendarCustomEvent>) => Promise<void>;
  removeCalendarCustomEvent: (id: string) => Promise<void>;
  /** Puts these blocks and removes those ids, stored in one transaction: all or nothing. */
  replaceCalendarCustomEvents: (put: CalendarCustomEvent[], drop: string[]) => Promise<void>;
}

export interface PulseSlice {
  now: Date;
  updatePulse: () => void;
}

export interface NotificationSlice {
  notifications: {
    data: SpolekNotification[];
    readIds: Set<string>;
    viewedIds: Set<string>;
    seenDeadlineAlertIds: Set<string>;
    status: Status;
  };
  fetchNotifications: () => Promise<void>;
  markNotificationsRead: (ids: string[]) => Promise<void>;
  markNotificationViewed: (id: string) => Promise<void>;
  markDeadlineAlertsSeen: (ids: string[]) => Promise<void>;
  loadNotificationState: () => Promise<void>;
}

export interface BulletinSlice {
  bulletinPosts: BulletinPost[];
  bulletinFetchedAt: number | null;
  bulletinExpanded: boolean;
  bulletinLoading: boolean;
  bulletinError: boolean;
  bulletinHydrated: boolean;
  hydrateBulletin: () => Promise<void>;
  setBulletinExpanded: (expanded: boolean) => Promise<void>;
  loadBulletinIfStale: () => Promise<void>;
}

export interface ViewportSlice {
  isTouch: boolean;
  isNarrow: boolean;
  isPortrait: boolean;
  keyboardOpen: boolean;
  viewportHeight: number;
  setViewport: (
    patch: Partial<
      Pick<ViewportSlice, 'isTouch' | 'isNarrow' | 'isPortrait' | 'keyboardOpen' | 'viewportHeight'>
    >
  ) => void;
}

// No 'student': that tab was a fifth of the primary navigation spent on a
// search field, and search is a header action on every tab now — see the
// `search` sheet below. The slot it freed went to `profile`, which was a sheet
// behind the header avatar and carries far too much a student goes looking for
// (eduroam, documents, societies, hidden items, sign-out) to be one tap deep on
// one screen.
/**
 * Every tab the phone shell can be on, in nav order. The single source of
 * truth: `MobileTab` is derived from it, so a tab cannot be added to one and
 * forgotten in the other — the same reason `APP_VIEWS` exists for the desktop
 * views. `scripts/check-app.ts` sweeps this list, so a new tab is measured at
 * every width and in both themes without anyone remembering to add it.
 */
export const MOBILE_TABS = ['calendar', 'exams', 'subjects', 'map', 'profile'] as const;

export type MobileTab = (typeof MOBILE_TABS)[number];
// Three stops: `half` shows the campus events while the map is still in view,
// and is where the sheet opens. See primitives/sheetDrag.ts.
export type MapSheetState = 'peek' | 'half' | 'expanded';

/** Discriminated union of every sheet the phone UI can open. */
export type MobileSheet =
  // `dayIso` disambiguates the occurrence: the store holds the whole semester
  // and IS reuses a lesson id across the weeks it repeats, so the id alone does
  // not identify which one was tapped.
  | {
      kind: 'subjectDrawer';
      courseCode: string;
      courseName?: string;
      courseId?: string;
      /** Tab to open on — the odevzdávárny card opens a box's subject on Záznamník. */
      initialTab?: 'files' | 'stats' | 'syllabus' | 'classmates' | 'zaznamnik';
      /**
       * The lesson a Týden block was, set ONLY by the week grid: the sheet then
       * says where and when that lesson is, with Trasa. From Den the row just
       * tapped already said it, and from Předměty there is no lesson.
       */
      weekLesson?: BlockLesson;
    }
  | { kind: 'studyPlan' }
  /** Registrace předmětů and its Přidat screen (phone and iPad, v1). */
  | { kind: 'registration' }
  /** A requirement group's screen (`group`: its index in IS's plan), or Navíc's search. */
  | { kind: 'registrationAdd'; group?: number }
  /** Přidat's Sport card and one sport's detail (decisions 21–23). */
  | { kind: 'registrationSport' }
  | { kind: 'registrationSportDetail'; code: string }
  | { kind: 'person'; personId: string; personName?: string }
  // Pushed ON TOP of a person sheet, so back closes the photo and leaves the
  // person open. `name` rides along for the alt text — the photo sheet has no
  // reason to fetch a profile just to label an image.
  | { kind: 'personPhoto'; personId: string; name: string }
  | { kind: 'eduroam' }
  | { kind: 'docs' }
  // Calendar view, language, dark mode — behind one Profile row (spec 2026-10-09).
  | { kind: 'settings' }
  /** Podpořit reIS: the amounts and the store purchase. Phone and iPad only. */
  | { kind: 'support' }
  // reIS admins only: "view as a student" of another programme.
  | { kind: 'impersonation' }
  /** A reIS admin's "Zobrazit jako", opened from their own avatar (decision #16). */
  | { kind: 'personas' }
  | { kind: 'menu'; dayIso: string; week?: string[] }
  // The ISIC balance and Dobít, from the profile (phone only — the same row
  // the menu sheet shows; src/test/guards/desktopHasNoIskam.test.ts).
  | { kind: 'isic' }
  | {
      kind: 'venue';
      coord: [number, number];
      label: string;
      platform: 'ios' | 'android' | 'web';
    }
  // People and the subject catalogue, opened from the header's search icon.
  // Was the 'student' TAB; it is a sheet so it opens over whichever tab the
  // student is on and returns them there. `query` prefills it and starts in
  // subject mode — that is how "look this subject up" from inside the study
  // plan reaches a search box, now that the plan has none of its own.
  | { kind: 'search'; query?: string }
  // No 'erasmus': the panel is desktop-only. It hosted the Learning Agreement
  // tables and the Europe map, which do not survive a phone, and it offered a
  // shortcut to every student for something only exchange students use.
  | { kind: 'notifications' }
  // The noticeboard. A sheet rather than the portal it used to be, mounted
  // inside CalendarScreen while its button shipped on every screen's header —
  // so it opened from one tab out of five.
  | { kind: 'bulletin' }
  // Stáže: the programmes of the student's partners. Its button sits beside the
  // vývěska's and only exists when there is a programme to show.
  | { kind: 'internships' }
  // A held lesson in Týden or Den: hide it, or all of its kind (#43).
  | { kind: 'hideLesson'; lesson: BlockLesson }
  | { kind: 'confirm'; confirmId: string }
  // Library study rooms (phone): confirm a stretch of hours (`to` exclusive), or
  // cancel a booking from its calendar block. The iPad confirms in its side panel.
  | { kind: 'libraryBook'; featureId: number; day: string; from: number; to: number }
  | { kind: 'libraryCancel'; eventId: string }
  // A library booking's own drawer (from its calendar block or "Máš rezervováno").
  | { kind: 'libraryBooking'; eventId: string }
  // The society events on one day of the calendar (RE-006), over Den or Týden:
  // the list, or one event's card when `eventId` names it. Never the map: the
  // week the student was reading stays where it was.
  | { kind: 'dayEvents'; dayIso: string; eventId?: string };

export type MobileCalendarView = 'day' | 'week';

export interface MobileUiSlice {
  mobileTab: MobileTab;
  /** The last tab that was not Profil. A report is written from Profil (the one
   *  general entry point on the phone), so this is where the student was. */
  lastNonProfileTab: MobileTab;
  mobileSelectedDayIso: string | null;
  mobileSheets: MobileSheet[];
  mapSheetState: MapSheetState;
  /** Where the phone sheet was when the card on it opened: Back returns there,
   *  and a card that opened on the collapsed sheet (an arrival from another
   *  screen, a pin tapped over the map) shows only its top. null = no card. */
  mapCardReturn: MapSheetState | null;
  /** The tablet rail's width in px. Dragged from its left edge; clamped by
   *  `clampRailWidth`. Ignored on a phone, where the panel is a bottom sheet. */
  mapRailWidth: number;
  /** Whether the tablet rail is showing. A rail has exactly two states — the
   *  sheet's three detents are a phone answer to a phone problem. */
  mapRailOpen: boolean;
  /** Phone only: the Akce panel over the map (the list, and an event opened
   *  from it). An event picked anywhere else shows as a card instead. */
  mapEventsOpen: boolean;
  /** Phone only: the event card was tapped open into the panel, so Back
   *  returns to the card, not to the list. */
  mapEventExpanded: boolean;
  /** Dev-only forced phone/desktop branch. null = defer to viewport. */
  devPhoneOverride: boolean | null;
  /**
   * First-run welcome gate for the phone UI. null = not hydrated yet (render the
   * app, never flash the welcome at a returning student); false = show it.
   */
  welcomeSeen: boolean | null;
  /**
   * An IS link is on its way to the in-app browser.
   *
   * The browser itself cannot appear any sooner — the plugin rejects the call
   * that would present it early (see openExternal) — so this is what answers
   * the tap in the meantime.
   */
  externalOpening: boolean;
  setExternalOpening: (opening: boolean) => void;
  hydrateWelcome: (o: { demo: boolean }) => Promise<void>;
  dismissWelcome: () => Promise<void>;
  /**
   * Whether the calendar's pull hint has played (or the student has pulled).
   * It plays once, ever. null = not hydrated yet, which never plays it.
   */
  pullHintSeen: boolean | null;
  hydratePullHint: (o: { demo: boolean }) => Promise<void>;
  markPullHintSeen: () => void;
  /**
   * Den or Týden, remembered on the device (`meta.calendar_view_v2`). What is
   * shown is the choice: there is no separate saved view.
   */
  mobileCalendarView: MobileCalendarView;
  /** `wide` = an iPad, which opens on Týden when nothing is remembered. */
  hydrateCalendarView: (o: { demo: boolean; wide: boolean }) => Promise<void>;
  setMobileCalendarView: (view: MobileCalendarView) => void;

  setMobileTab: (tab: MobileTab) => void;
  setMobileSelectedDay: (iso: string | null) => void;
  pushSheet: (sheet: MobileSheet) => void;
  popSheet: () => void;
  replaceSheet: (sheet: MobileSheet) => void;
  closeAllSheets: () => void;
  setMapSheetState: (state: MapSheetState) => void;
  setMapCardReturn: (state: MapSheetState | null) => void;
  setMapRailWidth: (px: number) => void;
  setMapRailOpen: (open: boolean) => void;
  setMapEventsOpen: (open: boolean) => void;
  setMapEventExpanded: (expanded: boolean) => void;
  /** One step back through the map's events (detail → list or card, list →
   *  map, card → map). False when there was nothing to step back from. */
  mapEventsBack: () => boolean;
  setDevPhoneOverride: (value: boolean | null) => void;
}

export interface MapSlice {
  activeBuildingId: number | null;
  activeFloorId: number | null;
  mapSelection: MapSelection | null;
  /** Rooms of the open floor drawn in a colour and named, by room id. Empty unless a screen sets it. */
  mapRoomTints: Record<number, import('../types/campusMap').RoomTint>;
  setMapRoomTints: (tints: Record<number, import('../types/campusMap').RoomTint>) => void;
  roomsByBuilding: Record<number, RoomsCollection>;
  mapLoadingBuilding: number | null;
  mapSearchQuery: string;
  mapSearchResults: MapSelection[];
  mapFocusRequest: number;
  setMapBuilding: (id: number) => void;
  exitToCampus: () => void;
  /** Clear the current selection (close the detail panel) without moving the camera — bare-map click in campus overview. */
  clearMapSelection: () => void;
  setMapFloor: (floorId: number) => void;
  selectMapRoom: (room: RoomProperties) => void;
  /** The library's card (phone and iPad): its list, or one of its rooms. */
  selectMapLibrary: (featureId?: number) => void;
  selectMapPoi: (poi: PoiProperties, coord: [number, number]) => void;
  setMapSearchQuery: (q: string) => void;
  /**
   * `from: 'lesson'` when a timetable lesson asked: only then does a room with
   * no floor plan count as `map_room_not_on_plan`.
   */
  focusRoomByCode: (code: string, opts?: { from?: 'lesson' }) => void;
  focusPoiById: (id: number) => void;
  focusLandmarkById: (id: number) => void;
  /** Fly to an off-campus MENDELU site (arboretum, Lednice, Žabčice, Křtiny). */
  focusRemotePlaceById: (id: number) => void;
  /** Fly back to the whole-campus overview (Místa "Hlavní kampus"). */
  focusCampus: () => void;
  /** Fly to an arbitrary named coordinate without a real landmark/poi (e.g. the JAK dorm cluster centre). */
  focusPoint: (name: string, coord: [number, number]) => void;
  /**
   * Show a whole campus building on the overview, its outline highlighted: an
   * event held in "Budova Q" with no hall named. `code` is its letter ('Q').
   */
  focusBuildingByCode: (code: string) => void;
  loadMapBuilding: (id: number) => Promise<void>;
  /** Geometry for whatever room a room STRING names — resolves, then loads. */
  loadRoomGeometry: (roomName: string) => Promise<void>;
  /**
   * 3D models for the building card, by building id. `'failed'` is remembered for
   * the session so a building whose model cannot be had shows its flat plan
   * without re-asking the CDN on every hover.
   */
  buildingModels: Record<number, import('../types/buildingModel').BuildingModel | 'failed'>;
  /** Load a building's 3D model if it has one. `loadMapBuilding` calls it. */
  loadBuildingModel: (id: number) => Promise<void>;
  /**
   * SPIKE (#462): the map tilted into 3D around a building. `view` is the flat
   * map's view at the handover, which the tilted scene starts from.
   */
  mapTilt: {
    phase: 'flat' | '3d' | 'leaving';
    view: import('../components/Building3D/tilt/tiltCamera').MapView | null;
  };
  setMapTilt: (next: MapSlice['mapTilt']) => void;
  // --- Society events on the map ---
  mapEvents: MapEvent[];
  mapEventsLoaded: boolean;
  /** Set on every successful (re)fetch; null until the first one lands. Drives `refreshMapEventsIfStale`. */
  mapEventsFetchedAt: number | null;
  /** Whether MapEventsSection's "Later" bucket (day 14+) is expanded. Collapsed by default. */
  mapLaterExpanded: boolean;
  toggleMapLater: () => void;
  /** Create a real reservation for a room + 1-hour slot; on success, force-refetch availability so the panel reflects it. Always an explicit, confirmed user action. */
  /** Which tab the top-right panel shows. */
  mapPanelTab: 'places' | 'events';
  /** Whether the desktop map panel is collapsed to its tab bar, clearing the map behind it. */
  mapPanelCollapsed: boolean;
  setMapPanelTab: (tab: 'places' | 'events') => void;
  toggleMapPanelCollapsed: () => void;
  loadMapEvents: () => Promise<void>;
  /** Refetch the public feed unconditionally (bypasses the load-once guard). Call after a society create/update/delete so the public map/"Akce" tab reflects the change without a full reload. */
  reloadMapEvents: () => Promise<void>;
  /** Refetch only if `minGapMs` has passed since the last successful fetch — for a resume hook on a long-lived Capacitor process. A stale-but-recent fetch is a no-op. */
  refreshMapEventsIfStale: (minGapMs: number) => Promise<void>;
  /** Select an event for the detail panel. Pass `{ fly: true }` (list click) to also fly the camera to its coordinate; a pin click omits it and the camera stays put. `keepBuilding` (a pin in an open floor view) selects without leaving the building or floor. */
  focusEventById: (id: string, opts?: { fly?: boolean; keepBuilding?: boolean }) => void;
  // --- Society authoring ---
  /** The active society's own events (all dates), mapped from societyPosts. Drawn
   *  by the admin console's map; the student map draws `mapEvents` instead. Which
   *  of the two is in play is decided by `adminConsoleOpen`, not by a map flag. */
  societyMapEvents: MapEvent[];
  /** Rebuild societyMapEvents from the current societyPosts. Called after posts load/change. */
  refreshSocietyMapEvents: () => void;
  /** True while the user is picking a spot: the next map click captures a coordinate. */
  placingEvent: boolean;
  /** The coordinate [lng,lat] picked for the event being composed (null = none yet). */
  draftCoord: [number, number] | null;
  beginPlacing: () => void;
  cancelPlacing: () => void;
  /** Record a picked coordinate and leave placing mode. */
  placeDraftCoord: (coord: [number, number]) => void;
  clearDraftCoord: () => void;
  /** Bumped alongside mapFocusRequest so the phone console can bring the map tab forward. */
  draftFocusRequest: number;
  /**
   * WHERE the latest focus request pointed the camera. Stated rather than
   * consumed: MapCanvas's draw effect runs more than once per request (React
   * re-invokes it, and `roomsByBuilding` lands after mount), so a
   * "have I flown yet" flag was spent on the first run and the second run
   * re-fitted the campus on top of the move. Re-reading this gives the same
   * answer every time, which is what makes the camera stay put.
   */
  mapFocusTarget: 'campus' | 'draft';
  /** "Show me where this lands" — point the map at the draft before publishing. */
  previewDraftOnMap: () => void;
  /** True while the event-composer overlay is open. */
  composerOpen: boolean;
  /** Id of the societyMapEvents entry being edited, or null when composing a new event. */
  editEventId: string | null;
  /** Id of the event a NEW composer was seeded from ("Duplikovat"), or null. */
  duplicateEventId: string | null;
  openComposer: (editId?: string) => void;
  /** Open a composer that creates a new event prefilled from `id` (all but the date). */
  duplicateEvent: (id: string) => void;
  closeComposer: () => void;
}

export interface DemoSlice {
  /**
   * True only in the Capacitor app, and only when someone chose the demo from
   * the sign-in gate. Defaults false everywhere, which is what keeps the
   * extension build untouched without a build flag.
   */
  demoMode: boolean;
  enterDemo(): Promise<void>;
  exitDemo(): Promise<void>;
}

export type AppState = ScheduleSlice &
  ExamSlice &
  import('./slices/createNewExamTermsSlice').NewExamTermsSlice &
  import('./slices/createAppUpdateSlice').AppUpdateSlice &
  import('./slices/createSupportSlice').SupportSlice &
  import('./slices/createReisForClaudeSlice').ReisForClaudeSlice &
  SyllabusSlice &
  ZaznamnikSlice &
  FilesSlice &
  NotesSlice &
  ClassmatesSlice &
  import('./slices/createSubjectClassmatesSlice').SubjectClassmatesSlice &
  SubjectsSlice &
  SyncSlice &
  ThemeSlice &
  I18nSlice &
  SuccessRateSlice &
  SimilarSubjectsSlice &
  EduroamSlice &
  DocumentsSlice &
  StudyPlanSlice &
  CvicneTestsSlice &
  ErasmusSlice &
  MenuSlice &
  HiddenItemsSlice &
  CalendarCustomEventsSlice &
  TeachingWeekSlice &
  NavPagesSlice &
  ContextSlice &
  PulseSlice &
  NotificationSlice &
  import('./slices/createSystemNotificationsSlice').SystemNotificationsSlice &
  import('./slices/createQuestionsSlice').QuestionsSlice &
  import('./slices/createStudyAidsSlice').StudyAidsSlice &
  import('./slices/createRegistrationSlice').RegistrationSlice &
  import('./slices/createRegistrationSportSlice').RegistrationSportSlice &
  import('./slices/createAdminStudyAidsSlice').AdminStudyAidsSlice &
  import('./slices/createSocietyPinsSlice').SocietyPinsSlice &
  import('./slices/createSportPlacesSlice').SportPlacesSlice &
  import('./slices/createSklubMenuSlice').SklubMenuSlice &
  BulletinSlice &
  import('./slices/createIsNoticesSlice').IsNoticesSlice &
  import('./slices/createSocietyPrefsSlice').SocietyPrefsSlice &
  ViewportSlice &
  MobileUiSlice &
  import('./slices/createHintsSlice').HintsSlice &
  import('./slices/createSearchSlice').SearchSlice &
  import('./slices/createRecentPdfsSlice').RecentPdfsSlice &
  import('./slices/createPdfPositionsSlice').PdfPositionsSlice &
  import('./slices/createPersonProfileSlice').PersonProfileSlice &
  MapSlice &
  import('./slices/createSocietiesSlice').SocietiesSlice &
  import('./slices/createAdminStatsSlice').AdminStatsSlice &
  import('./slices/createAdminQuestionsSlice').AdminQuestionsSlice &
  import('./slices/createAdminSlice').AdminSlice &
  import('./slices/createSuggestionsSlice').SuggestionsSlice &
  import('./slices/createRouteSlice').RouteSlice &
  import('./slices/createOsmTileAccessSlice').OsmTileAccessSlice &
  import('./slices/createReportSlice').ReportSlice &
  import('./slices/createSchoolPagesSlice').SchoolPagesSlice &
  import('./slices/createImpersonationSlice').ImpersonationSlice &
  import('./slices/createPersonaSlice').PersonaSlice &
  DemoSlice;

export type AppSlice<T> = StateCreator<AppState, [], [], T>;
