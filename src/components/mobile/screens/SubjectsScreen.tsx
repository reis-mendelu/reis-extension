import type { ReactNode } from 'react';
import { BookOpen } from 'lucide-react';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import { ScreenSkeleton } from '../primitives/ScreenSkeleton';
import { ScreenError } from '../primitives/ScreenError';
import { useEffectiveStudyPlan } from '../../../hooks/useEffectiveStudyPlan';
import { selectEnrolledNow, enrolledSemester } from '../../../utils/mobile/enrolledSubjects';
import type { SubjectStatus } from '../../../types/studyPlan';
import { ScreenHeader } from './calendar/ScreenHeader';
import { CreditRing } from './subjects/CreditRing';
import { SemesterCard } from './subjects/SemesterCard';
import { StudyAidsRow } from './subjects/StudyAidsRow';
import { RegistrationRow } from '../registration/RegistrationRow';
import { UnfinishedSubjectsCard } from '../../SubjectsPanel/UnfinishedSubjectsCard';
import { AverageAccordion } from './subjects/AverageAccordion';
import { NavRow } from '../primitives/NavRow';
import { AlwaysScrollable } from '../primitives/AlwaysScrollable';
import { ReportMissingLink } from '../../Feedback/ReportMissingLink';
import { CriticalUpdateHint } from '../CriticalUpdateHint';
import { SubmissionBoxesSummary } from '../../SubmissionBoxes/SubmissionBoxesSummary';
import { useScreenSignal } from '../../../hooks/useScreenSignal';
import { UnreadablePage } from '../../SendPage/UnreadablePage';
import { useFirstUnreadable } from '../../SendPage/useUnreadable';
import { planHeading } from '../../../utils/planHeading';

function SubjectsSkeleton() {
  const { t } = useTranslation();
  return (
    <ScreenSkeleton
      testId="subjects-skeleton"
      label={t('mobile.subjects.loading')}
      // One row shorter and no inset of its own: the header above it is real
      // now rather than a placeholder bar.
      rows={['h-20', 'h-40', 'h-14']}
      underHeader
    />
  );
}

function EmptyState() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
        <BookOpen size={28} />
      </div>
      <div className="font-display text-lg font-bold">{t('mobile.subjects.emptyTitle')}</div>
      <div className="max-w-56 text-xs text-base-content/60">{t('mobile.subjects.emptyBody')}</div>
      <CriticalUpdateHint />
      <ReportMissingLink prefill="subjectsEmpty" />
    </div>
  );
}

