import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import { NavRow } from '../primitives/NavRow';
import { hasLiveWindow, isTime, nextOpening } from '../../../services/registration/opensAt';
import { isClock } from '../../../services/registration/registrationSender';
import { splitIsTime } from './format';

/** The Předměty row: only while a registration window is announced or open (decision 1). */
export function RegistrationRow() {
  const { t } = useTranslation();
  const page = useAppStore((s) => s.registration.page);
  const offset = useAppStore((s) => s.registration.clockOffset);
  const open = useAppStore((s) => s.openRegistration);
  useAppStore((s) => s.now);
  const now = isClock(offset);
  const windows = page?.windows ?? [];
  if (!hasLiveWindow(windows, now)) return null;
  const upcoming = nextOpening(windows, now);
  const ends =
    windows.map((w) => w.end).sort((a, b) => (isTime(b) ?? 0) - (isTime(a) ?? 0))[0] ?? '';
  const sub = upcoming
    ? t('registration.rowSoon', {
        faculty: upcoming.faculty ?? upcoming.workplace,
        ...splitIsTime(upcoming.start),
      })
    : t('registration.rowOpen', { end: splitIsTime(ends).date });
  return (
    <div
      data-testid="registration-row"
      className="flex-shrink-0 overflow-hidden rounded-2xl border border-primary/30 bg-base-100"
    >
      <NavRow label={t('registration.row')} sublabel={sub} onClick={open} />
    </div>
  );
}
