import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { useAppStore } from '../../../../store/useAppStore';
import type { CvicnyTest } from '../../../../api/cvicneTests';

const track = vi.fn();
vi.mock('../../../../api/featureUsage', async (orig) => ({
  ...(await orig<typeof import('../../../../api/featureUsage')>()),
  trackFeatureSignal: (...a: unknown[]) => track(...a),
}));

import { PracticeTestRows } from '../PracticeTestRows';

const URL =
  'https://is.mendelu.cz/auth/elis/student/seznam_osnov.pl?studium=1;obdobi=2;osnova=3;lang=cz';
const test = (over: Partial<CvicnyTest> = {}): CvicnyTest => ({
  courseId: '164062',
  courseNameCs: 'Odborná terminologie v AJ: IS/ICT',
  courseNameEn: 'English Terminology: IS/ICT',
  name: 'Textbook',
  url: URL,
  status: 'accessible',
  ...over,
});

beforeEach(() => {
  track.mockClear();
  useAppStore.setState({ language: 'cz', cvicneTests: [] } as never);
});

/**
 * The extension has shown a subject's practice tests for years; the phone's
 * subject sheet never did, though the phone syncs the same list. Each open
 * test is a row with IS's own name for it, opening IS's page.
 */
describe('PracticeTestRows (phone subject sheet)', () => {
  it("lists the subject's open tests by IS's name, each opening IS", () => {
    useAppStore.setState({
      cvicneTests: [test(), test({ name: 'Zavřený', status: 'inaccessible' })],
    } as never);
    render(<PracticeTestRows subjectId="164062" />);
    const link = screen.getByRole('link', { name: /Textbook/ });
    expect(link).toHaveAttribute('href', URL);
    expect(link).toHaveAttribute('target', '_blank');
    expect(screen.queryByText('Zavřený')).toBeNull();
  });

  it('counts an open, once per tap', () => {
    useAppStore.setState({ cvicneTests: [test()] } as never);
    render(<PracticeTestRows subjectId="164062" />);
    fireEvent.click(screen.getByRole('link', { name: /Textbook/ }));
    expect(track).toHaveBeenCalledWith('practice_test_opened');
  });

  it('renders nothing for a subject without tests', () => {
    useAppStore.setState({ cvicneTests: [test({ courseId: '1' })] } as never);
    const { container } = render(<PracticeTestRows subjectId="164062" />);
    expect(container).toBeEmptyDOMElement();
  });
});
