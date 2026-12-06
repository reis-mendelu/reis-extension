import { useTranslation } from '../../hooks/useTranslation';
import { useSociety } from '../../hooks/useSociety';
import { getPlatform } from '../../platform';
import { addToNativeCalendar } from '../../mobile/addToCalendar';
import { googleCalendarUrl } from '../../utils/calendarExport';
import { calendarInput } from './calendarInput';
import { logError } from '../../utils/reportError';
import type { MapEvent } from '../../types/events';

/**
 * "Do kalendáře": one button, the platform's own way to add an event.
 *
 * Phone and iPad: the system's new-event editor, prefilled
 * (mobile/addToCalendar). Extension: Google Calendar's prefilled new-event
 * page in a new tab (action=TEMPLATE, ctz=Europe/Prague). No .ics file, and
 * nothing is added until the student confirms it in that window.
 *
 * An anchor with the Google URL as its href, like EventVenueLine: the desktop,
 * a middle-click and "copy link address" all work, and the tap is intercepted
 * only on Capacitor, where the native editor is what the student wants.
 */
export function AddToCalendarButton({
  event,
  className = 'btn btn-primary btn-sm btn-block',
}: {
  event: MapEvent;
  className?: string;
}) {
  const { t } = useTranslation();
  const soc = useSociety(event.societyId)!;
  const input = calendarInput(event, `${t('map.hostedBy')} ${soc.name}`);

  return (
    <a
      href={googleCalendarUrl(input)}
      target="_blank"
      rel="noopener noreferrer"
      // Keeps the global external-link handler (capture phase) off this one.
      data-native-open="true"
      onClick={(e) => {
        if (getPlatform().kind !== 'capacitor') return;
        e.preventDefault();
        void addToNativeCalendar(input).catch((err) => logError('AddToCalendarButton.native', err));
      }}
      className={className}
    >
      {t('map.addToCalendar')}
    </a>
  );
}
