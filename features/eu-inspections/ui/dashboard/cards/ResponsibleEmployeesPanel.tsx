import { useId } from "react";

import type { DimensionBreakdown } from "@a2zb/features/dashboard";
import { PanelHeader } from "@a2zb/react";

import type { InspectionCountRow } from "../../../logic/dashboard-aggregates";

import { ResponsibleEmployeesTable } from "../tables/ResponsibleEmployeesTable";

type Props = {
  breakdown: DimensionBreakdown<InspectionCountRow>;
  onRowClick: (id: string) => void;
};

export function ResponsibleEmployeesPanel({
  breakdown,
  onRowClick,
}: Props) {
  const headingId = useId();

  return (
    <>
      <PanelHeader
        headingId={headingId}
        heading="Responsible employees"
        subtitle="Inspections grouped by responsible employee."
      />

      <ResponsibleEmployeesTable
        aria-labelledby={headingId}
        breakdown={breakdown}
        onRowClick={onRowClick}
      />
    </>
  );
}
