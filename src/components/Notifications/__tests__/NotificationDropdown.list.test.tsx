import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { novinkyOf } from './novinkyProp';
import { NotificationDropdown } from '../NotificationDropdown';
import { useAppStore } from '../../../store/useAppStore';
import type { DeadlineAlert } from '../../../hooks/useDeadlineAlerts';

const POINTS: DeadlineAlert = {
  id: 'zaznamnik-EBC-PS-a=9',
  type: 'zaznamnik-points',
  title: 'Počítačové sítě',
  body: 'Test 1: 9',
  courseCode: 'EBC-PS',
};

const MY_EXAM: DeadlineAlert = {
  id: 'exam-mine-1',
  type: 'exam-registered',
  title: 'Vývoj webových aplikací',
  body: 'Obhajoba práce · Q05 (ČP)',
  deadline: new Date(2026, 11, 7, 11, 0),
  hoursUntil: 40,
};

/**
 * The extension's bell is the phone's Novinky list (NovinkyList): one list,
 * newest first, no section headings, unread rows bold with a dot.
 */
describe('extension bell: one list', () => {
  beforeEach(() =>
    useAppStore.setState({ language: 'cz', now: new Date(2026, 11, 6, 9, 0) } as never)
  );

  it('has no section headings, and their own exam says when on the right', () => {
    render(
      <NotificationDropdown
        novinky={novinkyOf({ alerts: [POINTS, MY_EXAM] })}
        dropdownRef={createRef()}
        onClose={vi.fn()}
        onShowMap={vi.fn()}
      />
    );
    expect(screen.queryByText('Záznamník')).not.toBeInTheDocument();
    expect(screen.queryByText('Blížící se termíny')).not.toBeInTheDocument();
    expect(screen.queryByText('Od spolků')).not.toBeInTheDocument();
    // Their own exam: section and room, and when — "Zítra", not a countdown.
    expect(screen.getByText(/Obhajoba práce · Q05 \(ČP\)/)).toBeInTheDocument();
    expect(screen.getByText('Zítra · 11:00')).toBeInTheDocument();
  });

  it('marks unread rows bold with a dot, and read ones plain', () => {
    const novinky = novinkyOf({ alerts: [POINTS, MY_EXAM] });
    novinky.isUnread = (it) => it.key === 'a:' + POINTS.id;
    const { container } = render(
      <NotificationDropdown
        novinky={novinky}
        dropdownRef={createRef()}
        onClose={vi.fn()}
        onShowMap={vi.fn()}
      />
    );
    const rows = container.querySelectorAll('li');
    expect(rows).toHaveLength(2);
    expect(screen.getByText('Počítačové sítě')).toHaveClass('font-bold');
    expect(screen.getByText('Vývoj webových aplikací')).toHaveClass('font-normal');
    expect(container.querySelectorAll('li[data-unread]')).toHaveLength(1);
  });

  it('opening the list reads it', () => {
    const novinky = novinkyOf({ alerts: [POINTS] });
    render(
      <NotificationDropdown
        novinky={novinky}
        dropdownRef={createRef()}
        onClose={vi.fn()}
        onShowMap={vi.fn()}
      />
    );
    expect(novinky.markAllRead).toHaveBeenCalledWith(novinky.items);
  });
});
