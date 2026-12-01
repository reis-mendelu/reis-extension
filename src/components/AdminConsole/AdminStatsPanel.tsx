import { useAppStore } from '../../store/useAppStore';
import { useTranslation } from '../../hooks/useTranslation';
import { StatsBars } from './StatsBars';
import { DailyActivityChart } from './DailyActivityChart';
import { DayDetail } from './DayDetail';
import { FeatureSignals } from './FeatureSignals';
import { SchoolStatsCard } from './SchoolStatsCard';

/**
 * Counts of DEVICES, never people — the note under the tiles says so, and the
 * wording is load-bearing rather than decorative: one student on a phone and a
 * laptop is two, and reIS has no way to know otherwise without identifying the
 * student, which it will not do.
 *
 * Design and the excluded-history reasoning:
 * docs/superpowers/specs/2026-09-15-admin-usage-stats-design.md
 */
export function AdminStatsPanel({ onReload }: { onReload?: () => void } = {}) {
  const { t } = useTranslation();
  const stats = useAppStore((s) => s.adminStats);
  const loading = useAppStore((s) => s.adminStatsLoading);
  const selectedDay = useAppStore((s) => s.adminStatsDay);
  // ↻ is the whole page's refresh: the desktop console passes its own, which
  // also reloads the installs card above this panel.
  const loadAdminStats = useAppStore((s) => s.loadAdminStats);
  const reload = onReload ?? (() => void loadAdminStats());
  const pickDay = useAppStore((s) => s.selectAdminStatsDay);
  const retention = useAppStore((s) => s.adminRetention);
  const programmes = useAppStore((s) => s.adminProgrammes);
  // 'PEF ?' = faculty known, programme not sent (older build) or not parsed.
  const programmeLabel = (k: string) =>
    k.endsWith(' ?') ? t('admin.stats.programmeUnknown', { faculty: k.slice(0, -2) }) : k;
  const label = (k: string) => (k === 'unknown' ? t('admin.stats.unknown') : k);
  const today = stats?.daily.at(-1) ?? null;

  // The usage numbers and the feature signals come from DIFFERENT RPCs, so
  // neither may gate the other: an early return here used to hide the feature
  // block whenever `usage_stats` failed, even though `feature_stats` had
  // answered. The usage half degrades on its own below, and `FeatureSignals`
  // renders nothing until its own read lands.
  //
  // --color-warning-content is now #111827 in both themes (index.css),
  // 8.26:1 on --color-warning — the DaisyUI alert-warning fill already
  // carries readable text, no override needed.
  // Its own block, so it wraps under the three totals on a phone rather than
  // pushing a fourth tile off a 320px screen. From its own RPC: absent until
  // that read lands, and shown even when the usage read failed.
  const lossTile = retention && retention.regularsEver > 0 && (
    <div className="stats self-start shadow-sm">
      <div className="stat p-3" title={t('admin.stats.goneQuietHint')}>
        <div className="stat-title text-xs">{t('admin.stats.goneQuiet')}</div>
        <div className="stat-value text-2xl">
          {Math.round((retention.goneQuiet / retention.regularsEver) * 100)} %
        </div>
        <div className="stat-desc text-xs">{t('admin.stats.goneQuietDesc')}</div>
        {/* The full definition, reinstall caveat included: `title` alone
            reaches neither screen readers nor touch. */}
        <span className="sr-only">{t('admin.stats.goneQuietHint')}</span>
      </div>
    </div>
  );

  const usage = !stats ? (
    <>
      {lossTile}
      {loading ? (
        <span className="loading loading-dots loading-sm m-4" />
      ) : (
        <div className="alert alert-warning m-2 text-sm">{t('admin.stats.loadFailed')}</div>
      )}
    </>
  ) : (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <div className="stats stats-horizontal shadow-sm">
            {(
              [
                ['today', stats.today],
                ['d7', stats.d7],
                ['d30', stats.d30],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="stat p-3">
                <div className="stat-title text-xs">{t(`admin.stats.${k}`)}</div>
                <div className="stat-value text-2xl">{v}</div>
                {/* "86 today" says nothing about whether reIS is being discovered
                  or actually kept, which is the question the redesign exists to
                  answer. The RPC's date spine always ends on today, so the last
                  daily row is today's — but an empty window must not crash the
                  tile. */}
                {k === 'today' && today && (
                  <div className="stat-desc text-xs">
                    {/* "label: n", not "n label": Czech declines the label by
                        the count (2 stávající, 65 stávajících), and this form
                        is correct for every number. */}
                    {t('admin.stats.new')}: {today.newDevices} · {t('admin.stats.returning')}:{' '}
                    {today.returningDevices}
                  </div>
                )}
              </div>
            ))}
          </div>
          {lossTile}
        </div>
        <span className="text-xs opacity-60">{t('admin.stats.epochNote')}</span>
      </div>
      <p className="text-xs opacity-70">{t('admin.stats.devicesNote')}</p>

      <section>
        <h4 className="mb-1 text-sm font-semibold">{t('admin.stats.daily')}</h4>
        <DailyActivityChart
          daily={stats.daily}
          selectedDay={selectedDay}
          onPick={(d) => void pickDay(d)}
        />
      </section>

      {stats.day && <DayDetail detail={stats.day} />}

      <div className="grid gap-4 sm:grid-cols-2">
        <section>
          <h4 className="mb-1 text-sm font-semibold">{t('admin.stats.byPlatform')}</h4>
          <StatsBars groups={stats.byPlatform} labelFor={label} under5={t('admin.stats.under5')} />
        </section>
        <section>
          <h4 className="mb-1 text-sm font-semibold">{t('admin.stats.byFaculty')}</h4>
          <StatsBars groups={stats.byFaculty} labelFor={label} under5={t('admin.stats.under5')} />
        </section>
      </div>
    </>
  );

  return (
    <div className="flex flex-col gap-4 p-3">
      {usage}
      {/* Outside the usage branch: a failed read is when a retry is needed. */}
      <button
        type="button"
        className="btn btn-ghost btn-xs self-end"
        aria-label={t('common.refresh')}
        onClick={reload}
        disabled={loading}
      >
        ↻
      </button>
      {/* Its own RPC too: renders nothing until `school_stats` answers. */}
      <SchoolStatsCard />
      {/* Its own RPC like the feature signals below, so outside the usage
          branch: it survives a failed usage read. */}
      {programmes && programmes.length > 0 && (
        <section>
          <h4 className="mb-1 text-sm font-semibold">{t('admin.stats.byProgramme')}</h4>
          <StatsBars
            groups={programmes}
            labelFor={programmeLabel}
            under5={t('admin.stats.under5')}
          />
        </section>
      )}
      {/* Outside the usage branch on purpose: loaded by the same
          `loadAdminStats` action but from its own RPC, so it survives a failed
          usage read and renders nothing until its own answer arrives. */}
      <FeatureSignals />
    </div>
  );
}
