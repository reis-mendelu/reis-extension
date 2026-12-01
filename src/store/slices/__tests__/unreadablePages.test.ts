import { describe, it, expect, beforeEach } from 'vitest';
import { useAppStore } from '../../useAppStore';

describe('unreadablePages', () => {
  beforeEach(() => useAppStore.setState({ unreadablePages: {} }));

  it('a sync sets a page unreadable and a later read clears it', () => {
    useAppStore.getState().applyUnreadable({ exams: true, subjects: false });
    expect(useAppStore.getState().unreadablePages).toEqual({ exams: true, subjects: false });
    useAppStore.getState().applyUnreadable({ exams: false });
    expect(useAppStore.getState().unreadablePages.exams).toBe(false);
  });

  it('a page this run did not fetch keeps what was known', () => {
    useAppStore.getState().applyUnreadable({ exams: true });
    useAppStore.getState().applyUnreadable({ subjects: false });
    expect(useAppStore.getState().unreadablePages.exams).toBe(true);
  });

  it('the stored map at boot never overrides what a sync already reported', () => {
    useAppStore.getState().applyUnreadable({ exams: false });
    useAppStore.getState().seedUnreadable({ exams: true, studyPlan: true });
    expect(useAppStore.getState().unreadablePages).toEqual({ exams: false, studyPlan: true });
  });
});
