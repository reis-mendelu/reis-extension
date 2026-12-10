import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { useAppStore } from '../../../../store/useAppStore';
import { initialRegistrationState } from '../../../../store/slices/registration/registrationTypes';
import { RegistrationSubjectRow } from '../RegistrationSubjectRow';
import type { RegSubject } from '../../../../api/registration/types';

vi.mock('../../../../services/storage', () => ({
  IndexedDBService: { get: vi.fn(async () => null), set: vi.fn(async () => undefined) },
}));

const subject = (over: Partial<RegSubject> = {}): RegSubject => ({
  subjectId: '167307',
  addValue: '167307:5',
  code: 'EBC-FJP',
  name: 'Formální jazyky a překladače',
  faculty: 'PEF',
  credits: 5,
  language: 'cz',
  place: 'Brno',
  ...over,
});

beforeEach(() => {
  useAppStore.setState({
    language: 'cz',
    registration: { ...initialRegistrationState, studium: '100001' },
  } as never);
});

/**
 * registrace.pl says where a subject is taught and in which language; reIS
 * dropped both, so a Lednice-only or English-taught subject looked like any
 * other. A row now carries IS's place when it is not Brno, and its language
 * when it is not Czech. The usual row (Brno, cz) is unchanged.
 */
describe('Registrace row: place and language from IS', () => {
  it('shows a place other than Brno, as IS writes it', () => {
    render(<RegistrationSubjectRow subject={subject({ place: 'Lednice' })} />);
    expect(screen.getByTestId('registration-place')).toHaveTextContent('Lednice');
  });

  it('says English for "eng"', () => {
    render(<RegistrationSubjectRow subject={subject({ language: 'eng' })} />);
    expect(screen.getByTestId('registration-language')).toHaveTextContent('V angličtině');
  });

  it('shows an unknown language code as IS writes it', () => {
    render(<RegistrationSubjectRow subject={subject({ language: 'de' })} />);
    expect(screen.getByTestId('registration-language')).toHaveTextContent('de');
  });

  it('adds nothing to a Brno, Czech-taught row, or one IS gave neither for', () => {
    render(<RegistrationSubjectRow subject={subject()} />);
    render(<RegistrationSubjectRow subject={subject({ language: null, place: undefined })} />);
    expect(screen.queryByTestId('registration-place')).toBeNull();
    expect(screen.queryByTestId('registration-language')).toBeNull();
  });
});
