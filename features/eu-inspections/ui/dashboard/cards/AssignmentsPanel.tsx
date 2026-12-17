import { useId } from "react";

import type { DimensionBreakdown } from "@a2zb/features/dashboard";
import { PanelHeader } from "@a2zb/react";

import type { InspectionCountRow } from "../../../logic/dashboard-aggregates";

import { AssignmentsTable } from "../tables/AssignmentsTable";

type Props = {
  breakdown: DimensionBreakdown<InspectionCountRow>;
  relevantColumns: string[];
  onRowClick: (id: string) => void;
};

export function AssignmentsPanel({
  breakdown,
  relevantColumns,
  onRowClick,
}: Props) {
  const headingId = useId();

  return (
    <>
      <PanelHeader
        headingId={headingId}
        heading="Assignments"
        subtitle="Inspections grouped by vehicle assignment."
      />

      <AssignmentsTable
        aria-labelledby={headingId}
        breakdown={breakdown}
        relevantColumns={relevantColumns}
        onRowClick={onRowClick}
      />
    </>
  );
}
