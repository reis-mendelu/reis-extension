import { useState } from 'react';
import { toast } from 'sonner';
import { useTranslation } from '../../hooks/useTranslation';
import { useAppStore } from '../../store/useAppStore';
import { splitHoursLines } from '../../utils/menzaHours';

/**
 * One place's hours in the console: what SKM's page says now, and the lines the
 * admin shows instead. The box starts as the hours students see (the admin's if
 * set, else SKM's), so fixing one line does not mean retyping the rest.
 */
export function MenzaHoursRow({ outlet }: { outlet: string }) {
  const { t } = useTranslation();
  const scraped = useAppStore((s) => s.menuScrapedHours[outlet]);
  const override = useAppStore((s) => s.menzaHoursOverrides[outlet]);
  const setHours = useAppStore((s) => s.setMenzaHours);
  const [cz, setCz] = useState((override?.cz ?? scraped ?? []).join('\n'));
  const [en, setEn] = useState((override?.en ?? []).join('\n'));
  const [busy, setBusy] = useState(false);

  const czLines = splitHoursLines(cz);
  const enLines = splitHoursLines(en);
  const unchanged =
    !!override &&
    czLines.join('\n') === override.cz.join('\n') &&
    enLines.join('\n') === override.en.join('\n');

  const run = async (hours: { cz: string[]; en: string[] } | null) => {
    setBusy(true);
    const ok = await setHours(outlet, hours);
    setBusy(false);
    if (!ok) return toast.error(t('admin.menzaHours.error'));
    toast.success(t(hours ? 'admin.menzaHours.saved' : 'admin.menzaHours.cleared'));
    if (!hours) {
      setCz((scraped ?? []).join('\n'));
      setEn('');
    }
  };

  return (
    <div
      data-testid={`admin-menza-hours-${outlet}`}
      className="flex flex-col gap-1.5 rounded-xl border border-base-300 bg-base-100 px-3 py-2"
    >
      <div className="flex items-center gap-2">
        <span className="text-sm font-semibold text-base-content">{outlet}</span>
        {override && (
          <span className="badge badge-primary badge-sm">{t('admin.menzaHours.custom')}</span>
        )}
      </div>
      <p className="text-xs text-base-content/70">
        {t('admin.menzaHours.skm')}{' '}
        {scraped && scraped.length > 0 ? scraped.join(' · ') : t('admin.menzaHours.skmNone')}
      </p>
      <label className="flex flex-col gap-0.5 text-xs text-base-content/70">
        {t('admin.menzaHours.cz')}
        <textarea
          className="textarea textarea-bordered w-full text-sm"
          rows={3}
          value={cz}
          onChange={(e) => setCz(e.target.value)}
        />
      </label>
      <label className="flex flex-col gap-0.5 text-xs text-base-content/70">
        {t('admin.menzaHours.en')}
        <textarea
          className="textarea textarea-bordered w-full text-sm"
          rows={3}
          value={en}
          onChange={(e) => setEn(e.target.value)}
        />
      </label>
      <div className="flex gap-2">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={busy || czLines.length === 0 || czLines.length > 6 || unchanged}
          onClick={() => void run({ cz: czLines, en: enLines })}
        >
          {t('admin.menzaHours.save')}
        </button>
        {override && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={busy}
            onClick={() => void run(null)}
          >
            {t('admin.menzaHours.useSkm')}
          </button>
        )}
      </div>
    </div>
  );
}
