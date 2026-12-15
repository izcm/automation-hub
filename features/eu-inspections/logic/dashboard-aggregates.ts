import { aggregateBy, foldIntoOthers } from "@a2zb/lib";

import { getTimeBucket, getTimeBuckets } from "@/lib/time-bucket";

import type { EuInspectionRow } from "../types";
import type { EmployeeInspectionRow } from "../ui/dashboard/tables/ResponsibleEmployeesTable";
import { getInspectionStatus } from "./status";

// max rows per dashboard table, the rest go into "Others"
export const DASHBOARD_TABLE_LIMIT = 4;

// one row per responsible employee, inspections without one are skipped
export function aggregateByEmployee(
  rows: EuInspectionRow[],
  limit: number,
  // always keep these as the top rows, so they stay the same when filtering
  topIds?: string[],
): { rows: EmployeeInspectionRow[]; otherIds: string[] } {
  const perEmployee = aggregateBy(
    rows.filter((item) => item.vehicle.employee),
    {
      getKey: (item) => item.vehicle.employee!.id,

      create: (item) => ({
        id: item.vehicle.employee!.id,
        name: item.vehicle.employee!.name,
        due: 0,
        approved: 0,
        rejected: 0,
        firstAttempt: 0,
        unresolved: 0,
      }),

      aggregate: (entry, item) => {
        entry.due++;
        entry[getInspectionStatus(item)]++;
      },
    },
  );

  return foldIntoOthers(perEmployee, {
    limit,
    topIds,
    rankBy: "due",
    fieldsToSum: ["due", "approved", "rejected", "unresolved", "firstAttempt"],
    othersFields: (count) => ({ name: `Others (${count})` }),
  });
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

// id of the row for vehicles with no assignment
const UNASSIGNED_ID = "unassigned";

// one row per assignment, vehicles without one go into "Unassigned"
export function aggregateByAssignment(
  rows: EuInspectionRow[],
  limit: number,
  // see aggregateByEmployee
  topIds?: string[],
): { rows: AssignmentInspectionRow[]; otherIds: string[] } {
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
    }),

    aggregate: (entry, item) => {
      entry.total++;
      entry[getInspectionStatus(item)]++;
    },
  });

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
  });
}

export function aggregateByTimeBucket(rows: EuInspectionRow[], start: string) {
  const emptyEntry = (timeBucket: string) => ({
    timeBucket,
    approved: 0,
    rejected: 0,
    firstAttempt: 0,
    unresolved: 0,
  });

  const aggregated = aggregateBy(rows, {
    getKey: (row) => getTimeBucket(row.dueDate, start),
    create: (row) => emptyEntry(getTimeBucket(row.dueDate, start)),

    aggregate: (entry, row) => {
      entry[getInspectionStatus(row)]++;
    },
  });

  // add the empty buckets too, so the x-axis shows all of them
  return getTimeBuckets(start).map(
    (timeBucket) =>
      aggregated.find((entry) => entry.timeBucket === timeBucket) ??
      emptyEntry(timeBucket),
  );
}
