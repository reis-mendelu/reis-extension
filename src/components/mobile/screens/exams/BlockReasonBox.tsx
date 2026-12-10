import { Lock } from 'lucide-react';
import { useTranslation } from '../../../../hooks/useTranslation';
import type { BlockReason } from '../../../../utils/exams/blockReasons';
import { allTermsLine, longBlockReason } from '../../../../utils/exams/blockReasonText';

/**
 * IS's reason, said once at the top of an opened card whose every term shares
 * it: "Nemáš zápočet. Přihlásit se půjde, až ti ho vyučující zapíše do IS."
 * The rows under it then carry no reason of their own.
 */
export function BlockReasonBox({
  reasons,
  termCount,
}: {
  reasons: BlockReason[];
  termCount: number;
}) {
  const { t, language } = useTranslation();
  return (
    <div data-testid="block-reason-box" className="flex gap-2.5 rounded-xl bg-base-200 px-3 py-2.5">
      <Lock
        size={16}
        aria-hidden="true"
        className="mt-0.5 flex-shrink-0 text-[var(--tone-warning)]"
      />
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm text-base-content">
          {reasons.map((r) => longBlockReason(t, r)).join(' ')}
        </span>
        {termCount > 1 && (
          <span className="text-2sm text-base-content/70">
            {allTermsLine(t, language, termCount)}
          </span>
        )}
      </div>
    </div>
  );
}
