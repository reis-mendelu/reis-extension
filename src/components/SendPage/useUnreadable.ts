import { useAppStore } from '../../store/useAppStore';
import type { IsPageId } from '../../types/messages/base';

/** The last sync that fetched this page could not read it (UIS spec §4). */
export function useUnreadable(page: IsPageId): boolean {
  return useAppStore((s) => s.unreadablePages[page] === true);
}

/**
 * The first of `pages` reIS could not read, or null. Předměty draws on the
 * study plan and falls back to the subject list, so either page explains it.
 */
export function useFirstUnreadable(...pages: IsPageId[]): IsPageId | null {
  return useAppStore((s) => pages.find((p) => s.unreadablePages[p] === true) ?? null);
}
