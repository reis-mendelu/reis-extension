import pLimit from 'p-limit';
import { currentSemesterEntries } from './subjectScope';
import { Messages } from '../types/messages';
import { fetchDualLanguageExams } from '../api/exams';
import { fetchDualLanguageSubjects } from '../api/subjects';
import { fetchDualLanguagePastSubjects } from '../api/pastSubjects';
import { fetchFilesFromFolder } from '../api/documents';
import { fetchDualLanguageStudyPlan } from '../api/studyPlan';
import { fetchStudyStats } from '../api/studyStats';
import { fetchStudyComparison } from '../api/studyComparison';
import { fetchUnfinished } from '../api/registration/fetchUnfinished';
import { currentSchool } from '../utils/school';
import { fetchSyllabus, SYLLABUS_FETCH_FAILED } from '../api/syllabus';
import { syncZaznamnik } from '../services/sync/syncZaznamnik';
import { syncCvicneTests } from '../services/sync/syncCvicneTests';
import { syncOdevzdavarny } from '../services/sync/syncOdevzdavarny';
import { fetchSeminarGroupIds, fetchClassmates } from '../api/classmates';
import { mergePastSubjects } from '../services/sync/mergePastSubjects';
import { syncPastSemesters } from '../services/sync/syncPastSemesters';
import { foldPastSemesterSubjects } from '../services/sync/pastSemesterSubjects';

import { getUserParams } from '../utils/userParams';
import {
  askedWith,
  traceExamsAnswer,
  traceOnce,
  traceStudyPlanAnswer,
  traceSubjectsAnswer,
} from '../utils/diagnostics/syncTrace';
import { enrichExams } from '../services/sync/enrichExams';
import type { ExamSubject } from '../types/exams';
import { fetchFullSemesterSchedule } from './dataFetchers';
import { createUnreadableRun } from './unreadableRun';
import { isUnreadable } from '../api/isPage';
import { sendToIframe } from './iframeManager';
import { TTL, ttlGated, isFresh, markFetched, resetSyncTtl } from './syncTtl';
import type { SyncedData } from '../types/messages';
import { IndexedDBService } from '../services/storage/IndexedDBService';
import type { SubjectsData } from '../types/documents';

const limit = pLimit(3);
export let cachedData: SyncedData = { lastSync: 0 };
export let isSyncing = false;

// SyncedData types its payload fields as `unknown`; exams are always ExamSubject[]
// here because they come straight from fetchDualLanguageExams.
const cachedExams = (): ExamSubject[] => (cachedData.exams as ExamSubject[] | undefined) ?? [];

// null until a subjects fetch says otherwise: an empty array is a real answer
// ("enrolled in nothing"), and subjectScope treats the two differently.
let currentSemesterCodes: string[] | null = null;

/**
 * Last past-subject payload we successfully fetched.
 *
 * `mergePastSubjects` folds these into each newly fetched subject list, and the
 * two have different TTLs — so the subjects fetch comes back due while this one
 * is still fresh. Without a retained copy that run would replace the merged map
 * with a current-semester-only one, and fulfilled subjects would vanish from
 * the UI until the longer TTL expired.
 */
let lastPastSubjects: { cz: Record<string, unknown>; en: Record<string, unknown> } | null = null;

/** The study the data in this module belongs to. */
let syncedStudium: string | null = null;

/**
 * Bumped by `forgetStudyData`. A run started before the bump belongs to the
 * study the student just left: it is allowed to finish — its requests are
 * already out — but nothing it produces may reach `cachedData` or the iframe,
 * which has already moved on and would store it as the new study's.
 */
let studyGeneration = 0;

/**
 * Drop everything this context holds about the study it is leaving — a student
 * with two studies switched (see `chooseStudy`). Without it, `cachedData` is
 * re-sent to a reloaded iframe as if it were the new study's, and the TTL
 * stamps skip the new study's fetches as fresh.
 */
