import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useAppStore } from '../../store/useAppStore';
import { BUNDLED_SOCIETIES } from '../../data/societies';
import { useVisibleMapEvents } from '../useVisibleMapEvents';
import { MOCK_MAP_EVENTS } from '../../components/CampusMap/__tests__/fixtures/mockMapEvents';
import type { MapEvent } from '../../types/events';

/**
 * The calendar's seam (Den's strip, Týden's emoji, the extension's week
 * header), so one assertion here holds for all of them, on both trees. Since
 * RE-008 it shows "my societies": ESN's public events reach a Czech student
 * once they add ESN, and a society they hid is gone (RE-010).
 */
const at = (societyId: string, subscribersOnly: boolean, id: string): MapEvent => ({
  ...MOCK_MAP_EVENTS[0]!,
  id,
  // Its own title: the same event under two societies is now one (sameOccasion).
  title: id,
  societyId,
  subscribersOnly,
});
const events = [
  at('esn', false, 'esn-public'),
  at('esn', true, 'esn-erasmus'),
  at('supef', false, 'supef-public'),
  at('au_frrms', false, 'frrms-public'),
  at('ey', false, 'ey'),
  at('reis', false, 'reis'),
];
const ids = () => renderHook(() => useVisibleMapEvents()).result.current.map((e) => e.id);

describe('useVisibleMapEvents', () => {
  beforeEach(() => {
    useAppStore.setState({
      mapEvents: events,
      societies: BUNDLED_SOCIETIES,
      userFaculty: 'PEF',
      userProgramme: 'B-OI',
      isErasmus: false,
      impersonation: null,
      societyPrefs: {},
    });
  });

  it('a regular student sees their faculty, their partner and reIS', () => {
    expect(ids()).toEqual(['supef-public', 'ey', 'reis']);
  });

  it('a society they add joins the calendar, restricted events too; one they hide leaves', () => {
    useAppStore.setState({ societyPrefs: { au_frrms: 'calendar', esn: 'all', supef: 'hidden' } });
    expect(ids()).toEqual(['esn-public', 'esn-erasmus', 'frrms-public', 'ey', 'reis']);
  });

  // A faculty society's events follow the faculty, so switching to another
  // study changes the map (reported 2026-11-28).
  it("follows the faculty: an FRRMS student sees AU FRRMS's events and not SU PEF's", () => {
    useAppStore.setState({ userFaculty: 'FRRMS', userProgramme: 'B-ER' });
    expect(ids()).toEqual(['frrms-public', 'reis']);
  });

  it("an exchange student (Z-EXC) sees ESN only, and reIS's own", () => {
    useAppStore.setState({ userProgramme: 'Z-EXC' });
    expect(ids()).toEqual(['esn-public', 'esn-erasmus', 'reis']);
  });

  it('the Erasmus text flag alone adds ESN events and hides nothing', () => {
    useAppStore.setState({ isErasmus: true });
    expect(ids()).toEqual(['esn-public', 'esn-erasmus', 'supef-public', 'ey', 'reis']);
  });
});
