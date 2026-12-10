import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { useAppStore } from '../../../../../store/useAppStore';
import { WeekBody } from '../WeekBody';
import type { BlockLesson } from '../../../../../types/calendarTypes';
import { makeLesson } from '../../../../../test/fixtures/lesson';

vi.mock('../../../../../api/featureUsage', () => ({ trackFeatureSignal: vi.fn() }));

/**
 * An empty Týden says so, as Den's empty day does, in the extension's words
 * (Dominik, 10. 12.): a bare grid read as "not loaded yet".
 */
const renderWeek = (lessons: BlockLesson[]) =>
  render(
    <WeekBody
      lessons={lessons}
      selectedIso="2026-12-08"
      lessonDates={new Set(lessons.map((l) => l.date))}
      nowNext={null}
      onRoute={() => {}}
      onSelectDay={() => {}}
      pullSurfaceRef={createRef()}
    />
  );

describe('Týden: an empty week', () => {
  beforeEach(() =>
    useAppStore.setState({
      language: 'cz',
      mapEvents: [],
      teachingWeekData: null,
      hintSeen: { event_tap: true, calendar_event_click: true },
      now: new Date('2026-12-07T09:00:00'),
    } as never)
  );

  it('says there is nothing this week', () => {
    renderWeek([]);
    expect(screen.getByTestId('week-empty').textContent).toBe('Tento týden nic nemáš, pohodička');
  });

  it('says nothing over a week with a lesson', () => {
    renderWeek([makeLesson({ date: '20261209', startTime: '10:00', endTime: '11:30' })]);
    expect(screen.queryByTestId('week-empty')).toBeNull();
  });
});
