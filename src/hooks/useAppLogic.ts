/* eslint-disable @typescript-eslint/no-explicit-any */
import type { UnfinishedSubject } from '../api/registration/parseUnfinished';
import { useState, useEffect, useRef, useCallback } from 'react';
import { getSmartWeekRange } from '../utils/calendar';
import { IndexedDBService } from '../services/storage';
import { syncService, syncGradeHistory } from '../services/sync';
import { persistZaznamnikBatch } from '../services/sync/zaznamnikNewPoints';
import { persistNewBoxes } from '../services/sync/newSubmissionBoxes';
import { recordExamTerms } from '../services/sync/recordExamTerms';

import { useAppStore, initializeStore } from '../store/useAppStore';
import { signalReady, requestData, isInIframe } from '../api/proxyClient';
import { loadRealDataSnapshot } from '../services/loadRealDataSnapshot';
import { isAppView, type AppView, type SelectedSubject } from '../types/app';
import { isContentMessage } from '../types/messages';
import { logError } from '../utils/reportError';

import { isDualLanguageStudyPlan } from '../types/studyPlan';
import type { DualLanguageStudyPlan, StudyStats, StudyComparison } from '../types/studyPlan';
import type { BlockLesson } from '../types/calendarTypes';
import type { ExamSubject } from '../types/exams';
import type {
  SubjectsData,
  ParsedFile,
  SyllabusRequirements,
  SubjectAttendance,
} from '../types/documents';
import type { ClassmatesData } from '../types/classmates';
import type { SubjectZaznamnik } from '../types/zaznamnik';
import { schoolOrigin } from '../utils/school';
import { getPlatform } from '../platform';
import { isHarnessEnabled } from '../utils/harnessEnabled';
import type { IsPageId, SyncDomain } from '../types/messages/base';
import { currentSchool } from '../utils/school';
import { UNREADABLE_PAGES_KEY } from '../utils/sendPage/unreadableKey';

interface SyncedData {
  /** The study the per-study data belongs to; see the guard in the listener. */
  studium?: string;
  /** The IS period `odevzdavarny` was read for (see types/messages/base.ts). */
  odevzdavarnyObdobi?: string;
  /** See types/messages/base.ts. */
  unreadable?: Partial<Record<IsPageId, boolean>>;
  schedule?: BlockLesson[];
  exams?: ExamSubject[];
  subjects?: SubjectsData;
  files?: Record<string, ParsedFile[] | { cz: ParsedFile[]; en: ParsedFile[] }>;
  syllabuses?: Record<
    string,
    SyllabusRequirements | { cz: SyllabusRequirements; en: SyllabusRequirements }
  >;
  classmates?: Record<string, ClassmatesData>;
  zaznamnik?: Record<string, SubjectZaznamnik | null>;
  attendance?: Record<string, SubjectAttendance[]>;
  studyPlan?: DualLanguageStudyPlan;
  studyStats?: unknown;
  studyComparison?: unknown;
  cvicneTests?: any[];
  unfinishedSubjects?: UnfinishedSubject[];
  odevzdavarny?: any[];
  lastSync?: number;
  isSyncing?: boolean;
  /** Set only when a run threw; `String(e)`, so never sent anywhere. */
  error?: string;
  /** Domains whose fetch finished in this run — empty answers included. */
  loaded?: SyncDomain[];
}

