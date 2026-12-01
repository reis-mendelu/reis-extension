import { isSchoolId } from '../utils/schoolProfiles';
import type { SchoolId } from '../utils/schoolProfiles';

/**
 * The toolbar popup's counts go through the background: opening IS switches
 * tabs, which closes the popup and kills a count still waiting on consent,
 * IndexedDB and the network. The background outlives it.
 */
export const POPUP_COUNT_MESSAGE = 'REIS_POPUP_COUNT';

export const POPUP_SIGNALS = ['screen_popup', 'popup_open_is'] as const;
export type PopupSignal = (typeof POPUP_SIGNALS)[number];

export interface PopupCount {
  signal: PopupSignal;
  school: SchoolId;
}

/**
 * The count a message asks for, or null. Only reIS's own popup page may ask,
 * and only for the popup's two labels: a content script shares the extension
 * id, so the sender's URL is what tells them apart.
 */
export function popupCountRequest(
  message: unknown,
  sender: { id?: string; url?: string },
  extensionId: string,
  extensionOrigin: string
): PopupCount | null {
  if (sender.id !== extensionId || !sender.url?.startsWith(`${extensionOrigin}popup.html`)) {
    return null;
  }
  const m = message as { type?: unknown; signal?: unknown; school?: unknown } | null;
  if (!m || m.type !== POPUP_COUNT_MESSAGE) return null;
  if (!POPUP_SIGNALS.includes(m.signal as PopupSignal)) return null;
  if (typeof m.school !== 'string' || !isSchoolId(m.school)) return null;
  return { signal: m.signal as PopupSignal, school: m.school };
}