export function forgetStudyData(): void {
  cachedData = { lastSync: 0 };
  currentSemesterCodes = null;
  lastPastSubjects = null;
  studyGeneration++;
  // `syncedStudium` stays: a run still in flight for the old study refills
  // `cachedData`, and the next run must still see the change and drop it.
  resetSyncTtl();
}

export async function syncAllData() {
  if (isSyncing) return;

  isSyncing = true;
  // `generation` lives inside the try; the catch needs its own copy.
  const syncStartGeneration = studyGeneration;

  try {
    // Inside the try on purpose: this used to sit above it, so a throw here
    // left isSyncing stuck true and no sync ever ran again.
    sendToIframe(Messages.syncUpdate({ isSyncing: true, lastSync: cachedData.lastSync }));

    /**
     * Hands one Phase 2 result to the UI the moment it lands.
     *
     * Phase 2 fetches nine things in parallel and then posted all of them in a
     * single message once the slowest had finished, so the timetable waited on
     * a study comparison nobody was looking at. Each screen gates on its own
     * data, so an early partial paints that screen and leaves the others on
     * their skeletons — which is what the student is actually waiting for.
     *
     * `isSyncing` stays true: the crawl is not over, and the app's
     * `firstSyncSettled` latch keys off the false that ends it.
     */
    let generation = studyGeneration;
    const live = () => generation === studyGeneration;
    const pushEarly = (partial: Partial<SyncedData>) => {
      if (live())
        sendToIframe(
          Messages.syncUpdate({
            ...partial,
            studium: cachedData.studium,
            isSyncing: true,
            lastSync: cachedData.lastSync,
          })
        );
    };

    const userParams = await getUserParams();
    const studium = userParams?.studium;
    if (studium && syncedStudium && studium !== syncedStudium) forgetStudyData();
    if (studium) syncedStudium = studium;
    generation = studyGeneration;
    // Every update this run sends names its study, so a context still on the
    // other one after a half-done switch can refuse it (useAppLogic).
    if (studium) cachedData = { ...cachedData, studium };
    // Every list below is then asked for without it — and IS answers that
    // with its default study, or with nothing, and no error either way.
    if (!studium || !userParams?.obdobi)
      traceOnce('Sync.userParams', `${askedWith(userParams)} from IS's study page`);

    // Which core fetches actually ran, as opposed to being TTL-skipped — both
    // come back null, and only a fetch that ran can say IS was unreachable.
    const attempted = new Set<'schedule' | 'subjects' | 'studyPlan'>();
    const pages = createUnreadableRun();

    // Phase 2a: Start subjects early — fast fetch (explicit obdobi prevents session-state coupling)
    const subjectsPromise = ttlGated('subjects', TTL.DAILY, !!cachedData.subjects, () => {
      attempted.add('subjects');
      return fetchDualLanguageSubjects(
        studium || undefined,
        userParams?.obdobi || undefined,
        pages.onUnreadable('subjects')
      );
    }).then((result) => {
      if (result) pages.read('subjects');
      if (result)
        traceSubjectsAnswer(
          Object.keys(result.subjects?.data ?? {}).length,
          result.shape,
          result.availablePeriods?.length ?? 0,
          userParams
        );
      if (result && live()) {
        cachedData = { ...cachedData, subjects: result.subjects, attendance: result.attendance };
        // Capture current-semester codes BEFORE mergePastSubjects adds past ones,
        // so consumers can tell this semester's subjects from fulfilled ones.
        currentSemesterCodes = result.subjects?.data ? Object.keys(result.subjects.data) : null;
      }
      return result;
    });

    // Phase 2a-II: Fetch study plan + study stats concurrently with early subjects
    const studyPlanPromise = studium
      ? ttlGated('studyPlan', TTL.SEMESTER, !!cachedData.studyPlan, () => {
          attempted.add('studyPlan');
          return fetchDualLanguageStudyPlan(studium, pages.onUnreadable('studyPlan'));
        }).then((plan) => {
          if (plan) {
            pages.read('studyPlan');
            traceStudyPlanAnswer(plan.cz, userParams);
            if (live()) cachedData = { ...cachedData, studyPlan: plan };
            // Data only, no arrival flag: see SyncDomain. A null here is
            // ambiguous (fresh / absent / not fetched), and the screen must not
            // be released by an ambiguous signal.
            pushEarly({ studyPlan: plan });
          }
          return plan;
        })
      : // No studium — nothing to fetch, and nothing to report.
        Promise.resolve(null);

    // Past-semester folders from doc server history — used to backfill
    // SubjectInfo for fulfilled subjects that list.pl no longer returns.
    const pastSubjectsPromise = ttlGated('pastSubjects', TTL.SEMESTER, !!lastPastSubjects, () =>
      fetchDualLanguagePastSubjects()
    ).then((value) => {
      if (value && live()) lastPastSubjects = value as typeof lastPastSubjects;
      return value;
    });

    const studyStatsPromise =
      studium && userParams?.obdobi
        ? ttlGated('studyStats', TTL.DAILY, !!cachedData.studyStats, () =>
            fetchStudyStats(studium, userParams.obdobi!)
          ).then((stats) => {
            if (stats) {
              if (live()) cachedData = { ...cachedData, studyStats: stats };
              pushEarly({ studyStats: stats });
            }
            return stats;
          })
        : Promise.resolve(null);

    const studyComparisonPromise =
      studium && userParams?.obdobi
        ? ttlGated('studyComparison', TTL.DAILY, !!cachedData.studyComparison, () =>
            fetchStudyComparison(studium, userParams.obdobi!)
          ).then((c) => {
            if (c && live()) cachedData = { ...cachedData, studyComparison: c };
            return c;
          })
        : Promise.resolve(null);

    const cvicneTestsPromise = studium
      ? ttlGated('cvicneTests', TTL.DAILY, !!cachedData.cvicneTests, () =>
          syncCvicneTests(studium)
        ).then((result) => {
          if (result) {
            if (live()) cachedData = { ...cachedData, cvicneTests: result.tests };
          }
          return result;
        })
      : Promise.resolve(null);

    // IS's Neukončené předměty (registrace.pl, a GET), where the school has
    // registration, as the phone's daily read of the same page.
    const unfinishedPromise =
      studium && currentSchool.has('registration')
        ? ttlGated('unfinished', TTL.DAILY, !!cachedData.unfinishedSubjects, () =>
            fetchUnfinished(studium)
          ).then((list) => {
            if (list && live()) cachedData = { ...cachedData, unfinishedSubjects: list };
            return list;
          })
        : Promise.resolve(null);

    const odevzdavarnyPromise =
      studium && userParams?.obdobi
        ? syncOdevzdavarny(studium, userParams.obdobi, pages.onUnreadable('odevzdavarny')).then(
            (result) => {
              if (result) {
                pages.read('odevzdavarny');
                // The period travels with the list it was read for, never with
                // a cached one: a failed read must not say the period was read.
                if (live())
                  cachedData = {
                    ...cachedData,
                    odevzdavarny: result.assignments,
                    odevzdavarnyObdobi: userParams.obdobi,
                  };
              }
              return result;
            }
          )
        : Promise.resolve(null);

    // Phase 2b: Full schedule + exams in parallel (subjects/studyPlan/studyStats re-uses already-started promises)
    // Named rather than inline in the allSettled below, so each can post the
    // moment it resolves. These two are the screens a student opens first.
    const schedulePromise = ttlGated('schedule', TTL.SEMESTER, !!cachedData.schedule, () => {
      attempted.add('schedule');
      return fetchFullSemesterSchedule(pages.onUnreadable('schedule'));
    }).then((value) => {
      if (value) pages.read('schedule');
      if (value && value.length > 0) {
        if (live()) cachedData = { ...cachedData, schedule: value };
        pushEarly({ schedule: value, loaded: ['schedule'] });
      } else if (value) {
        // The fetch finished and the answer is "no lessons in the whole
        // window" — IS says so with an HTML page, which fetchWeekSchedule
        // turns into []. Same shape as exams below: arrival WITHOUT data, so
        // the screen stops waiting while the cached timetable survives. []
        // being truthy is exactly how a student's term got blanked.
        pushEarly({ loaded: ['schedule'] });
      }
      // No else: a null is either a ttlGated skip or a failed fetch, and
      // neither is an answer about this student's week — the same ambiguity
      // that made Předměty claim "no subjects". Nothing is pushed, not even an
      // arrival, so a student with no cached timetable reaches ScreenError and
      // its retry button instead of "you have no lessons" with no way back.
      return value;
    });

    // exams and odevzdavarny stay hot: registration state and submission
    // deadlines are the two things that genuinely move within a day.
    const examsPromise = fetchDualLanguageExams().then((value) => {
      traceExamsAnswer(value.length, userParams);
      pages.read('exams');
      if (value.length > 0) {
        if (live()) cachedData = { ...cachedData, exams: value };
        pushEarly({ exams: value, loaded: ['exams'] });
      } else {
        // The fetch finished and the answer is "none" — which is the common
        // answer outside exam season. Reported as arrival WITHOUT data on
        // purpose: the batch below deliberately keeps the cached list rather
        // than letting an empty read wipe it (a parse failure looks the same),
        // and an empty data push here would undo that guard.
        pushEarly({ loaded: ['exams'] });
      }
      return value;
    });

    const [
      fullSchedule,
      exams,
      subjects,
      studyPlan,
      studyStats,
      cvicneTests,
      odevzdavarnyResult,
      pastSubjects,
      studyComparison,
      unfinished,
    ] = await Promise.allSettled([
      schedulePromise,
      examsPromise,
      subjectsPromise,
      studyPlanPromise,
      studyStatsPromise,
      cvicneTestsPromise,
      odevzdavarnyPromise,
      pastSubjectsPromise,
      studyComparisonPromise,
      unfinishedPromise,
    ]);

    // allSettled means an outage still completes normally, so without this the
    // run ended with no error and Předměty's only failure signal never fired
    // (Návrhy #26). Exams is fetched every run and rejects only when neither
    // language was reachable. If every other core fetch that RAN also came back
    // empty-handed, IS was not reached. A TTL-skipped fetch is no evidence, so
    // a tick that only tried exams never reports an outage on its own.
    const answered = (r: PromiseSettledResult<unknown>) => r.status === 'fulfilled' && !!r.value;
    const core = { schedule: fullSchedule, subjects, studyPlan };
    const ran = [...attempted].map((k) => core[k]);
    const reachedNothing = exams.status === 'rejected' && ran.length > 0 && !ran.some(answered);
    if (exams.status === 'rejected' && isUnreadable(exams.reason)) pages.onUnreadable('exams')();

    // Falls back to the retained copy when the past-subject fetch was skipped as
    // fresh, so a subjects refresh still gets its merge.
    const pastSubjectsForMerge =
      pastSubjects.status === 'fulfilled' && pastSubjects.value
        ? pastSubjects.value
        : lastPastSubjects;

    if (subjects.status === 'fulfilled' && subjects.value && pastSubjectsForMerge) {
      // Inject already-cached past semester subjects (richer data than dok_server)
      // before mergePastSubjects so dok_server only fills truly old subjects.
      if (studium && userParams?.obdobi && subjects.value.availablePeriods.length > 0) {
        const pastPeriods = subjects.value.availablePeriods.filter(
          (p) => p.id !== userParams!.obdobi
        );
        for (const period of pastPeriods) {
          const cached = (await IndexedDBService.get(
            'meta',
            `past_semester_${studium}_${period.id}`
          )) as { subjects: { data: typeof subjects.value.subjects.data } } | undefined;
          if (cached?.subjects?.data) {
            foldPastSemesterSubjects(subjects.value.subjects.data, cached.subjects.data, period.id);
          }
        }
      }

      mergePastSubjects(
        subjects.value.subjects,
        pastSubjectsForMerge as Parameters<typeof mergePastSubjects>[1],
        studyPlan.status === 'fulfilled' ? studyPlan.value : null
      );
    }

    // Awaited BEFORE the generation check, never inside the assignment: a
    // switch landing during this await would otherwise pass the check first and
    // write the old study's data into the cleared cache.
    const enrichedExams =
      exams.status === 'fulfilled' && exams.value.length > 0
        ? await enrichExams(exams.value, cachedExams(), studium ?? '', userParams?.obdobi ?? '')
        : null;

    if (live())
      cachedData = {
        ...cachedData,
        // `.length > 0`, like exams below: an empty read keeps the cached
        // timetable. This is the contract syncTtl.ts already documents ("it
        // keeps the previous value for a null result or an empty list") — the
        // truthiness of [] is what made schedule the one resource that broke it.
        schedule:
          fullSchedule.status === 'fulfilled' && fullSchedule.value && fullSchedule.value.length > 0
            ? fullSchedule.value
            : cachedData.schedule,
        exams: enrichedExams ?? cachedData.exams,
        subjects:
          subjects.status === 'fulfilled' && subjects.value
            ? subjects.value.subjects
            : cachedData.subjects,
        attendance:
          subjects.status === 'fulfilled' && subjects.value
            ? subjects.value.attendance
            : cachedData.attendance,
        studyPlan:
          studyPlan.status === 'fulfilled' && studyPlan.value
            ? studyPlan.value
            : cachedData.studyPlan,
        studyStats:
          studyStats.status === 'fulfilled' && studyStats.value
            ? studyStats.value
            : cachedData.studyStats,
        studyComparison:
          studyComparison.status === 'fulfilled' && studyComparison.value
            ? studyComparison.value
            : cachedData.studyComparison,
        unfinishedSubjects:
          unfinished.status === 'fulfilled' && unfinished.value
            ? unfinished.value
            : cachedData.unfinishedSubjects,
        cvicneTests:
          cvicneTests.status === 'fulfilled' && cvicneTests.value?.tests?.length
            ? cvicneTests.value.tests
            : cachedData.cvicneTests,
        odevzdavarny:
          odevzdavarnyResult.status === 'fulfilled' && odevzdavarnyResult.value
            ? odevzdavarnyResult.value.assignments
            : cachedData.odevzdavarny,
        files: cachedData.files || {},
        lastSync: Date.now(),
      };

    // Push Phase 2 data (exams, schedule, subjects) to the iframe immediately,
    // before the slow per-subject Phase 3 (files, classmates, zazramnik).
    if (live())
      sendToIframe(
        Messages.syncUpdate({
          exams: cachedData.exams,
          schedule: cachedData.schedule,
          subjects: cachedData.subjects,
          attendance: cachedData.attendance,
          studyPlan: cachedData.studyPlan,
          studyStats: cachedData.studyStats,
          studyComparison: cachedData.studyComparison,
          cvicneTests: cachedData.cvicneTests,
          odevzdavarny: cachedData.odevzdavarny,
          studium: cachedData.studium,
          odevzdavarnyObdobi: cachedData.odevzdavarnyObdobi,
          // With the data, not ahead of it. Only a fetch that RAN and answered
          // marks it: a TTL skip also comes back null (see SyncDomain).
          ...(subjects.status === 'fulfilled' && subjects.value
            ? { loaded: ['subjects' as const] }
            : {}),
          isSyncing: true,
          lastSync: cachedData.lastSync,
        })
      );

    // Falls back to the cached list when the subjects fetch was skipped as
    // fresh — Phase 3 keys off the enrolled subjects, not off a new fetch.
    const subjectsForDetails =
      subjects.status === 'fulfilled' && subjects.value
        ? subjects.value.subjects
        : (cachedData.subjects as SubjectsData | undefined);
    if (subjectsForDetails) {
      await syncSubjectDetails(
        subjectsForDetails,
        fullSchedule.status === 'fulfilled' ? fullSchedule.value : null,
        live
      );
    }

    if (live()) cachedData.lastSync = Date.now();
    if (live())
      sendToIframe(
        Messages.syncUpdate({
          ...cachedData,
          isSyncing: false,
          ...pages.message(),
          ...(reachedNothing ? { error: 'IS Mendelu unreachable' } : {}),
        })
      );

    // Fire-and-forget: fetch past semesters once, permanently cache in IDB
    if (
      studium &&
      userParams?.obdobi &&
      subjects.status === 'fulfilled' &&
      subjects.value?.availablePeriods.length
    ) {
      syncPastSemesters(studium, userParams.obdobi, subjects.value.availablePeriods).catch(
        () => {}
      );
    }
  } catch (e) {
    // A run for a study the student left reports nothing, failures included.
    if (studyGeneration === syncStartGeneration)
      sendToIframe(
        Messages.syncUpdate({ isSyncing: false, error: String(e), lastSync: cachedData.lastSync })
      );
  } finally {
    isSyncing = false;
  }
}

