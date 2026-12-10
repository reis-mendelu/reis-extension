import { useMemo, useState } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import { homeFaculty, ownFacultyFirst } from '../../../services/registration/homeFaculty';
import type { PlanGroup } from '../../../api/registration/types';
import { RegistrationSubjectRow } from './RegistrationSubjectRow';

const card = 'flex-shrink-0 overflow-hidden rounded-2xl border border-base-300 bg-base-100';

function groupName(g: PlanGroup, t: (k: string) => string): string {
  if (g.wholePlan) return t('registration.groupWhole');
  if (g.kind === 'required') return t('registration.groupRequired');
  return t(g.kind === 'elective' ? 'registration.groupElective' : 'registration.groupOptional');
}

/**
 * Navíc's search (mockup P1c): IS's registration search on submit, the
 * student's own faculty in one card, the other faculties folded under it.
 * Emptying the field (or its ×) clears the hits (#870).
 */
export function RegistrationSearch({
  placeholder,
  autoFocus,
}: {
  placeholder?: string;
  autoFocus?: boolean;
}) {
  const { t } = useTranslation();
  const r = useAppStore((s) => s.registration);
  const search = useAppStore((s) => s.searchRegistrationSubjects);
  // The slice's query: Navíc opens empty (openRegistrationAdd clears it).
  const [query, setQuery] = useState(r.searchQuery);
  const [others, setOthers] = useState(false);
  const home = homeFaculty(r);
  const hits = useMemo(
    () => (r.searchResults ? ownFacultyFirst(r.searchResults, home) : null),
    [r.searchResults, home]
  );
  const own = hits?.filter((s) => home !== null && s.faculty === home) ?? [];
  const rest = hits?.filter((s) => home === null || s.faculty !== home) ?? [];
  // With nothing of its own faculty, the others are the answer: open.
  const showRest = others || own.length === 0;
  const groupOf = (code: string) =>
    r.plan?.groups.find((g) => g.subjects.some((s) => s.code === code));
  const note = (code: string) => {
    const g = groupOf(code);
    return g ? t('registration.inGroup', { group: groupName(g, t) }) : null;
  };
  const clear = () => {
    setQuery('');
    void search('');
  };

  return (
    <>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          void search(query);
        }}
        className="flex flex-shrink-0 items-center gap-2 rounded-2xl border-2 border-primary bg-base-100 pl-4 pr-1.5"
      >
        <Search size={18} className="text-base-content/70" aria-hidden />
        <input
          type="search"
          value={query}
          autoFocus={autoFocus}
          onChange={(e) => {
            setQuery(e.target.value);
            if (e.target.value.trim().length < 2) void search('');
          }}
          placeholder={placeholder ?? t('registration.searchPlaceholder')}
          aria-label={placeholder ?? t('registration.searchPlaceholder')}
          className="min-h-12 flex-1 bg-transparent text-base text-base-content outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button
            type="button"
            onClick={clear}
            aria-label={t('registration.searchClear')}
            className="btn btn-circle btn-ghost btn-sm min-h-11 min-w-11 bg-base-200"
          >
            <X size={18} />
          </button>
        )}
      </form>
      {r.searchQuery && (r.searchLoading || hits?.length === 0) && (
        <p className={`${card} px-4 py-3 text-sm text-base-content/70`}>
          {r.searchLoading ? t('registration.searching') : t('registration.searchEmpty')}
        </p>
      )}
      {r.searchQuery && !r.searchLoading && own.length > 0 && (
        <section className={card}>
          <h2 className="flex justify-between px-4 pt-3 text-xs font-semibold uppercase tracking-wide text-base-content/70">
            <span>{t('registration.ownFaculty', { faculty: home ?? '' })}</span>
            <span>{own.length}</span>
          </h2>
          {own.map((s, i) => (
            <RegistrationSubjectRow
              key={s.addValue}
              subject={s}
              first={i === 0}
              note={note(s.code)}
            />
          ))}
        </section>
      )}
      {r.searchQuery && !r.searchLoading && rest.length > 0 && (
        <section className={card}>
          {own.length > 0 && (
            <button
              type="button"
              aria-expanded={showRest}
              onClick={() => setOthers(!others)}
              className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left"
            >
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-base-content">
                  {t('registration.otherFaculties', { count: rest.length })}
                </span>
                {!showRest && (
                  <span className="line-clamp-2 text-sm text-base-content/70">
                    {rest.map((s) => `${s.name}${s.faculty ? ` · ${s.faculty}` : ''}`).join(', ')}
                  </span>
                )}
              </span>
              <ChevronDown
                size={18}
                className={`flex-shrink-0 text-base-content/70 ${showRest ? 'rotate-180' : ''}`}
                aria-hidden
              />
            </button>
          )}
          {showRest &&
            rest.map((s, i) => (
              <RegistrationSubjectRow
                key={s.addValue}
                subject={s}
                first={i === 0 && own.length === 0}
                note={note(s.code)}
              />
            ))}
        </section>
      )}
    </>
  );
}
