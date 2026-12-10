import { CalendarCheck, CalendarPlus, ClipboardList, Clock, FilePlus } from 'lucide-react';
import type { DeadlineAlert } from '../../hooks/useDeadlineAlerts';
import { useTranslation } from '../../hooks/useTranslation';
import { useAppStore } from '../../store/useAppStore';
import { ageLabel, upcomingLabel } from '../../utils/novinky/rowTime';
import { NovinkyIcon, NovinkyRow } from './NovinkyRow';

const TYPE_KEY: Record<DeadlineAlert['type'], string> = {
  'exam-new-term': 'deadlines.examNewTerm',
  'exam-registered': 'deadlines.examRegistered',
  'exam-reg-opens': 'deadlines.examRegOpens',
  'exam-reg': 'deadlines.examReg',
  assignment: 'deadlines.assignment',
  'assignment-new': 'newBox.kind',
  'zaznamnik-points': 'zaznamnik.newPoints',
};

function AlertIcon({ type }: { type: DeadlineAlert['type'] }) {
  const Icon =
    type === 'zaznamnik-points'
      ? ClipboardList
      : type === 'assignment-new'
        ? FilePlus
        : type === 'exam-registered'
          ? CalendarCheck
          : type === 'exam-new-term'
            ? CalendarPlus
            : Clock;
  return (
    <NovinkyIcon>
      <Icon size={19} aria-hidden />
    </NovinkyIcon>
  );
}

/**
 * An IS row in Novinky: new points, a new box, a new exam date, the student's
 * own exam, a registration or a box closing. Its subject is the title, the kind
 * leads the line under it ("Nové body · Průběžný test 2"), except on the
 * student's own exam, whose icon and date already say it. The whole row opens
 * the subject's Záznamník, Zkoušky, or the page in IS.
 */
export function DeadlineAlertItem({
  alert,
  arrivedAt,
  unread,
  onOpenSubject,
}: {
  alert: DeadlineAlert;
  arrivedAt: number;
  unread: boolean;
  /** A row about a subject (new points, a new box, a new date) opens it in reIS. */
  onOpenSubject?: (alert: DeadlineAlert) => void;
}) {
  const { t, language } = useTranslation();
  const now = useAppStore((s) => s.now).getTime();
  const ahead = upcomingLabel(alert, now, language, t);
  const kind = t(TYPE_KEY[alert.type]);
  const body =
    alert.type === 'exam-registered' ? (
      <>
        <span className="sr-only">{kind}: </span>
        {alert.body}
      </>
    ) : alert.type === 'assignment-new' ? (
      // "Nová odevzdávárna · " left a 320px phone no room for the box's own
      // name: read as "Nová odevzdávárna: <box>", shown as "Nová · <box>".
      <>
        <span className="sr-only">{kind}: </span>
        <span aria-hidden>{t('newBox.badge')} · </span>
        {alert.body}
      </>
    ) : (
      `${kind} · ${alert.body}`
    );
  const opens = alert.courseCode && onOpenSubject ? () => onOpenSubject(alert) : undefined;
  return (
    <NovinkyRow
      mark={<AlertIcon type={alert.type} />}
      title={alert.title}
      body={body}
      right={ahead ?? ageLabel(arrivedAt, now, t)}
      upcoming={!!ahead}
      unread={unread}
      onClick={opens}
      href={opens ? undefined : alert.link}
    />
  );
}