async function syncSubjectDetails(
  subjectsValue: {
    data: Record<string, { folderUrl?: string; subjectId?: string; skupinaId?: string }>;
  },
  scheduleValue: { studyId?: string; periodId?: string }[] | null,
  /** False once the student has moved study — see `studyGeneration`. */
  live: () => boolean = () => true
) {
  if (!live()) return;
  // Scoped, not everything in the map: `subjects.data` has been through
  // mergePastSubjects by now and holds every subject the student ever took.
  // See subjectScope for what that cost and where past subjects are fetched
  // instead — the drawer already fetches its own files, syllabus and
  // classmates on open.
  const subjectEntries = currentSemesterEntries(
    Object.entries(subjectsValue.data),
    currentSemesterCodes
  );
  const userParams = await getUserParams();
  let studium = userParams?.studium;
  let obdobi = userParams?.obdobi;

  if (!studium || !obdobi) {
    const first = Array.isArray(scheduleValue) ? scheduleValue[0] : null;
    studium = studium || first?.studyId;
    obdobi = obdobi || first?.periodId;
  }

  // Phase 3a: Files + syllabus per subject (zaznamnik runs as a separate batched job below)
  // Counted for the diagnostic log: both failure paths below are silent.
  const syllabusTally = { asked: 0, failed: 0 };
  const tasks = subjectEntries.map(([code, subject]) =>
    limit(async () => {
      const subjectFull = subject as { folderUrl?: string; subjectId?: string };
      const subTasks = [];
      const cachedFiles = cachedData.files as Record<string, unknown> | undefined;
      const cachedSyllabuses = cachedData.syllabuses as Record<string, unknown> | undefined;
      if (subjectFull.folderUrl)
        subTasks.push(
          // fetchFilesFromFolder recurses two levels deep and follows every
          // pagination link, so this one call is several requests per subject.
          ttlGated(`files:${code}`, TTL.FILES, !!cachedFiles?.[code], () =>
            fetchFilesFromFolder(subjectFull.folderUrl!)
          )
            .then((f) => {
              if (f && live()) (cachedData.files as Record<string, unknown>)[code] = f;
            })
            .catch(() => {})
        );
      if (subjectFull.subjectId)
        subTasks.push(
          ttlGated(`syllabus:${code}`, TTL.SEMESTER, !!cachedSyllabuses?.[code], async () => {
            syllabusTally.asked++;
            // fetchSyllabus degrades to a sentinel rather than throwing, and an
            // object always looks "useful" — so without this a transient failure
            // would be stamped fresh and pin the error for a whole semester.
            const syllabus = await fetchSyllabus(subjectFull.subjectId!).catch((e) => {
              syllabusTally.failed++;
              throw e;
            });
            if (syllabus.requirementsText !== SYLLABUS_FETCH_FAILED) return syllabus;
            syllabusTally.failed++;
            return null;
          })
            .then((s) => {
              if (!s || !live()) return;
              if (!cachedData.syllabuses) cachedData.syllabuses = {};
              (cachedData.syllabuses as Record<string, unknown>)[code] = s;
            })
            .catch(() => {})
        );
      await Promise.all(subTasks);
    })
  );

  // Zaznamnik batch — own pLimit(2), preserves prior values via merge guard in slice
  const zaznamnikPromise =
    studium && obdobi
      ? syncZaznamnik(
          studium,
          obdobi,
          subjectEntries.map(([courseCode, s]) => {
            const sf = s as { subjectId?: string; hasPrubezne?: boolean; hasTest?: boolean };
            return {
              courseCode,
              subjectId: sf.subjectId ?? '',
              hasPrubezne: sf.hasPrubezne,
              hasTest: sf.hasTest,
            };
          })
        )
          .then((z) => {
            if (live()) cachedData.zaznamnik = z;
          })
          .catch(() => {})
      : Promise.resolve();

  await Promise.all([...tasks, zaznamnikPromise]);
  if (syllabusTally.failed > 0)
    traceOnce('Sync.syllabus', `${syllabusTally.failed} of ${syllabusTally.asked} failed`);
  if (subjectEntries.length > 0 && (!studium || !obdobi))
    traceOnce('Sync.zaznamnik', `skipped: ${askedWith({ studium, obdobi })}`);

  // Phase 3b: Classmates — fetch skupina map once (predmetId→skupinaId),
  // then match to subjects by subjectId to get the right courseCode IDB key
  if (!studium || !obdobi) return;

  // A semester's seminar groups do not change. When every enrolled subject is
  // still fresh there is nothing to fetch — including the shared group map,
  // which would otherwise cost one request per run for no result.
  const cachedClassmates = cachedData.classmates as Record<string, unknown> | undefined;
  const classmatesDue = subjectEntries.filter(
    ([code]) => !cachedClassmates?.[code] || !isFresh(`classmates:${code}`, TTL.SEMESTER)
  );
  if (classmatesDue.length === 0) return;

  try {
    // predmetIdMap: { [predmetId]: skupinaId }
    let predmetIdMap: Record<string, string>;
    try {
      predmetIdMap = await fetchSeminarGroupIds(studium, obdobi);
    } catch {
      // First attempt failed — wait and retry once. Only report if the
      // retry also fails (caught by the outer try/catch below).
      await new Promise((r) => setTimeout(r, 2000));
      predmetIdMap = await fetchSeminarGroupIds(studium, obdobi);
    }
    if (!live()) return;
    if (!cachedData.classmates) cachedData.classmates = {};

    // Build tasks by iterating enrolled subjects and matching their subjectId.
    // Per-subject failures are reported individually only when the group map
    // succeeded (root cause is then the per-subject fetch, not the map).
    const classmateTasks = classmatesDue
      .filter(([, subject]) => subject.subjectId && predmetIdMap[subject.subjectId])
      .map(([courseCode, subject]) =>
        limit(async () => {
          const predmetId = subject.subjectId!;
          // safe: filter above already confirmed predmetIdMap[subject.subjectId] is truthy
          const skupinaId = predmetIdMap[predmetId]!;
          try {
            const data = await fetchClassmates(predmetId, studium!, obdobi!, skupinaId);
            if (!live()) return;
            await IndexedDBService.set('classmates', courseCode, data);
            (cachedData.classmates as Record<string, unknown>)[courseCode] = data;
            markFetched(`classmates:${courseCode}`);
            // Persist skupinaId for use in the UI if needed
            // safe: courseCode came from Object.entries(subjectsValue.data) above
            subjectsValue.data[courseCode]!.skupinaId = skupinaId;
          } catch (e) {
            console.error('[reIS:error] SyncService.syncClassmates:', e);
          }
        })
      );

    await Promise.all(classmateTasks);
  } catch (e) {
    // Group-map fetch failed twice. Per-subject classmate fetches are skipped
    // (no map), so there is no cascade to log.
    console.error('[reIS:error] Sync.fetchSeminarGroupIds.retry:', e);
  }
}

