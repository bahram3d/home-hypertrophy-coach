/** All daily records are stored at UTC midnight of the user's local calendar day. */

export function dayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseDayKey(key: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return date;
}

export function dayKeyToDate(key: string): Date {
  return parseDayKey(key) ?? startOfDayUTC(new Date());
}

export function startOfDayUTC(date: Date): Date {
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
}

export function todayUTC(): Date {
  return startOfDayUTC(new Date());
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

export function addDaysToKey(key: string, days: number): string {
  const base = dayKeyToDate(key);
  const next = addDays(base, days);
  return next.toISOString().slice(0, 10);
}

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export function isoWeekday(date: Date): number {
  const d = date.getUTCDay();
  return d === 0 ? 7 : d;
}

export function mondayOfWeek(key: string): string {
  const date = dayKeyToDate(key);
  return addDays(date, -(isoWeekday(date) - 1)).toISOString().slice(0, 10);
}

export function weekdayName(dayOfWeek: number): string {
  return ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][
    Math.max(0, Math.min(6, dayOfWeek - 1))
  ];
}

export function formatDay(key: string | Date, opts: Intl.DateTimeFormatOptions = {}) {
  const date = typeof key === "string" ? dayKeyToDate(key) : key;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
    ...opts,
  }).format(date);
}

export function formatDayShort(key: string | Date) {
  return formatDay(key, { day: "numeric", month: "short" });
}

export function relativeDayLabel(key: string): string {
  const today = dayKey();
  if (key === today) return "Today";
  if (key === addDaysToKey(today, -1)) return "Yesterday";
  if (key === addDaysToKey(today, 1)) return "Tomorrow";
  return formatDayShort(key);
}

/** Human duration between two dates, e.g. "42m". */
export function durationLabel(start: Date, end: Date): string {
  const mins = Math.max(0, Math.round((end.getTime() - start.getTime()) / 60000));
  if (mins < 60) return `${mins}m`;
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

export function currentWeekNumber(startDate: Date, now: Date = new Date()): number {
  // Program start dates arrive from the database at UTC midnight of the local
  // calendar day, so their UTC parts are already the canonical day.
  const start = new Date(
    Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), startDate.getUTCDate()),
  );
  const today = startOfDayUTC(now);
  const diffDays = Math.floor((today.getTime() - start.getTime()) / 86_400_000);
  if (diffDays < 0) return 1;
  return Math.min(12, Math.floor(diffDays / 7) + 1);
}
