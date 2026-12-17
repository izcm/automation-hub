import { countByGroup, foldIntoOthers, type CountRow } from "@a2zb/lib";

import { getTimeBucket, getTimeBuckets } from "@/lib/time-bucket";

import type { EuInspectionRow } from "../types";
import { getInspectionStatus, STATUSES, type Status } from "./status";

// max rows per dashboard table, the rest go into "Others"
export const DASHBOARD_TABLE_LIMIT = 4;

// one table row: its total, and how many inspections have each status
export type InspectionCountRow = CountRow<{ id: string; name: string }, Status>;

// one row per responsible employee, inspections without one are skipped
export function aggregateByEmployee(
  rows: EuInspectionRow[],
  limit: number,
  // always keep these as the top rows, so they stay the same when filtering
  topIds?: string[],
): { rows: InspectionCountRow[]; otherIds: string[] } {
  const perEmployee = countByGroup(
    rows.filter((item) => item.vehicle.employee),
    {
      getGroup: ({ vehicle }) => ({
        id: vehicle.employee!.id,
        name: vehicle.employee!.name,
      }),
      getValue: getInspectionStatus,
      values: STATUSES,
    },
  );

  return foldIntoOthers(perEmployee, {
    limit,
    topIds,
    rankBy: "total",
    fieldsToSum: ["total", ...STATUSES],
    othersFields: (count) => ({ name: `Others (${count})` }),
  });
}

// one row per assignment, vehicles without one go into "Unassigned"
export function aggregateByAssignment(
  rows: EuInspectionRow[],
  limit: number,
  // see aggregateByEmployee
  topIds?: string[],
): { rows: InspectionCountRow[]; otherIds: string[] } {
  const perAssignment = countByGroup(rows, {
    getGroup: ({ vehicle }) => ({
      id: vehicle.assignmentId ?? "unassigned",
      name: vehicle.assignment?.name ?? "Unassigned",
    }),
    getValue: getInspectionStatus,
    values: STATUSES,
  });

  return foldIntoOthers(perAssignment, {
    limit,
    topIds,
    rankBy: "total",
    fieldsToSum: ["total", ...STATUSES],
    othersFields: (count) => ({ name: `Others (${count})` }),
  });
}

// one row per time bucket, also the empty ones, so the x-axis shows all of them
export function aggregateByTimeBucket(rows: EuInspectionRow[], start: string) {
  return countByGroup(rows, {
    getGroup: (row) => ({ id: getTimeBucket(row.dueDate, start) }),
    getValue: getInspectionStatus,
    values: STATUSES,
    groups: getTimeBuckets(start).map((id) => ({ id })),
  });
}