/**
 * The calendar's refresh: the timetable and nothing else.
 *
 * The pull used to run the whole `user` sync — 109 IS requests and ~30s on a
 * real account, where the schedule is 4 requests and ~3s. The rest (file
 * folders, syllabi, classmates) is nothing the calendar shows, and its spinner
 * waited for all of it.
 *
 * The three shapes are the full sync's, and for its reasons
 * (syncScheduleEmpty.test): a non-empty read is data and arrival, `[]` is
 * arrival only because IS answers "no lessons" and "failed" with the same
 * bytes, and `null` is nothing, so the calendar can still reach ScreenError.
 *
 * `isSyncing` rides along unchanged: this is not a sync, and a background run
 * that happens to be in flight must not be reported as finished by it.
 */
export async function refreshSchedule(): Promise<void> {
  let unreadable = false;
  const value = await fetchFullSemesterSchedule(() => (unreadable = true));
  if (!value) {
    // Unreadable is news the calendar shows; a failure is not (it keeps what it knew).
    if (unreadable)
      sendToIframe(
        Messages.syncUpdate({
          unreadable: { schedule: true },
          isSyncing,
          lastSync: cachedData.lastSync,
        })
      );
    return;
  }
  if (value.length > 0) {
    markFetched('schedule');
    cachedData = { ...cachedData, schedule: value };
    sendToIframe(
      Messages.syncUpdate({
        schedule: value,
        loaded: ['schedule'],
        unreadable: { schedule: false },
        isSyncing,
        lastSync: cachedData.lastSync,
      })
    );
    return;
  }
  sendToIframe(
    Messages.syncUpdate({
      loaded: ['schedule'],
      unreadable: { schedule: false },
      isSyncing,
      lastSync: cachedData.lastSync,
    })
  );
}

