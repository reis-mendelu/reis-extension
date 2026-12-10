/** "09.12.2026 02:45" → { date: "9. 12.", time: "2:45" } (Czech style, both languages). */
export function splitIsTime(text: string): { date: string; time: string } {
  const m = /^(\d{2})\.(\d{2})\.\d{4}\s+(\d{2}):(\d{2})/.exec(text.trim());
  if (!m) return { date: text, time: '' };
  return { date: `${Number(m[1])}. ${Number(m[2])}.`, time: `${Number(m[3])}:${m[4]}` };
}

/** "5 h 12 min" far out, "0:12:30" in the last hour. */
export function countdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h >= 24) return `${Math.floor(h / 24)} d ${h % 24} h`;
  if (h >= 1) return `${h} h ${m} min`;
  return `0:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

/** An IS-clock instant as Prague's "2:45", like splitIsTime's time. */
export function pragueTime(ms: number): string {
  const parts = new Intl.DateTimeFormat('cs-CZ', {
    timeZone: 'Europe/Prague',
    hour: 'numeric',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(ms));
  const get = (t: string) => parts.find((x) => x.type === t)?.value ?? '';
  return `${Number(get('hour'))}:${get('minute')}`;
}

/** "12 min 30 s" for the last 15 minutes (mockup P2b). */
export function minSec(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)} min ${s % 60} s`;
}

/** An IS-clock instant as Prague's "9. 12.", like splitIsTime's date. */
export function pragueDate(ms: number): string {
  const parts = new Intl.DateTimeFormat('cs-CZ', {
    timeZone: 'Europe/Prague',
    day: 'numeric',
    month: 'numeric',
  }).formatToParts(new Date(ms));
  const get = (t: string) => parts.find((x) => x.type === t)?.value ?? '';
  return `${Number(get('day'))}. ${Number(get('month'))}.`;
}

/** An IS-clock instant as Prague's "2:45:01", for the moment a send finished (P3b). */
export function pragueClock(ms: number): string {
  const parts = new Intl.DateTimeFormat('cs-CZ', {
    timeZone: 'Europe/Prague',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(ms));
  const get = (t: string) => parts.find((x) => x.type === t)?.value ?? '';
  return `${Number(get('hour'))}:${get('minute')}:${get('second')}`;
}
