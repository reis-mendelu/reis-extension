import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import { homeFaculty, ownFacultyFirst } from '../../../services/registration/homeFaculty';
import { RegistrationSubjectRow } from './RegistrationSubjectRow';

/**
 * Přidat's search: IS's registration search on submit, its hits below with the
 * student's own faculty first. Emptying the field clears the hits.
 */
export function RegistrationSearch() {
  const { t } = useTranslation();
  const r = useAppStore((s) => s.registration);
  const search = useAppStore((s) => s.searchRegistrationSubjects);
  const [query, setQuery] = useState('');
  const home = homeFaculty(r);
  const hits = useMemo(
    () => (r.searchResults ? ownFacultyFirst(r.searchResults, home) : null),
    [r.searchResults, home]
  );

  return (
    <>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          void search(query);
        }}
        className="flex flex-shrink-0 items-center gap-2 rounded-2xl border border-base-300 bg-base-100 px-3"
      >
        <Search size={16} className="text-base-content/60" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (e.target.value.trim().length < 2) void search('');
          }}
          placeholder={t('registration.searchPlaceholder')}
          aria-label={t('registration.searchPlaceholder')}
          className="min-h-11 flex-1 bg-transparent text-base text-base-content outline-none"
        />
      </form>
      {r.searchQuery && (
        <section className="flex-shrink-0 overflow-hidden rounded-2xl border border-base-300 bg-base-100">
          {r.searchLoading && (
            <div className="px-4 py-3 text-sm text-base-content/70">
              {t('registration.searching')}
            </div>
          )}
          {!r.searchLoading && hits?.length === 0 && (
            <div className="px-4 py-3 text-sm text-base-content/70">
              {t('registration.searchEmpty')}
            </div>
          )}
          {!r.searchLoading &&
            hits?.map((s, i) => (
              <RegistrationSubjectRow key={s.addValue} subject={s} first={i === 0} />
            ))}
        </section>
      )}
    </>
  );
}
