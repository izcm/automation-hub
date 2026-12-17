import { ReactNode } from "react";

import {
  getTableRows,
  type DimensionBreakdown,
} from "@a2zb/features/dashboard";
import { cn, Table } from "@a2zb/react";

import type { InspectionCountRow } from "../../../logic/dashboard-aggregates";

import { othersLabel } from "./others-label";

type Props = {
  breakdown: DimensionBreakdown<InspectionCountRow>;
  relevantColumns?: string[];
  onRowClick?: (id: string) => void;
  "aria-labelledby"?: string;
};

export function AssignmentsTable({
  breakdown,
  relevantColumns,
  onRowClick,
  "aria-labelledby": ariaLabelledBy,
}: Props) {
  return (
    <Table
      aria-labelledby={ariaLabelledBy}
      relevantColumns={relevantColumns}
      headers={[
        <th key="assignment" className="w-1/3">
          Assignment
        </th>,
        <th key="total" className="truncate">
          Total
        </th>,
        <th key="firstAttempt" className="truncate">
          First attempt
        </th>,
        <th key="rejected">
          Rejected
        </th>,
        <th key="unresolved" className="truncate">
          Unresolved
        </th>,
      ]}
      rows={getTableRows(breakdown, { othersLabel })}
      createEmpty={() => ({
        total: 0,
        approved: 0,
        rejected: 0,
        unresolved: 0,
        firstAttempt: 0,
      })}
      selectedIds={breakdown.tableSelectedIds}
      getCells={(stats, isRelevant) => {
        const cell = (keys: string | string[], content: ReactNode) =>
          isRelevant(keys) ? content : <span className="text-subtle">–</span>;

        return [
          <span key="total" className="tabular-nums text-subtle">
            {stats.total}
          </span>,

          <span
            key="firstAttempt"
            className={cn(
              "tabular-nums",
              stats.firstAttempt === 0 ? "text-subtle" : "text-advisory",
            )}
          >
            {cell("firstAttempt", stats.firstAttempt)}
          </span>,

          <span
            key="rejected"
            className={cn(
              "tabular-nums",
              stats.rejected === 0 ? "text-subtle" : "text-critical",
            )}
          >
            {cell("rejected", stats.rejected)}
          </span>,

          <span
            key="unresolved"
            className={cn(
              "tabular-nums",
              stats.unresolved === 0 ? "text-subtle" : "text-caution",
            )}
          >
            {cell("unresolved", stats.unresolved)}
          </span>,
        ];
      }}
      onRowClick={(row) => onRowClick?.(row.id)}
      className="data-table w-full table-fixed [&_td]:px-2 [&_th]:px-2 [&_td]:truncate"
    />
  );
}
