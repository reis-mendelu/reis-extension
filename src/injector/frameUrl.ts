import type { SchoolId } from '../utils/schoolProfiles';

/**
 * The iframe app's URL for a school. The iframe runs at the extension's own
 * origin, so it cannot see the IS host; the content script tells it here and
 * the frame installs it first (entrypoints/main/frame.ts). MENDELU's URL stays
 * exactly `main.html`: a missing parameter means MENDELU.
 */
export function frameUrl(mainHtml: string, school: SchoolId): string {
  return school === 'mendelu' ? mainHtml : `${mainHtml}?school=${encodeURIComponent(school)}`;
}
