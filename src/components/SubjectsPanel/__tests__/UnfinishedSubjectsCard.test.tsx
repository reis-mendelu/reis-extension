import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { useAppStore } from '../../../store/useAppStore';
import { UnfinishedSubjectsCard } from '../UnfinishedSubjectsCard';

// IS's "Neukončené předměty" on Předměty, one card for both trees. It says
// what IS says: the subject, its code and period, and IS's note verbatim.
describe('UnfinishedSubjectsCard', () => {
  beforeEach(() => {
    useAppStore.setState({ language: 'cz', unfinishedSubjects: [] } as never);
  });

  it('renders nothing while IS lists no unfinished subject', () => {
    const { container } = render(<UnfinishedSubjectsCard />);
    expect(container).toBeEmptyDOMElement();
  });

  it("lists each subject with its code, period and IS's note", () => {
    useAppStore.setState({
      unfinishedSubjects: [
        {
          code: 'EBC-XYZ',
          name: 'Ukázkový předmět',
          faculty: 'PEF',
          period: 'LS 2025/2026',
          note: 'Předmět může být zapsán do období LS 2026/2027.',
        },
      ],
    } as never);
    render(<UnfinishedSubjectsCard />);
    const card = screen.getByTestId('unfinished-subjects');
    expect(card).toHaveTextContent('Neukončené předměty');
    expect(card).toHaveTextContent('Ukázkový předmět');
    expect(card).toHaveTextContent('EBC-XYZ · LS 2025/2026');
    expect(card).toHaveTextContent('Předmět může být zapsán do období LS 2026/2027.');
  });
});