export function SubjectsScreen() {
  useScreenSignal('screen_subjects');
  const { t, language } = useTranslation();
  const unreadable = useFirstUnreadable('studyPlan', 'subjects');
  // `plan` is the real study plan, or for an exchange student (no
  // KontrolaPlanu) the stand-in built from the subjects store — the same
  // fallback the extension draws. It waits for the plan to settle, so a
  // regular student never sees it; see useEffectiveStudyPlan.
  const { plan, planUsable, isFallback } = useEffectiveStudyPlan();
  const studyStats = useAppStore((s) => s.studyStats);
  const userProgramme = useAppStore((s) => s.userProgramme);
  const userSemester = useAppStore((s) => s.userSemester);
  const studyComparison = useAppStore((s) => s.studyComparison);
  const pushSheet = useAppStore((s) => s.pushSheet);
  const handshakeDone = useAppStore((s) => s.syncStatus.handshakeDone);
  const handshakeTimedOut = useAppStore((s) => s.syncStatus.handshakeTimedOut);
  const isSyncing = useAppStore((s) => s.syncStatus.isSyncing);
  const firstSyncSettled = useAppStore((s) => s.firstSyncSettled);
  const syncError = useAppStore((s) => s.syncStatus.error);

  // Two different questions, and only one of them is `handshakeDone`. That
  // flag flips on the first status message, which the sync posts as it STARTS,
  // so on a first run it says "connected", not "finished". Until a crawl has
  // actually completed (`firstSyncSettled`) and while one is in flight, an
  // absence of a study plan means it has not arrived yet — show the skeleton rather than
  // an empty state that reads as a wrong answer.
  // A KontrolaPlanu that failed to parse still comes back as an object
  // (creditsAcquired: 0, creditsRequired: 0, blocks: []) rather than null —
  // Erasmus/exchange students in particular never have a parseable plan.
  // Treat that shape as absent so we render the empty state instead of a
  // broken "0 %" ring. Mirrors desktop's planUsable check (SubjectsPanel/index.tsx).
  // Every subject's pass/fail statistics, not only the ones whose drawer has
  // been opened — that is what left the chip on one row out of eight.

  // No per-domain shortcut here, unlike the calendar and exams screens. The
  // plan's fetch is TTL-gated, so "nothing came back" covers skipped-as-fresh,
  // no-studium and genuinely-none — and releasing on it showed "Zatím žádné
  // předměty" to a student who has plenty, which everyone reads as a statement
  // of fact. The skeleton stays until there is a usable plan to draw, or until
  // a whole sync has finished and the emptiness is the real answer.
  // A navigation row at the BOTTOM of the screen, under Studijní průměr, rather
  // than a filled button in the header: "let's put studijni plan under studijni
  // prumer but rather that being a dropdown, it just opens a new page (same as
  // on desktop)". A primary-tinted button in the header read as the screen's
  // main action, which the plan is not — the enrolled subjects are. The
  // chevron is what says it opens a page, next to an accordion that does not.
  const openPlan = () => pushSheet({ kind: 'studyPlan' });

  // The header renders in every state below, not only the loaded one. A bare
  // skeleton or error in its place left this tab with no route to the vývěska,
  // search or notifications while a crawl ran — the same hole CalendarScreen
  // had, caught in review on this PR. The plan's title is only known once the
  // plan is, so the eyebrow is empty until then.
  const shell = (body: ReactNode, eyebrow = '') => (
    <div data-testid="subjects-screen" className="flex flex-1 flex-col overflow-hidden">
      <ScreenHeader eyebrow={eyebrow} title={t('mobile.subjects.title')} />
      {body}
    </div>
  );

  if ((!handshakeDone && !handshakeTimedOut) || (isSyncing && !firstSyncSettled && !planUsable)) {
    return shell(<SubjectsSkeleton />);
  }

  // Narrower than the other two screens on purpose: the study plan carries no
  // arrival signal (its fetch is TTL-gated, so a null is ambiguous — see
  // SyncDomain), leaving the whole-sync error as the only failure this screen
  // can distinguish. A lone study-plan rejection inside an otherwise healthy
  // run still reads as "no subjects"; narrowing that needs a fetched/skipped
  // distinction inside ttlGated, which is a separate change.
  // An exchange student's fallback list wins over the error, as it does in the
  // extension: what is in hand is a better answer than "it failed".
  // reIS could not read the plan or the subject list: that, not "no subjects".
  if (!plan && unreadable) {
    return shell(<UnreadablePage page={unreadable} className="flex-1" />);
  }

  if (!planUsable && !isFallback && syncError) {
    return shell(<ScreenError testId="subjects-error" />);
  }

  // Still reached with an empty subjects store too, so a student with neither
  // a plan nor a subject folder keeps the empty state and its report link.
  if (!plan) {
    return shell(<EmptyState />);
  }

  // What the student enrolled in, not what the plan offers. Picking a "current"
  // block by inference showed a semester they had not registered for, and
  // showed every alternative in it — see utils/mobile/enrolledSubjects.
  const enrolled = selectEnrolledNow(plan);
  const semester = enrolledSemester(enrolled);
  const openSubject = (subject: SubjectStatus) => {
    pushSheet({
      kind: 'subjectDrawer',
      courseCode: subject.code,
      courseName: subject.name,
      courseId: subject.id,
    });
  };

  return shell(
    <>
      {/* Always draggable, even when it fits — see AlwaysScrollable. */}
      <div data-testid="subjects-scroll" className="flex-1 overflow-y-auto">
        <AlwaysScrollable className="gap-2.5 px-4 pb-[calc(6rem_+_var(--safe-bottom,0px))] pt-3.5">
          {/* The fallback has no credits to ring, and says nothing about the
              missing study plan: students only care that they see their subjects. */}
          {!isFallback && <CreditRing earned={plan.creditsAcquired} total={plan.creditsRequired} />}
          {/* Only while a registration window is announced or open (decision 1). */}
          <RegistrationRow />
          {/* IS's Neukončené předměty; nothing while IS lists none. */}
          <UnfinishedSubjectsCard className="flex-shrink-0" />
          {enrolled.length > 0 ? (
            <SemesterCard
              enrolled={enrolled}
              semester={semester}
              onOpenSubject={openSubject}
              exchange={isFallback}
            />
          ) : (
            // Said plainly rather than left blank: a student who has not
            // registered yet used to be shown a semester the heuristics picked,
            // with no sign it was a guess.
            <div
              data-testid="subjects-none-enrolled"
              className="flex-shrink-0 rounded-2xl border border-base-300 bg-base-100 px-4 py-5 text-center text-sm text-base-content/60"
            >
              {t('mobile.subjects.noneEnrolled')}
            </div>
          )}
          <StudyAidsRow />
          {/* Under the semester it belongs to; renders nothing with no box open or handed in. */}
          <SubmissionBoxesSummary
            className="flex-shrink-0"
            onOpen={(courseCode, box) =>
              pushSheet({
                kind: 'subjectDrawer',
                courseCode,
                courseName: language === 'en' ? box.courseNameEn : box.courseNameCs,
                courseId: box.courseId,
                initialTab: 'zaznamnik',
              })
            }
          />
          <AverageAccordion studyStats={studyStats} comparison={studyComparison} />
          {/* Under the average, and only where the plan is real: in the skeleton
            and error shells above there is nothing to open, and an exchange
            student's plan page would be empty. Průměr above renders only with
            something to show: averages or a year-group standing. */}
          {!isFallback && (
            <div className="flex-shrink-0 overflow-hidden rounded-2xl border border-base-300 bg-base-100">
              {/* No icon and no sublabel: this row is the twin of the "Studijní
                průměr" header above it, and the English plan title under a
                Czech label was the same thing said twice. */}
              <NavRow label={t('mobile.subjects.studyPlan')} onClick={openPlan} />
            </div>
          )}
        </AlwaysScrollable>
      </div>
    </>,
    // No made-up English title over "Předměty" when IS printed no heading:
    // the programme IS names elsewhere instead, or nothing (planHeading).
    planHeading(plan.title, userProgramme, userSemester) ?? ''
  );
}
