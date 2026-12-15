import type { EuInspectionRow } from "../types";

import { aggregateBy, foldIntoOthers } from "@a2zb/lib";
import type { EmployeeInspectionRow } from "../ui/dashboard/tables/ResponsibleEmployeesTable";

import { applyFilters, type Filter } from "@a2zb/features/filtering";

import { getInspectionStatus } from "./status";
import { getTimeBucket, getTimeBuckets } from "@/lib/time-bucket";

// dashboard summary tables (assignments, responsible employees) cap
// themselves to this many rows so they stay a fixed height regardless of
// fleet size — everyone else folds into a single "Others" row. Shared by
// both Dashboard (rendering the tables) and Workspace (computing the same
// cutoff so "others" expands to the exact set of ids the table is standing
// in for) — must stay a single constant, not re-hardcoded per call site.
export const DASHBOARD_TABLE_LIMIT = 4;

// one row per employee responsible for a vehicle, tallying their inspections
// by state. Inspections with no responsible employee are skipped — nobody
// to attribute them to in this table. Capped to `limit` by due count so
// the table stays a fixed height regardless of fleet size — everyone else
// folds into a single "Others" row.
export function aggregateByEmployee(
  rows: EuInspectionRow[],
  limit: number,
  // when given, every id not in this list gets folded into "others" instead
  // of being ranked by due count. Needed because Dashboard aggregates two
  // different datasets (all rows vs. filtered rows) but wants both results
  // to agree on the same top N employees — ranking each dataset
  // independently would let them drift out of sync.
  topIds?: string[],
): EmployeeInspectionRow[] {
  const perEmployee = aggregateBy(
    rows.filter((item) => item.vehicle.employee),
    {
      getKey: (item) => item.vehicle.employee!.id,

      // one counter per Status, so entry[state]++ below always has
      // somewhere to land (same trick as aggregateByTimeBucket)
      create: (item) => ({
        id: item.vehicle.employee!.id,
        name: item.vehicle.employee!.name,
        due: 0,
        approved: 0,
        rejected: 0,
        firstAttempt: 0,
        unresolved: 0,
        unexpectedCase: 0,
      }),

      aggregate: (entry, item) => {
        entry.due++;
        entry[getInspectionStatus(item)]++;
      },
    },
  ).map((entry) => ({
    id: entry.id,
    name: entry.name,
    due: entry.due,
    approved: entry.approved,
    rejected: entry.rejected,
    unresolved: entry.unresolved,
    firstAttempt: entry.firstAttempt,
  }));

  return foldIntoOthers(perEmployee, {
    limit,
    topIds,
    rankBy: "due",
    fieldsToSum: ["due", "approved", "rejected", "unresolved", "firstAttempt"],
    othersFields: (count) => ({ name: `Others (${count})` }),
  }).rows;
}

export type AssignmentInspectionRow = {
  id: string;
  name: string;
  total: number;
  approved: number;
  rejected: number;
  unresolved: number;
  firstAttempt: number;
};

// sentinel id for vehicles with no assignmentId — a bucket like any other
// (see below), never dropped, so the rows are a real partition of `rows`
// and sum to the true total. It ranks alongside real assignments for a
// top-N slot, same as everyone else — if it's small, it folds into
// "others" too, keeping the table's fixed-height guarantee.
const UNASSIGNED_ID = "unassigned";

// one row per assignment, tallying inspections by state — a straight
// partition of the fleet now that a vehicle carries at most one assignment
// (unlike aggregateByEmployee, "no assignment" isn't skipped: it's its own
// "Unassigned" bucket instead, so the rows stay honestly summable to the
// total inspection count).
export function aggregateByAssignment(
  rows: EuInspectionRow[],
  limit: number,
  // see aggregateByEmployee's topIds param — same reasoning.
  topIds?: string[],
): AssignmentInspectionRow[] {
  const perAssignment = aggregateBy(rows, {
    getKey: (item) => item.vehicle.assignmentId ?? UNASSIGNED_ID,

    create: (item) => ({
      id: item.vehicle.assignmentId ?? UNASSIGNED_ID,
      name: item.vehicle.assignment?.name ?? "Unassigned",
      total: 0,
      approved: 0,
      rejected: 0,
      firstAttempt: 0,
      unresolved: 0,
      unexpectedCase: 0,
    }),

    aggregate: (entry, item) => {
      entry.total++;
      entry[getInspectionStatus(item)]++;
    },
  }).map((entry) => ({
    id: entry.id,
    name: entry.name,
    total: entry.total,
    approved: entry.approved,
    rejected: entry.rejected,
    firstAttempt: entry.firstAttempt,
    unresolved: entry.unresolved,
  }));

  return foldIntoOthers(perAssignment, {
    limit,
    topIds,
    rankBy: "total",
    fieldsToSum: [
      "total",
      "approved",
      "rejected",
      "firstAttempt",
      "unresolved",
    ],
    othersFields: (count) => ({ name: `Others (${count})` }),
  }).rows;
}

