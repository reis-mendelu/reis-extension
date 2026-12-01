import { describe, it, expect } from 'vitest';
import { reportPage } from '../reportPage';
import type { AppState } from '../../../store/types';

const state = (s: Partial<AppState>) =>
  ({
    reportPrefill: null,
    mobileTab: 'calendar',
    lastNonProfileTab: 'calendar',
    unreadablePages: {},
    ...s,
  }) as AppState;

describe('reportPage', () => {
  it('the entry point names the page first', () => {
    expect(reportPage(state({ reportPrefill: { title: 't', page: 'exams' } }), false)).toBe(
      'exams'
    );
  });

  it('on the phone, the page behind the tab the student came from', () => {
    expect(reportPage(state({ mobileTab: 'profile', lastNonProfileTab: 'subjects' }), true)).toBe(
      'subjects'
    );
    expect(reportPage(state({ mobileTab: 'calendar' }), true)).toBe('schedule');
  });

  it('otherwise a page reIS could not read, or none at all', () => {
    expect(reportPage(state({ unreadablePages: { studyPlan: true } }), false)).toBe('studyPlan');
    expect(reportPage(state({}), false)).toBeNull();
  });
});
