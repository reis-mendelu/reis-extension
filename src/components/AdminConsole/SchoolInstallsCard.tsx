import { useAppStore } from '../../store/useAppStore';
import { useTranslation } from '../../hooks/useTranslation';
import { SCHOOL_PROFILES, isSchoolId } from '../../utils/schoolProfiles';

const COLUMNS = ['today', 'd7', 'd30'] as const;

/**
 * "Instalace podle školy" (spec 2026-12-01, Q26): installs that opened reIS at
 * each UIS school, today and over 7 and 30 days, from the `school_installs`
 * RPC. The per-school number reIS shows partners. Desktop console only
 * (test/guards/schoolInstallsIsDesktopOnly.test.ts).
 *
 * MENDELU's row uses the same "IS named a student" gate as the tiles below it,
 * so the two agree; other schools never send a faculty, so their rows rest on
 * the app's own gate (no count before IS names a student).
 */
export function SchoolInstallsCard() {
  const { t } = useTranslation();
  const data = useAppStore((s) => s.adminSchoolInstalls);
  const language = useAppStore((s) => s.language);
  if (!data) return null;

  const num = (n: number) =>
    n < 0
      ? (t('admin.installs.under5') as string)
      : n.toLocaleString(language === 'cz' ? 'cs-CZ' : 'en-GB');
  const name = (id: string) => (isSchoolId(id) ? SCHOOL_PROFILES[id].name : id);

  return (
    <section
      aria-labelledby="school-installs-title"
      className="card m-3 mb-0 bg-base-200 shadow-sm"
    >
      <div className="card-body gap-2 p-3">
        <h4 id="school-installs-title" className="text-sm font-semibold">
          {t('admin.installs.title')}
        </h4>
        <table className="table table-sm bg-base-100">
          <thead>
            <tr>
              <th>{t('admin.installs.school')}</th>
              {COLUMNS.map((c) => (
                <th key={c} className="text-right">
                  {t(`admin.installs.${c}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.schools.map((row) => (
              <tr key={row.school}>
                <td>{name(row.school)}</td>
                {COLUMNS.map((c) => (
                  <td key={c} className="text-right tabular-nums">
                    {num(row[c])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-xs opacity-70">{t('admin.installs.note')}</p>
      </div>
    </section>
  );
}
