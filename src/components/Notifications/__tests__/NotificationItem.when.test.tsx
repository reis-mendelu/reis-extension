import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { NotificationItem } from '../NotificationItem';
import { useAppStore } from '../../../store/useAppStore';
import type { SpolekNotification } from '../../../services/spolky/types';

// Saturday 5. 12. 2026.
const NOW = new Date(2026, 11, 5, 12, 0, 0);

const event = (over: Partial<SpolekNotification>): SpolekNotification => ({
  id: 'e1',
  associationId: 'esn',
  title: 'Workshop EY',
  body: 'Workshop EY',
  createdAt: '2026-12-01T00:00:00Z',
  expiresAt: '2026-12-09',
  startsAt: '2026-12-09',
  priority: 'normal',
  ...over,
});

describe('NotificationItem: when and where', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    useAppStore.setState({ language: 'cz', now: NOW } as never);
  });
  afterEach(() => vi.useRealTimers());

  it('second line says the day, date, time and place (m1)', () => {
    render(
      <NotificationItem
        notification={event({ time: '17:00', location: 'Orlí 36', venueKind: 'offcampus' })}
        arrivedAt={NOW.getTime() - 3 * 86_400_000}
        unread={false}
        onClick={vi.fn()}
      />
    );
    // One muted line: when, then where (the simpler row, 10 Dec 2026).
    expect(screen.getByText('St 9. 12. · od 17:00 · Orlí 36')).toBeInTheDocument();
  });

  // The right side is when the post arrived, as every Novinky row's is: the
  // line under the title already says when the event is.
  it('the right side says when the post arrived', () => {
    render(
      <NotificationItem
        notification={event({ time: '17:00' })}
        arrivedAt={NOW.getTime() - 3 * 86_400_000}
        unread={false}
        onClick={vi.fn()}
      />
    );
    expect(screen.getByText('3 d')).toBeInTheDocument();
  });

  it('without a time it shows the date only', () => {
    render(
      <NotificationItem
        notification={event({})}
        arrivedAt={NOW.getTime() - 3 * 86_400_000}
        unread={false}
        onClick={vi.fn()}
      />
    );
    expect(screen.getByText('St 9. 12.')).toBeInTheDocument();
  });

  it('a place not announced yet is left out, not shown as a blank', () => {
    render(
      <NotificationItem
        notification={event({ time: '17:00', location: 'Brno', venueKind: 'tba' })}
        arrivedAt={NOW.getTime() - 3 * 86_400_000}
        unread={false}
        onClick={vi.fn()}
      />
    );
    expect(screen.getByText('St 9. 12. · od 17:00')).toBeInTheDocument();
  });

  it('a running multi-day event reads as ongoing', () => {
    render(
      <NotificationItem
        notification={event({
          startsAt: '2026-12-01',
          endDate: '2026-12-20',
          expiresAt: '2026-12-20',
        })}
        arrivedAt={NOW.getTime() - 3 * 86_400_000}
        unread={false}
        onClick={vi.fn()}
      />
    );
    expect(screen.getByText('Probíhá · do Ne 20. 12.')).toBeInTheDocument();
    // No countdown beside it: "Probíhá" already says it.
    expect(screen.queryByText('Dnes')).toBeNull();
  });

  // A cache written before startsAt existed, or a reIS row with no event day:
  // the row keeps its old shape (sender, then the expiry date) and does not break.
  it('an old cached row without startsAt still renders', () => {
    const old = event({ startsAt: undefined, expiresAt: '2026-12-09' });
    render(
      <NotificationItem
        notification={old}
        arrivedAt={NOW.getTime() - 3 * 86_400_000}
        unread={false}
        onClick={vi.fn()}
      />
    );
    expect(screen.getByText('Workshop EY')).toBeInTheDocument();
    expect(screen.getByText('ESN MENDELU')).toBeInTheDocument();
  });
});
