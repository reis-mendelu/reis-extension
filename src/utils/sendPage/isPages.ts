import type { IsPageId } from '../../types/messages/base';
import { schoolOrigin } from '../school';
import { getScheduleFormat } from '../date';
import { scheduleWindow } from '../../injector/dataFetchers';
import { scheduleRequestBody } from '../../api/schedule';
import { STUDY_PLAN_SORT_PARAM } from '../../api/studyPlanSortMode';

/** What reIS reads to fill a screen, and what the student opens to see it in IS. */
export interface IsPageRequest {
  /** The request reIS makes; send-page makes it again. */
  url: string;
  method: 'GET' | 'POST';
  body?: URLSearchParams;
  /** A page the student can open in IS (a GET, unlike the timetable's POST). */
  open: string;
}

export interface IsPageContext {
  studium: string;
  obdobi: string;
  /** IS's person id of the student; only the timetable needs it. */
  userId: string | null;
  /** A subject's folder (dok_server), for `files`. Only ever an IS page of this school. */
  folderUrl?: string;
}

/**
 * The IS page behind each core screen, in Czech. Built at call time: the
 * school's host is installed at runtime (UIS spec §1).
 */
export function isPageRequest(page: IsPageId, c: IsPageContext): IsPageRequest | null {
  const o = schoolOrigin();
  const s = c.studium;
  switch (page) {
    case 'schedule': {
      if (!c.userId) return null;
      const w = scheduleWindow();
      const body = scheduleRequestBody(
        c.userId,
        s,
        c.obdobi,
        getScheduleFormat(w.start),
        getScheduleFormat(w.end),
        'cz',
        'html'
      );
      return {
        url: `${o}/auth/katalog/rozvrhy_view.pl?lang=cz`,
        method: 'POST',
        body,
        // IS's own "Rozvrh" link from the student portal, as IS writes it (the
        // second `?` included): ČZU's moje_studium.pl, research/czu-dump, Oct
        // 2026. `format=html` is the same listing the POST above asks for.
        open: `${o}/auth/katalog/rozvrhy_view.pl?rozvrh_student_obec=1?zobraz=1;format=html;rozvrh_student=${c.userId};lang=cz`,
      };
    }
    case 'exams':
      return get(`${o}/auth/student/terminy_seznam.pl?studium=${s};lang=cz`);
    case 'subjects':
      return get(`${o}/auth/student/list.pl?studium=${s};obdobi=${c.obdobi};lang=cz`);
    case 'studyPlan':
      return get(
        `${o}/auth/studijni/studijni_povinnosti.pl?studium=${s};${STUDY_PLAN_SORT_PARAM};lang=cz`
      );
    case 'files': {
      const url = c.folderUrl;
      if (!url || !url.startsWith(`${o}/`)) return null;
      return get(url);
    }
    case 'portal':
      return get(`${o}/auth/student/moje_studium.pl?studium=${s};lang=cz`);
    case 'identity':
      return get(`${o}/auth/student/studium.pl?studium=${s};lang=cz`);
    case 'odevzdavarny':
      return get(`${o}/auth/student/odevzdavarny.pl?studium=${s};obdobi=${c.obdobi};lang=cz`);
  }
}

function get(url: string): IsPageRequest {
  return { url, method: 'GET', open: url };
}
