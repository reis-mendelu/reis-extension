import { useTranslation } from '../../../hooks/useTranslation';
import type { GroupNeed } from '../../../services/registration/requirements';

const FILL: Record<NonNullable<GroupNeed['tone']>, string> = {
  met: 'bg-success',
  ok: 'bg-success',
  short: 'bg-warning',
  urgent: 'bg-error',
  later: 'bg-base-content/40',
};

/**
 * A credit group's bar (mockup rows 5–7): filled to (done + picked) / minimum
 * in the chip's colour, the picked part lighter. Count groups have none.
 */
export function GroupProgress({ need }: { need: GroupNeed }) {
  const { t } = useTranslation();
  if (need.unit !== 'credits' || !need.min || need.tone === null) return null;
  const pct = (n: number) => `${Math.min(100, (n / need.min!) * 100)}%`;
  const fill = FILL[need.tone];
  return (
    <div className="px-4 pb-2">
      <div
        data-testid="registration-credit-bar"
        className="flex h-2 overflow-hidden rounded-full bg-base-content/10"
        role="presentation"
      >
        <div className={fill} style={{ width: pct(need.done) }} />
        <div
          className={`${fill} opacity-50`}
          style={{ width: pct(Math.min(need.picked, Math.max(0, need.min - need.done))) }}
        />
      </div>
      <p className="mt-1 text-xs text-base-content/70">
        {need.picked > 0
          ? t('registration.creditsDonePicked', {
              done: need.done,
              min: need.min,
              picked: need.picked,
            })
          : t('registration.creditsDone', { done: need.done, min: need.min })}
      </p>
    </div>
  );
}
