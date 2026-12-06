import { useAppStore } from '../../../../store/useAppStore';
import { useWideViewport } from '../../../../hooks/ui/useWideViewport';

/**
 * Whether the phone's events page (MapEventsScreen) is on screen: the Mapa
 * tab, a phone width (an iPad keeps its rail), and the overview open or an
 * event selected.
 *
 * The BottomNav steps aside while it is (Elijah, 6 December 2026): the page is
 * a full screen with its own way out (× or "‹ Akce"), and the floating pill
 * over it hid "Do kalendáře" and "Více informací" at the foot of an event.
 */
export function usePhoneEventsPage(): boolean {
  const wide = useWideViewport();
  const onMap = useAppStore((s) => s.mobileTab === 'map');
  const open = useAppStore((s) => s.mapEventsOpen);
  const event = useAppStore((s) => s.mapSelection?.kind === 'event');
  return onMap && !wide && (open || event);
}