export type DimensionBreakdown<Row extends { id: string }> = {
  allRows: Row[];
  filteredRows: Row[];
  // every real id folded into the table's "Others" row — needed to expand
  // a click on that row into real predicates (see toggleOthers).
  otherIds: string[];
  selectedIds: string[];
  // "others" itself is never a real predicate id in `filters` — these tell
  // the row's highlight/label whether any/all of the ids it stands in for
  // are currently selected.
  someOtherSelected: boolean;
  allOtherSelected: boolean;
  otherSelectedCount: number;
  // selectedIds, plus "others" when some (but maybe not all) of its ids
  // are selected — what the table's own `selectedIds` prop expects.
  tableSelectedIds: string[];
};

// shared shape behind every dashboard summary table (Assignments,
// Responsible employees): rank by `aggregate`, fold everyone past `limit`
// into "others", and track which real ids that "others" row stands in for.
export function buildDimensionBreakdown<Row extends { id: string }>(
  items: EuInspectionRow[],
  filters: Filter<EuInspectionRow>[],
  filterId: string,
  aggregate: (
    items: EuInspectionRow[],
    limit: number,
    topIds?: string[],
  ) => Row[],
  limit: number,
  getRealIds: (item: EuInspectionRow) => string[],
): DimensionBreakdown<Row> {
  const allRows = aggregate(items, limit);

  const topIds = allRows
    .filter((row) => row.id !== "others")
    .map((row) => row.id);

  const otherIds = [...new Set(items.flatMap(getRealIds))].filter(
    (id) => !topIds.includes(id),
  );

  const filteredRows = aggregate(
    applyFilters(
      items,
      filters.filter((filter) => filter.id !== filterId),
    ),
    limit,
    topIds,
  );

  const selectedIds =
    filters
      .find((filter) => filter.id === filterId)
      ?.predicates.map((p) => p.id) ?? [];

  const otherSelectedCount = otherIds.filter((id) =>
    selectedIds.includes(id),
  ).length;
  const someOtherSelected = otherSelectedCount > 0;
  const allOtherSelected =
    otherIds.length > 0 && otherSelectedCount === otherIds.length;

  return {
    allRows,
    filteredRows,
    otherIds,
    selectedIds,
    someOtherSelected,
    allOtherSelected,
    otherSelectedCount,
    tableSelectedIds: someOtherSelected
      ? [...selectedIds, "others"]
      : selectedIds,
  };
}

function emptyTimeBucketEntry(timeBucket: string) {
  return {
    timeBucket,
    approved: 0,
    rejected: 0,
    firstAttempt: 0,
    unresolved: 0,
    unexpectedCase: 0,
  };
}

export function aggregateByTimeBucket(rows: EuInspectionRow[], start: string) {
  const aggregated = aggregateBy(rows, {
    getKey: (row) => getTimeBucket(row.dueDate, start),

    // one counter per Status, so entry[state]++ below always has
    // somewhere to land
    create: (row) => emptyTimeBucketEntry(getTimeBucket(row.dueDate, start)),

    aggregate: (entry, row) => {
      entry[getInspectionStatus(row)]++;
    },
  });

  // aggregateBy only creates an entry for a bucket that actually occurs —
  // fill in the rest as zero so every bucket always shows on the x-axis.
  return getTimeBuckets(start).map(
    (timeBucket) =>
      aggregated.find((entry) => entry.timeBucket === timeBucket) ??
      emptyTimeBucketEntry(timeBucket),
  );
}
