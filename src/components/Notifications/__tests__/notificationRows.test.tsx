import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { NotificationItem } from '../NotificationItem';
import { DeadlineAlertItem } from '../DeadlineAlertItem';
import { useAppStore } from '../../../store/useAppStore';
import type { SpolekNotification } from '../../../services/spolky';
import type { DeadlineAlert } from '../../../hooks/useDeadlineAlerts';

const notification = {
  id: 'n1',
  associationId: 'esn',
  title: 'ESN Welcome Party v Boro',
  expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
  link: 'https://example.com/party',
} as SpolekNotification;

describe('notification rows', () => {
  beforeEach(() => {
    useAppStore.setState({ language: 'cz', now: new Date() } as never);
  });

  // The rows were two designs in one list: a 40px circle avatar indenting the
  // text to 136px on one, a 16px glyph indenting it to 88px on the other. The
  // avatar carried no information a student could read — every admin row was
  // the same bell — so the source becomes text on the row's own subtitle line,
  // and both kinds line up on one left edge.
  it('names the society that sent the notification', () => {
    render(
      <NotificationItem
        notification={notification}
        arrivedAt={Date.now()}
        unread={false}
        onClick={vi.fn()}
      />
    );
    expect(screen.getByText('ESN MENDELU')).toBeInTheDocument();
  });

  // The only way into an assignment was a 14px icon in the corner — under half
  // the 44px minimum, on the surface most likely to be used one-handed. The
  // row is the target.
  it('makes the whole deadline row open its link', () => {
    const alert: DeadlineAlert = {
      id: 'odev-1',
      type: 'assignment',
      title: 'Algoritmizace',
      body: 'Semestrální projekt',
      hoursUntil: 4,
      link: 'https://is.mendelu.cz/odevzdavarna',
    };
    render(<DeadlineAlertItem alert={alert} arrivedAt={Date.now()} unread={false} />);
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', 'https://is.mendelu.cz/odevzdavarna');
    expect(link).toHaveTextContent('Algoritmizace');
  });
});

describe('deadline row copy', () => {
  // Mid-afternoon, so "2 h ago" is today whenever the suite runs.
  const NOW = new Date(2026, 11, 10, 15, 0);
  beforeEach(() => useAppStore.setState({ language: 'cz', now: NOW } as never));
  const base = { id: 'd1', title: 'Matematika', body: 'Cvičný test 3 – derivace' };

  it('leads the subtitle with the kind when the meta column shows a time', () => {
    render(
      <DeadlineAlertItem
        alert={{ ...base, type: 'assignment', body: 'Semestrální projekt', hoursUntil: 4 }}
        arrivedAt={Date.now()}
        unread={false}
      />
    );
    expect(screen.getByText('Odevzdávárna · Semestrální projekt')).toBeInTheDocument();
  });

  // The right side is when the row arrived ("2 h"), so the kind moves into
  // the line under the title on every row with no date ahead.
  it('leads with the kind and says on the right when the row arrived', () => {
    render(
      <DeadlineAlertItem
        alert={{ ...base, type: 'zaznamnik-points', body: 'Test 1: 9' }}
        arrivedAt={NOW.getTime() - 2 * 3_600_000}
        unread={false}
      />
    );
    expect(screen.getByText('Nové body · Test 1: 9')).toBeInTheDocument();
    expect(screen.getByText('2 h')).toBeInTheDocument();
  });
});
