const TIME_RANGE = /(\d{1,2}:\d{2}\s*[-–]\s*\d{1,2}:\d{2})/;

/**
 * Opening-hours lines, one per row, as SKM or a reIS admin wrote them. A time
 * range stays whole: "10:30 - 14:30" broke after the dash.
 */
export function HoursLines({ lines, className }: { lines: string[]; className?: string }) {
  return (
    <ul className={className}>
      {lines.map((line) => (
        <li key={line} className="break-words">
          {line.split(TIME_RANGE).map((part, i) =>
            i % 2 ? (
              <span key={i} className="whitespace-nowrap">
                {part}
              </span>
            ) : (
              part
            )
          )}
        </li>
      ))}
    </ul>
  );
}
