import { useState } from 'react';
import { MoreHorizontal } from 'lucide-react';
import { toast } from 'sonner';
import { useAppStore } from '../../store/useAppStore';
import { useViewer } from '../../hooks/useViewer';
import { useTranslation } from '../../hooks/useTranslation';
import { societyStateOf, type SocietyPref } from '../../utils/societyPrefs';
import type { Society } from '../../types/events';

type Choice = { pref: SocietyPref; label: string; done: string };

/**
 * The quiet way to add or hide a society (RE-010, adding: Dominik 9 Dec): a
 * small ⋯ on the event's card, nothing on the emoji or a notification. The
 * point of reIS's events is getting students to them, so this is the only way
 * in, never prominent, and every choice comes with Zpět (6 s) and is reversed
 * in Nastavení. The card is shared, so the map and the calendar on both trees
 * carry it. A partner and reIS's own rows take no choice and show no ⋯.
 *
 * The menu opens inside the card, not as a dropdown: the card clips what
 * leaves it (overflow-hidden for the poster's corners), on the phone's sheet
 * and the extension's popover alike.
 */
export function SocietyEventMenu({ society }: { society: Society }) {
  const { t } = useTranslation();
  const viewer = useViewer();
  const societies = useAppStore((s) => s.societies);
  const prefs = useAppStore((s) => s.societyPrefs);
  const setPref = useAppStore((s) => s.setSocietyPref);
  const restore = useAppStore((s) => s.restoreSocietyPrefs);
  const [open, setOpen] = useState(false);
  const state = societyStateOf(society.id, societies, viewer, prefs);
  if (state === null) return null;

  const name = { society: society.name };
  const hide: Choice = {
    pref: 'hidden',
    label: t('societyPrefs.hide', name),
    done: t('societyPrefs.hiddenToast', name),
  };
  const choices: Choice[] =
    state === 'all'
      ? [
          {
            pref: 'calendar',
            label: t('societyPrefs.muteNotifications', name),
            done: t('societyPrefs.mutedToast', name),
          },
          hide,
        ]
      : state === 'calendar'
        ? [
            {
              pref: 'all',
              label: t('societyPrefs.unmuteNotifications', name),
              done: t('societyPrefs.unmutedToast', name),
            },
            hide,
          ]
        : [
            {
              pref: 'all',
              label: t('societyPrefs.add', name),
              done: t('societyPrefs.addedToast', name),
            },
          ];

  const choose = (c: Choice) => {
    const before = setPref(society.id, c.pref, viewer);
    setOpen(false);
    toast(c.done, {
      duration: 6000,
      action: { label: t('societyPrefs.undo'), onClick: () => restore(before) },
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={t('societyPrefs.menuLabel', name)}
        aria-expanded={open}
        data-testid="society-event-menu"
        className="btn btn-ghost btn-circle btn-sm -mr-1 h-11 w-11 shrink-0 self-start text-base-content/50"
      >
        <MoreHorizontal size={18} aria-hidden />
      </button>
      {open && (
        <ul
          role="menu"
          className="order-last basis-full overflow-hidden rounded-lg bg-base-200 text-sm"
        >
          {choices.map((c) => (
            <li key={c.pref} role="none">
              <button
                type="button"
                role="menuitem"
                onClick={() => choose(c)}
                className="flex min-h-11 w-full items-center px-3 text-left text-base-content hover:bg-base-300 active:bg-base-300"
              >
                {c.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
