/** "1/2" in a ring that fills with have/min (mockup P1a's path node, P1b's summary). */
export function ProgressRing({ have, min, big }: { have: number; min: number; big?: boolean }) {
  const size = big ? 64 : 40;
  const r = size / 2 - 3;
  const c = 2 * Math.PI * r;
  const part = min > 0 ? Math.min(1, have / min) : 0;
  return (
    <span
      className={`relative flex flex-shrink-0 items-center justify-center ${big ? 'size-16' : 'size-10'}`}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={4}
          className="stroke-base-content/15"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={4}
          strokeLinecap="round"
          strokeDasharray={`${part * c} ${c}`}
          className="stroke-primary"
        />
      </svg>
      <span className={`absolute font-semibold text-base-content ${big ? 'text-lg' : 'text-xs'}`}>
        {have}/{min}
      </span>
    </span>
  );
}