export async function refreshExams(): Promise<void> {
  // Rejects when IS could not be reached, so anything past this line is an
  // answer — "none" included — and may release the failed state. Data only
  // when there is some: an empty read must not wipe what is on screen.
  let fresh: ExamSubject[];
  try {
    fresh = await fetchDualLanguageExams();
  } catch (err) {
    if (isUnreadable(err))
      sendToIframe(
        Messages.syncUpdate({
          unreadable: { exams: true },
          isSyncing,
          lastSync: cachedData.lastSync,
        })
      );
    throw err;
  }
  if (fresh.length === 0) {
    sendToIframe(
      Messages.syncUpdate({
        loaded: ['exams'],
        unreadable: { exams: false },
        isSyncing,
        lastSync: cachedData.lastSync,
      })
    );
    return;
  }
  const params = await getUserParams();
  const enriched = await enrichExams(
    fresh,
    cachedExams(),
    params?.studium ?? '',
    params?.obdobi ?? ''
  );
  cachedData = { ...cachedData, exams: enriched };
  sendToIframe(
    Messages.syncUpdate({
      exams: enriched,
      studium: params?.studium,
      loaded: ['exams'],
      unreadable: { exams: false },
      isSyncing,
      lastSync: cachedData.lastSync,
    })
  );
}
