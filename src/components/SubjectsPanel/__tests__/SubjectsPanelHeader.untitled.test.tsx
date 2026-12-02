import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { StudyPlan } from '@/types/studyPlan';
import { UNTITLED_PLAN } from '@/api/studyPlanHeading';
import { useAppStore } from '@/store/useAppStore';

vi.mock('@/hooks/useUserParams', () => ({ useUserParams: () => ({ params: { studium: '1' } }) }));

import { SubjectsPanelHeader } from '../SubjectsPanelHeader';

const plan = (title: string): StudyPlan => ({
  title,
  isFulfilled: false,
  creditsAcquired: 65,
  creditsRequired: 180,
  blocks: [],
});

const renderHeader = (title: string) =>
  render(<SubjectsPanelHeader creditsAcquired={65} creditsRequired={180} plan={plan(title)} />);

// ČZU and VŠE print no "B-OI - ZS 2025/2026" heading, so the parser falls back
// to an English literal, which the Czech UI showed as the card's title.
// The real cs.json/en.json: a key would pass with a missing translation.
describe('the study plan card title', () => {
  beforeEach(() => useAppStore.setState({ language: 'cz' } as never));

  it('names the plan in the UI language when IS gave it no heading', () => {
    renderHeader(UNTITLED_PLAN);
    expect(screen.getByRole('heading').textContent).toBe('Studijní plán');
  });

  it('names it in English in the English UI', () => {
    useAppStore.setState({ language: 'en' } as never);
    renderHeader(UNTITLED_PLAN);
    // en.json's subjects.studyPlan is the same words as the parser's stand-in.
    expect(screen.getByRole('heading').textContent).toBe('Study Plan');
  });

  it("keeps IS's own heading when there is one", () => {
    renderHeader('B-OI prez - ZS 2025/2026');
    expect(screen.getByRole('heading').textContent).toBe('B-OI prez - ZS 2025/2026');
  });
});
