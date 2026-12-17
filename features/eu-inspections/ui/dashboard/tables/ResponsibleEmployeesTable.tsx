import {
  getTableRows,
  type DimensionBreakdown,
} from "@a2zb/features/dashboard";
import { Table } from "@a2zb/react";

import { InitialsBadge } from "@/components/molecules";
import { Users } from "@/components/icons";

import type { InspectionCountRow } from "../../../logic/dashboard-aggregates";

import { othersLabel } from "./others-label";

type Props = {
  breakdown: DimensionBreakdown<InspectionCountRow>;
  onRowClick?: (id: string) => void;
  "aria-labelledby"?: string;
};

export function ResponsibleEmployeesTable({
  breakdown,
  onRowClick,
  "aria-labelledby": ariaLabelledBy,
}: Props) {
  // add an icon or the employee's initials in front of the name
  const rows = getTableRows(breakdown, { othersLabel }).map((row) => ({
    ...row,
    label: (
      <div className="flex items-center gap-4">
        {row.id === "others" ? (
          // "Others (N)" isn't a real name — deriving initials from it
          // (e.g. "O(") reads as broken, and even a clean 2-letter result
          // (e.g. "OT") could be mistaken for a real employee's initials.
          // An icon can't be confused with letters either way.
          <div className="flex items-center justify-center rounded-full bg-ground/25 border border-accent/25 size-8">
            <Users size={14} className="text-accent-strong" />
          </div>
        ) : (
          <InitialsBadge size="sm" label={row.label} />
        )}
        {row.label}
      </div>
    ),
  }));

  return (
    <Table
      aria-labelledby={ariaLabelledBy}
      headers={[
        <th key="employee" className="w-2/3">
          Employee
        </th>,
        <th key="total">
          Total
        </th>,
      ]}
      rows={rows}
      createEmpty={() => ({
        total: 0,
        rejected: 0,
        approved: 0,
        unresolved: 0,
        firstAttempt: 0,
      })}
      selectedIds={breakdown.tableSelectedIds}
      getCells={(stats) => [
        <span key="total" className="tabular-nums text-subtle">
          {stats.total}
        </span>,
      ]}
      onRowClick={(row) => onRowClick?.(row.id)}
      className="data-table w-full table-fixed [&_td]:px-2 [&_th]:px-2 [&_td]:truncate"
    />
  );
}
