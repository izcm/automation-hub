import { BUCKET_WINDOW_DAYS } from "@/lib/time-bucket";

// to: null = no end date
export type DateRange = { from: string; to: string | null };

const iso = (d: Date) => d.toISOString().slice(0, 10);

export function defaultDateRange(today = new Date()): DateRange {
  const to = new Date(today);
  to.setDate(today.getDate() + BUCKET_WINDOW_DAYS);
  return { from: iso(today), to: iso(to) };
}

// default span stays out of the URL so bookmarks keep rolling with today
export const isDefaultDateRange = (range: DateRange) => {
  const defaults = defaultDateRange();
  return range.from === defaults.from && range.to === defaults.to;
};
