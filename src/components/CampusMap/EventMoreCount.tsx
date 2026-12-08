/**
 * The "+N" after a day's event emoji, one look on every tree: the phone's
 * Týden (both widths) and the extension's week header. Grey text and nothing
 * else, smaller than the pictures. It was a lime pill, and lime in the
 * calendar means today (Elijah, 8. 12.: "žádná zelená výplň"). /70, not /60:
 * that is the strip's own secondary ink, and at 10px a lighter grey would
 * fall under 4.5:1 on the light page.
 */
export function EventMoreCount({ n, testId }: { n: number; testId?: string }) {
  if (n <= 0) return null;
  return (
    <span
      data-testid={testId}
      className="flex-shrink-0 text-[10px] font-semibold leading-none tabular-nums text-base-content/70"
    >
      +{n}
    </span>
  );
}
