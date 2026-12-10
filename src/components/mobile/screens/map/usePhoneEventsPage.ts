import { useAppStore } from '../../../../store/useAppStore';
import { useWideViewport } from '../../../../hooks/ui/useWideViewport';

/**
 * Whether the phone's Akce panel (MapEventsPanel) is up: the Mapa tab, a phone
 * width (an iPad keeps its rail), and the list open or an event's card tapped
 * open into it.
 *
 * The BottomNav steps aside while it is (Elijah, 6 December 2026): the panel
 * has its own way out (×, "‹", a tap on the map above), and the floating pill
 * over it hid "Do kalendáře" and "Více informací" at the foot of an event.
 * The card over the map is not the panel: the nav stays for it.
 */
export function usePhoneEventsPage(): boolean {
  const wide = useWideViewport();
  const onMap = useAppStore((s) => s.mobileTab === 'map');
  const open = useAppStore((s) => s.mapEventsOpen);
  const expanded = useAppStore((s) => s.mapSelection?.kind === 'event' && s.mapEventExpanded);
  return onMap && !wide && (open || expanded);
}
