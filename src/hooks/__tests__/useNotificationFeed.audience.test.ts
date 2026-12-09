import { describe, it, expect, beforeEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useAppStore } from '../../store/useAppStore';
import { overlayWrite } from '../../store/overlay/overlayGuard';
import { identityOverlay } from '../../store/overlay/identityOverlay';
import { BUNDLED_SOCIETIES } from '../../data/societies';
import { useNotificationFeed } from '../useNotificationFeed';
import { localTodayIso } from '../../components/CampusMap/eventWindow';

/**
 * Novinky shows the next week of events this student is in the audience for —
 * no follow list (spec 2026-10-08). reIS's own rows stay for everyone.
 */
const today = localTodayIso();
const row = (id: string, associationId: string, subscribersOnly: boolean) => ({
  id,
  associationId,
  subscribersOnly,
  title: id,
  body: id,
  createdAt: today,
  expiresAt: today,
  startsAt: today,
  priority: 'normal' as const,
});

describe('Novinky audience', () => {
  beforeEach(() => {
    // overlayWrite: the identity is guarded while a test leaves a persona set.
    useAppStore.setState(
      overlayWrite({
        societies: BUNDLED_SOCIETIES,
        societyPrefs: {},
        userFaculty: 'PEF',
        userProgramme: 'B-OI',
        isErasmus: false,
        impersonation: null,
        notifications: {
          ...useAppStore.getState().notifications,
          data: [
            row('pub', 'supef', false),
            row('otherFacultyPub', 'au_frrms', false),
            row('mine', 'supef', true),
            row('esn', 'esn', true),
            row('esnPub', 'esn', false),
            row('frrms', 'au_frrms', true),
            row('reisNotice', 'reis', false),
            row('deadline', 'academic_deadline', false),
          ],
        },
      })
    );
  });

  // RE-008: Novinky carries "my societies" only, so ESN's public events reach a
  // Czech student once they add ESN (an event's ⋯), not by default.
  it("shows my faculty's events, public or not, and reIS rows; ESN's once added", () => {
    const { result } = renderHook(() => useNotificationFeed());
    expect(result.current.notifications.map((n) => n.id)).toEqual([
      'pub',
      'mine',
      'reisNotice',
      'deadline',
    ]);
    act(() => useAppStore.setState({ societyPrefs: { esn: 'all' } }));
    expect(
      renderHook(() => useNotificationFeed()).result.current.notifications.map((n) => n.id)
    ).toEqual(['pub', 'mine', 'esn', 'esnPub', 'reisNotice', 'deadline']);
  });

  // The persona's identity is in the store, as createImpersonationSlice puts it.
  it("shows the impersonated student's audience", () => {
    const selection = { faculty: 'FRRMS', shortCode: 'B-METS' };
    useAppStore.setState(
      overlayWrite({
        impersonation: { selection, result: {} } as never,
        ...identityOverlay(selection),
      })
    );
    const { result } = renderHook(() => useNotificationFeed());
    expect(result.current.notifications.map((n) => n.id)).toEqual([
      'otherFacultyPub',
      'frrms',
      'reisNotice',
      'deadline',
    ]);
  });

  // Decision 2026-10-29: an exchange student (IS programme Z-EXC) sees ESN's
  // events and reIS's own rows (`reis` included), nothing from another society.
  it('an exchange student sees ESN only, plus reIS rows', () => {
    useAppStore.setState({ userProgramme: 'Z-EXC' });
    const { result } = renderHook(() => useNotificationFeed());
    expect(result.current.notifications.map((n) => n.id)).toEqual([
      'esn',
      'esnPub',
      'reisNotice',
      'deadline',
    ]);
  });
});
