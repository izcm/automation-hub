import { makeTimeBuckets, parseDay } from "@a2zb/lib";

// 6 buckets of 1 week each
export const {
  windowDays: BUCKET_WINDOW_DAYS,
  getTimeBuckets,
  getTimeBucket,
  isInTimeBucket,
  formatTimeBucket,
} = makeTimeBuckets({
  days: 7,
  count: 6,
  locale: "en-GB",
  openEndLabel: "and beyond",
});

export { parseDay };
