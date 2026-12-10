import { afterEach, describe, expect, it, vi } from 'vitest';
import { useAppStore } from '../../useAppStore';
import { initialRegistrationState } from '../registration/registrationTypes';
import type { RegSubject } from '../../../api/registration/types';

vi.mock('../../../services/storage', () => ({
  IndexedDBService: { get: vi.fn(async () => null), set: vi.fn(async () => undefined) },
}));

const hit = { code: 'KRAR1', faculty: 'ZF' } as RegSubject;
const io = useAppStore.getState().registrationIo;

afterEach(() =>
  useAppStore.setState({ registrationIo: io, registration: initialRegistrationState })
);

describe('searchRegistrationSubjects', () => {
  it('a query under two letters is no query: no hits, nothing loading', () => {
    useAppStore.setState({
      registration: {
        ...initialRegistrationState,
        searchQuery: 'kraj',
        searchResults: [hit],
        searchLoading: true,
      },
    });
    void useAppStore.getState().searchRegistrationSubjects('k');
    const r = useAppStore.getState().registration;
    expect([r.searchQuery, r.searchResults, r.searchLoading]).toEqual(['', null, false]);
  });

  it('drops an answer that comes after the field was cleared', async () => {
    let answer: (r: RegSubject[]) => void = () => undefined;
    useAppStore.setState({
      registrationIo: {
        ...io,
        search: () =>
          new Promise(
            (res) =>
              (answer = (results) =>
                res({ results, page: { windows: [], arch: [], messages: [], predaneObdobi: '' } }))
          ),
      },
    });
    const pending = useAppStore.getState().searchRegistrationSubjects('kraj');
    void useAppStore.getState().searchRegistrationSubjects('');
    answer([hit]);
    await pending;
    expect(useAppStore.getState().registration.searchResults).toBeNull();
  });
});

describe('openRegistrationAdd', () => {
  it('opens with an empty search, as its field is', () => {
    useAppStore.setState({
      registration: {
        ...initialRegistrationState,
        plan: { semester: 4, groups: [], subPlans: [] },
        searchQuery: 'kraj',
        searchResults: [hit],
      },
    });
    useAppStore.getState().openRegistrationAdd();
    const r = useAppStore.getState().registration;
    expect([r.searchQuery, r.searchResults, r.searchLoading]).toEqual(['', null, false]);
  });
});
