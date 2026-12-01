const BUCKET_DAYS = 7; // 1 week per bucket
const BUCKET_COUNT = 6; // 6 weeks total

export const BUCKET_WINDOW_DAYS = BUCKET_DAYS * BUCKET_COUNT;

// local midnight of a "YYYY-MM-DD" date, so labels stay on calendar days
export const parseDay = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00`);

// "YYYY-MM-DD" in local time (toISOString would shift a day east of UTC)
const toIsoDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const addDays = (d: Date, days: number) => {
  const result = new Date(d);
  result.setDate(d.getDate() + days);
  return result;
};

const formatBucketDate = (d: Date) =>
  d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });

// a bucket's value is its real date range "from_to" ("from_" for the open
// last one), so checking a date against it never needs the start date.
// bucket 0 = start..+7 days, bucket 1 = +8..+14, … last = +36 and beyond.
export function getTimeBuckets(start: string): string[] {
  const startDay = parseDay(start);
  return Array.from({ length: BUCKET_COUNT }, (_, i) => {
    const from = toIsoDay(
      addDays(startDay, i === 0 ? 0 : i * BUCKET_DAYS + 1),
    );
    const to = toIsoDay(addDays(startDay, (i + 1) * BUCKET_DAYS));
    return i === BUCKET_COUNT - 1 ? `${from}_` : `${from}_${to}`;
  });
}

// ISO dates compare correctly as strings
export function isInTimeBucket(dueDate: string, bucket: string): boolean {
  const [from, to] = bucket.split("_");
  return dueDate >= from! && (!to || dueDate <= to);
}

// the bucket (value) `dueDate` falls in, counting buckets from `start`;
// anything before start clamps into the first (the fetch never returns any)
export function getTimeBucket(dueDate: string, start: string): string {
  const buckets = getTimeBuckets(start);
  return (
    buckets.find((bucket) => isInTimeBucket(dueDate, bucket)) ?? buckets[0]!
  );
}

// "15 Dec–22 Dec" / "20 Jan and beyond"
export function formatTimeBucket(bucket: string): string {
  const [from, to] = bucket.split("_");
  const fromLabel = formatBucketDate(parseDay(from!));
  return to
    ? `${fromLabel}–${formatBucketDate(parseDay(to))}`
    : `${fromLabel} and beyond`;
}
