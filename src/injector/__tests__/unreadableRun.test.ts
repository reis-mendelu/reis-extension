import { describe, it, expect } from 'vitest';
import { createUnreadableRun } from '../unreadableRun';

describe('createUnreadableRun', () => {
  it('reports nothing when the run fetched nothing', () => {
    expect(createUnreadableRun().message()).toEqual({});
  });

  it('says which pages were unreadable and which were read', () => {
    const run = createUnreadableRun();
    run.onUnreadable('exams')();
    run.read('subjects');
    expect(run.message()).toEqual({ unreadable: { exams: true, subjects: false } });
  });

  it('an unreadable language is not undone by the other one reading', () => {
    const run = createUnreadableRun();
    run.onUnreadable('studyPlan')();
    run.read('studyPlan');
    expect(run.message()).toEqual({ unreadable: { studyPlan: true } });
  });
});
