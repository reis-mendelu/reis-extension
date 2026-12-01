import type { IsPageId } from '../../types/messages/base';
import type { AppState } from '../../store/types';

const TAB_PAGE: Partial<Record<string, IsPageId>> = {
  calendar: 'schedule',
  exams: 'exams',
  subjects: 'subjects',
};

/**
 * Which IS page the report form offers to attach, or null for none: the page
 * the entry point named, else on the phone the page behind the tab the student
 * came from, else a page reIS could not read. Never chosen for the student: the
 * box stays unticked (ReportPageAttachment).
 */
export function reportPage(s: AppState, phoneTree: boolean): IsPageId | null {
  if (s.reportPrefill?.page) return s.reportPrefill.page;
  if (phoneTree) {
    const tab = s.mobileTab === 'profile' ? s.lastNonProfileTab : s.mobileTab;
    const page = TAB_PAGE[tab];
    if (page) return page;
  }
  const pages: IsPageId[] = ['schedule', 'exams', 'studyPlan', 'subjects', 'odevzdavarny'];
  return pages.find((p) => s.unreadablePages[p] === true) ?? null;
}
