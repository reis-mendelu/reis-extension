import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { StudyPlan } from '@/types/studyPlan';
import { UNTITLED_PLAN } from '@/api/studyPlanHeading';

vi.mock('@/hooks/useTranslation', () => ({
  useTranslation: () => ({ t: (k: string) => k, language: 'cz' }),
}));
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
describe('the study plan card title', () => {
  it('names the plan in the UI language when IS gave it no heading', () => {
    renderHeader(UNTITLED_PLAN);
    expect(screen.getByRole('heading').textContent).toBe('subjects.studyPlan');
  });

  it("keeps IS's own heading when there is one", () => {
    renderHeader('B-OI prez - ZS 2025/2026');
    expect(screen.getByRole('heading').textContent).toBe('B-OI prez - ZS 2025/2026');
  });
});
