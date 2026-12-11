import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { createRef } from 'react';
import { novinkyOf } from './novinkyProp';
import { NotificationDropdown } from '../NotificationDropdown';
import { useAppStore } from '../../../store/useAppStore';
import type { DeadlineAlert } from '../../../hooks/useDeadlineAlerts';

const NEW_BOX: DeadlineAlert = {
  id: 'odev-new-9001',
  type: 'assignment-new',
  title: 'Matematika',
  body: 'Build MATLAB Proficiency',
  deadline: new Date(2026, 11, 20, 23, 59),
  courseCode: 'EBC-MAT',
  courseId: '164074',
};

describe('extension bell: new odevzdávárna', () => {
  beforeEach(() => useAppStore.setState({ language: 'cz' } as never));

  it('the row names it, closes the dropdown and opens the subject', () => {
    const onClose = vi.fn();
    const onOpenSubject = vi.fn();
    render(
      <NotificationDropdown
        novinky={novinkyOf({ notifications: [], alerts: [NEW_BOX], markVisible: vi.fn() })}
        dropdownRef={createRef()}
        onClose={onClose}
        onShowMap={vi.fn()}
        onOpenSubject={onOpenSubject}
      />
    );
    // "Nová" leads the box's name and the date takes the meta column; a
    // screen reader hears the full kind once, not "Nová" twice.
    const row = screen.getByRole('button', { name: /Matematika/ });
    expect(row).toHaveTextContent('Nová · Build MATLAB Proficiency');
    expect(row).toHaveAccessibleName(/Nová odevzdávárna: Build MATLAB Proficiency/);
    expect(screen.getByText(/^do 20\. ?12\.$/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Matematika/ }));
    expect(onClose).toHaveBeenCalled();
    expect(onOpenSubject).toHaveBeenCalledWith(NEW_BOX);
  });

  it('a box with no date says when it arrived, and "Nová" once on screen', () => {
    render(
      <NotificationDropdown
        novinky={novinkyOf({
          notifications: [],
          alerts: [{ ...NEW_BOX, deadline: undefined }],
          markVisible: vi.fn(),
        })}
        dropdownRef={createRef()}
        onClose={vi.fn()}
        onShowMap={vi.fn()}
        onOpenSubject={vi.fn()}
      />
    );
    const row = screen.getByRole('button', { name: /Matematika/ });
    expect(row.textContent?.match(/Nová/g)).toHaveLength(2); // sr-only kind + the lead
    expect(row).toHaveTextContent(/\d+ min/);
    expect(row).not.toHaveTextContent(
      /odevzdávárnaNová odevzdávárna|Proficiency.*Nová odevzdávárna/
    );
  });
});
