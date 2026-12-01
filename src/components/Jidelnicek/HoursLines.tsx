import { formatHoursLine } from '../../utils/menzaHours';

const TIME_RANGE = /(\d{1,2}:\d{2}\s*[-–]\s*\d{1,2}:\d{2})/;

/**
 * Opening-hours lines, one per row, written the same way for every canteen
 * (formatHoursLine). A time range stays whole: "10:30–14:30" could break after
 * the dash.
 */
export function HoursLines({ lines, className }: { lines: string[]; className?: string }) {
  return (
    <ul className={className}>
      {lines.map(formatHoursLine).map((line) => (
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