export function useAppLogic() {
  const [currentDate, setCurrentDate] = useState<Date>(() => getSmartWeekRange().start);
  const [currentView, setCurrentView] = useState<AppView>('calendar');
  const [selectedSubject, setSelectedSubjectState] = useState<SelectedSubject | null>(null);
  // Opening the desktop drawer on a subject from an earlier semester fetches
  // its points (the sync skips those); the guard makes it a no-op otherwise.
  const setSelectedSubject = useCallback((subject: SelectedSubject | null) => {
    setSelectedSubjectState(subject);
    if (subject?.courseCode) void useAppStore.getState().loadPastZaznamnik(subject.courseCode);
  }, []);
  const [weekNavCount, setWeekNavCount] = useState(0);
  const openSettingsRef = useRef<(() => void) | null>(null);
  const searchPrefillRef = useRef<((query: string) => void) | null>(null);

  // Deep-link bridge: switch to the map view when something requests a room
  // focus (e.g. "Show on map" buttons). Subscribe imperatively so the view
  // switch fires in the store callback (outside React's render cycle) and
  // only on an actual bump of the counter — never on initial mount.
  useEffect(() => {
    return useAppStore.subscribe((state, prev) => {
      if (!currentSchool.has('campusMap')) return;
      if (state.mapFocusRequest !== prev.mapFocusRequest) setCurrentView('map');
    });
  }, []);

  useEffect(() => {
    syncGradeHistory()
      .then(() => {
        useAppStore.getState().loadGradeHistory();
      })
      .catch(() => {});

    // The previous run's stamp, until this session's first run ends.
    IndexedDBService.get('meta', 'last_sync')
      .then((v) => {
        if (typeof v === 'number') useAppStore.getState().seedLastSync(v);
      })
      .catch((e) => logError('useAppLogic.seedLastSync', e));

    // Which core pages reIS could not read, so a reload inside a TTL (no fetch,
    // no message) does not fall back to "you have nothing".
    IndexedDBService.get('meta', UNREADABLE_PAGES_KEY)
      .then((v) => {
        if (v && typeof v === 'object') useAppStore.getState().seedUnreadable(v);
      })
      .catch((e) => logError('useAppLogic.seedUnreadable', e));

    let unsub: (() => void) | undefined;
    initializeStore().then((unsubscribe) => {
      unsub = unsubscribe;
    });
    return () => {
      unsub?.();
    };
  }, []);

  const isInitialLoad = useRef(true);
  // True once the saved view has been read (or the read failed). Until then the
  // 'calendar' above is a boot default, not a choice — the calendar's screen
  // counter waits for this (screenSignalsHaveBothTrees.test.ts).
  const [viewRestored, setViewRestored] = useState(false);
  useEffect(() => {
    Promise.all([
      IndexedDBService.get('meta', 'reis_current_week'),
      IndexedDBService.get('meta', 'reis_current_view'),
    ])
      .then(([w, v]) => {
        if (w) setCurrentDate(new Date(w as string));
        // Validated, not cast: a view removed since this value was written
        // would otherwise boot the app onto a screen nothing renders.
        // A school without the map or Erasmus has no such view to come back to.
        if (
          isAppView(v) &&
          (v !== 'map' || currentSchool.has('campusMap')) &&
          (v !== 'erasmus' || currentSchool.has('erasmus'))
        )
          setCurrentView(v);
      })
      .catch((e) => logError('useAppLogic.restoreView', e))
      .finally(() => {
        // On both paths: a failed read must not also stop every later view and
        // week change from being saved.
        setTimeout(() => {
          isInitialLoad.current = false;
        }, 50);
        setViewRestored(true);
      });
  }, []);

  useEffect(() => {
    if (!isInitialLoad.current)
      IndexedDBService.set('meta', 'reis_current_week', currentDate.toISOString());
  }, [currentDate]);
  useEffect(() => {
    if (!isInitialLoad.current) IndexedDBService.set('meta', 'reis_current_view', currentView);
  }, [currentView]);

  useEffect(() => {
    // Skip iframe data sync when using mock data
    if (import.meta.env.VITE_USE_MOCK_DATA === 'true') return;

    // Dev standalone (localhost) AND the deployed preview build: allow the
    // real-data snapshot to flow through the same handler by not bailing on
    // the missing iframe. Not bare `DEV` — a preview build is a PRODUCTION
    // build (`DEV` is false there), and without `isHarnessEnabled` this
    // listener never attaches, so loadRealDataSnapshot()'s postMessage has
    // nowhere to land: the snapshot is fetched and then silently discarded.
    const realDataMode = isHarnessEnabled(import.meta.env) && !isInIframe();
    // Capacitor: same shape as dev standalone, but in a PRODUCTION build — there
    // is no iframe because the app is the top-level window, and syncService
    // loops its updates back via window.postMessage (see sendToIframe).
    const isCapacitor = getPlatform().kind === 'capacitor';
    if (!isInIframe() && !realDataMode && !isCapacitor) return;
    const handle = async (e: MessageEvent) => {
      if (e.source !== window.parent) return;
      // Origin check, not just source. This handler writes REIS_SYNC_UPDATE
      // straight into the store and IDB, and it was the only listener checking
      // `source` without `origin` — SearchBar, AppHeader and the proxy listener
      // all check both.
      //
      // Two shapes are legitimate: the extension iframe, whose parent is the IS
      // page, and the top-level hosts (Capacitor, the dev webapp) where the app
      // posts to itself and `parent === window`. An opaque 'null' origin is
      // never trusted — a sandboxed frame can present one.
      if (
        !e.origin ||
        e.origin === 'null' ||
        (e.origin !== schoolOrigin() && e.origin !== window.location.origin)
      ) {
        return;
      }
      const d = e.data;
      if (!isContentMessage(d)) return;
      if (d.type === 'REIS_POPUP_STATE') return;
      if (d.type === 'REIS_NAV_MENU') {
        useAppStore.getState().setNavPages(d.categories);
        return;
      }

      const r =
        d.type === 'REIS_SYNC_UPDATE'
          ? (d.data as unknown as SyncedData)
          : d.type === 'REIS_DATA' && d.dataType === 'all'
            ? (d.data as unknown as SyncedData)
            : null;
      if (!r) return;

      // Crawled for a study this context is not on — a switch half done (see
      // services/identity/switchStudy). Stored, it would land under this
      // study's keys: the other study's tests and boxes as this one's.
      if (r.studium) {
        const own = (await IndexedDBService.get('meta', 'reis_user_params')) as
          { studium?: string } | undefined;
        if (own?.studium && own.studium !== r.studium) return;
      }

      // Instantly update store for reactivity, then persist to IDB in background
      // Before the data branches: a domain can finish with nothing to send
      // (no exams this month), and the screen still has to stop waiting.
      if (r.loaded) useAppStore.getState().markSyncLoaded(r.loaded);
      if (r.unreadable) {
        useAppStore.getState().applyUnreadable(r.unreadable);
        void IndexedDBService.set(
          'meta',
          UNREADABLE_PAGES_KEY,
          useAppStore.getState().unreadablePages
        ).catch((e) => logError('useAppLogic.unreadablePages', e));
      }

      // `?.length`, not truthiness: [] is truthy, and an empty schedule push
      // used to both blank the store and overwrite `schedule/current` in IDB —
      // so the blank outlived the app. An empty read is never worth a write;
      // `loaded` above is what tells the screen the domain has answered.
      // Accepted cost, same as the exams path: a student whose term genuinely
      // ends keeps last term's lessons until the next successful fetch.
      if (r.schedule?.length) {
        useAppStore.getState().setSchedule(r.schedule as any);
      }

      try {
        if (r.schedule?.length) {
          await IndexedDBService.set('schedule', 'current', r.schedule);
        }

        if (r.studyPlan && isDualLanguageStudyPlan(r.studyPlan)) {
          await IndexedDBService.set('study_plan', 'current', r.studyPlan);
          // Into the store now, not at the sync's end: Novinky and the phone's
          // notifier leave out earlier-semester subjects by this plan, and
          // the záznamník points of this same push come after.
          await useAppStore.getState().fetchStudyPlan();
        }
        if (r.studyStats) {
          useAppStore.getState().setStudyStats(r.studyStats as StudyStats);
          await IndexedDBService.set('meta', 'study_stats', r.studyStats);
        }
        if (r.studyComparison) {
          useAppStore.getState().setStudyComparison(r.studyComparison as StudyComparison);
          await IndexedDBService.set('meta', 'study_comparison', r.studyComparison);
        }
        if (r.cvicneTests?.length) {
          const userParams = await IndexedDBService.get('meta', 'reis_user_params');
          if (userParams?.studium) {
            await IndexedDBService.set('cvicne_tests', userParams.studium, r.cvicneTests);
            useAppStore.getState().setCvicneTests(r.cvicneTests);
          }
        }
        // IS's Neukončené předměty; [] is IS's answer too (enrolled again).
        if (Array.isArray(r.unfinishedSubjects))
          useAppStore.getState().setUnfinishedSubjects(r.unfinishedSubjects);
        // Array.isArray, not .length: [] is a real answer ("no boxes") — see
        // useAppLogic.emptyOdevzdavarny.test.ts. A missing key changes nothing.
        if (Array.isArray(r.odevzdavarny)) {
          const userParams = await IndexedDBService.get('meta', 'reis_user_params');
          if (userParams?.studium && userParams?.obdobi) {
            await IndexedDBService.set(
              'odevzdavarny',
              `${userParams.studium}_${userParams.obdobi}`,
              r.odevzdavarny
            );
            useAppStore.getState().setOdevzdavarny(r.odevzdavarny);
            // Its own catch: a failed check must not cost the rest of the push.
            try {
              // The period the sync read the list for, not this context's: in
              // the extension the two can differ as the semester turns, and a
              // cached list (a failed read) says it read no period at all.
              const { unseen } = await persistNewBoxes(r.odevzdavarny, r.odevzdavarnyObdobi);
              useAppStore.getState().setOdevzdavarnyNew(unseen);
            } catch (err) {
              logError('useAppLogic.persistNewBoxes', err);
            }
          }
        }
        if (r.exams) useAppStore.getState().setExams(r.exams);
        // Novinky's "Nový termín" rows: see services/sync/recordExamTerms.
        const unseenTerms = await recordExamTerms(r);
        if (unseenTerms) useAppStore.getState().setExamTermsNew(unseenTerms);

        if (r.subjects?.data) {
          const existing = (await IndexedDBService.get('subjects', 'current')) as {
            data: Record<string, { nameCs?: string; nameEn?: string }>;
          } | null;
          if (existing?.data) {
            Object.keys(r.subjects.data).forEach((code) => {
              const incomingSub = r.subjects!.data[code]!; // safe: code came from Object.keys(r.subjects.data)
              const existingSub = existing.data[code];
              if (existingSub) {
                if (!incomingSub.nameCs && existingSub.nameCs)
                  incomingSub.nameCs = existingSub.nameCs;
                if (!incomingSub.nameEn && existingSub.nameEn)
                  incomingSub.nameEn = existingSub.nameEn;
              }
            });
          }
          await IndexedDBService.set('subjects', 'current', r.subjects);
        }

        if (r.attendance) {
          useAppStore.getState().setAttendance(r.attendance);
        }

        if (r.files) {
          const fileEntries = Object.entries(r.files);
          const existingFiles = await Promise.all(
            fileEntries.map(([c]) => IndexedDBService.get('files', c))
          );
          const toWrite = fileEntries
            .map(([c, f], i) => {
              const existing = existingFiles[i];
              if (
                !existing ||
                (f as Record<string, unknown>).cz ||
                !(existing as Record<string, unknown>).cz
              ) {
                return [c, f] as const;
              }
              return null;
            })
            .filter(
              (e): e is readonly [string, ParsedFile[] | { cz: ParsedFile[]; en: ParsedFile[] }] =>
                e !== null
            );
          await IndexedDBService.setMany('files', toWrite);
        }

        if (r.syllabuses) {
          const sylEntries = Object.entries(r.syllabuses);
          const existingSyl = await Promise.all(
            sylEntries.map(([c]) => IndexedDBService.get('syllabuses', c))
          );
          const toWrite = sylEntries
            .map(([c, s], i) => {
              const existing = existingSyl[i];
              if (
                !existing ||
                (s as Record<string, unknown>).cz ||
                !(existing as Record<string, unknown>).cz
              ) {
                return [c, s] as const;
              }
              return null;
            })
            .filter(
              (
                e
              ): e is readonly [
                string,
                SyllabusRequirements | { cz: SyllabusRequirements; en: SyllabusRequirements },
              ] => e !== null
            );
          await IndexedDBService.setMany('syllabuses', toWrite);
        }

        if (r.classmates) {
          // Must await: fetchAllClassmates() reads the same IDB store.
          await IndexedDBService.setMany(
            'classmates',
            Object.entries(r.classmates).map(([c, cl]) => [c, cl] as const)
          );
        }

        if (r.zaznamnik) {
          useAppStore.getState().setZaznamnikBatch(r.zaznamnik);
          // Compared with the stored copy before replacing it: what the teacher
          // added since is highlighted, and on the phone also notified.
          const { unseen } = await persistZaznamnikBatch(r.zaznamnik);
          useAppStore.getState().setZaznamnikNewPoints(unseen);
          // The phone's notification follows the Novinky row (src/mobile/novinkyNotifications),
          // which already leaves out an earlier semester's subject.
        }

        if (r.lastSync) await IndexedDBService.set('meta', 'last_sync', r.lastSync);
      } catch {
        // IDB write failure is non-critical — store already has fresh data
      }

      if (typeof r.isSyncing === 'boolean') {
        // Only keys the message carries, so an absent one never clears the
        // store's. `lastSync` only from the message that ENDS a run: the sync
        // stamps it before Phase 3, and taking it from an early push made the
        // open drawer (useFiles) refetch a folder the sync was still crawling.
        useAppStore.getState().setSyncStatus({
          isSyncing: r.isSyncing,
          ...(typeof r.error === 'string' ? { error: r.error } : {}),
          // `> 0`: the injector's cachedData starts at 0, its "no stamp yet".
          ...(!r.isSyncing && typeof r.lastSync === 'number' && r.lastSync > 0
            ? { lastSync: r.lastSync }
            : {}),
        });
        if (!r.isSyncing) {
          useAppStore.getState().fetchAllFiles();
          useAppStore.getState().fetchAllClassmates();
          useAppStore.getState().fetchAllExamClassmates();
          syncGradeHistory()
            .then(() => {
              useAppStore.getState().loadGradeHistory();
            })
            .catch(() => {});
          syncService.triggerRefresh();
        }
      }
    };
    window.addEventListener('message', handle);
    if (realDataMode) {
      // Only the real dev server loads through this path. It reads
      // loadRealDataSnapshot()'s DEFAULT url — '/dev-real-data.json', the RAW
      // gitignored scrape — which is exactly right for `npm run dev:web` and
      // exactly wrong for a built preview, where that file is deleted from the
      // output by stripDevRealDataPlugin and the SANITISED '/preview-data.json'
      // is what may be read instead.
      //
      // An earlier version fired this in preview builds too, on the reasoning
      // that the request would harmlessly 404. `npm run check:app` measured two
      // real requests for the raw scrape by name on every load — harmless in
      // effect, wrong in intent, and on a host with an SPA rewrite a 404 comes
      // back as 200 + HTML. dev/bootDemoMode.ts owns loading for a preview
      // build and passes the sanitised url explicitly.
      if (import.meta.env.DEV) void loadRealDataSnapshot();
    } else {
      signalReady();
      requestData('all');
    }
    return () => window.removeEventListener('message', handle);
  }, []);

  const handleOpenSubjectFromSearch = (
    courseCode: string,
    courseName?: string,
    courseId?: string,
    facultyCode?: string,
    initialTab?: 'files' | 'stats' | 'syllabus' | 'classmates' | 'zaznamnik',
    isFulfilled?: boolean
  ) => {
    setSelectedSubject({
      courseCode,
      courseName: courseName || courseCode,
      courseId: courseId || '',
      id: `search-${courseCode}`,
      isFromSearch: true,
      facultyCode,
      initialTab,
      isFulfilled,
    });
  };

  return {
    currentDate,
    setCurrentDate,
    currentView,
    setCurrentView,
    viewRestored,
    selectedSubject,
    setSelectedSubject,
    weekNavCount,
    setWeekNavCount,
    openSettingsRef,
    searchPrefillRef,
    handleOpenSubjectFromSearch,
  };
}
