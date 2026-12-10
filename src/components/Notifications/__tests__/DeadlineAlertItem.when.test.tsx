import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { useAppStore } from '../../../store/useAppStore';
import { DeadlineAlertItem } from '../DeadlineAlertItem';
import type { DeadlineAlert } from '../../../hooks/useDeadlineAlerts';

// RE-003: the exam row reads like the events in the same list ("Út 8. 12. ·
// 9:00"), capitalised, with the dot. It used to say "út 8. 12. 9:00".
const NOW = new Date(2026, 11, 6, 10, 0).getTime(); // Sunday
const exam = (deadline: Date): DeadlineAlert => ({
  id: 'exam-mine-1',
  type: 'exam-registered',
  title: 'Statistika pro ekonomy',
  body: 'zkouška · Q01',
  deadline,
  hoursUntil: (deadline.getTime() - NOW) / 3_600_000,
});

describe('the exam row says when like the events do', () => {
  beforeEach(() => useAppStore.setState({ language: 'cz', now: new Date(NOW) } as never));

  it('two days out: "Út 8. 12. · 9:00"', () => {
    render(
      <DeadlineAlertItem alert={exam(new Date(2026, 11, 8, 9, 0))} arrivedAt={NOW} unread={false} />
    );
    expect(screen.getByText('Út 8. 12. · 9:00')).toBeInTheDocument();
  });

  it('tomorrow: "Zítra · 11:00"', () => {
    render(
      <DeadlineAlertItem
        alert={exam(new Date(2026, 11, 7, 11, 0))}
        arrivedAt={NOW}
        unread={false}
      />
    );
    expect(screen.getByText('Zítra · 11:00')).toBeInTheDocument();
  });
});
