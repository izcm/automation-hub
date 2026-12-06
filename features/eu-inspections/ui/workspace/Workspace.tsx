"use client";

import { useEffect, useState } from "react";

import { toQueryParams, toUrlFilterObj } from "@a2zb/features/filtering";
import { useFilters } from "@a2zb/features/filtering/react";

import type { EuInspectionRow } from "../../types";
import { Employee, Assignment } from "@/types";

import { EuInspectionDashboard } from "../dashboard/Dashboard";
import { ListView } from "./ListView";

import { buildFilters } from "../../logic/filters";
import { type DateRange, isDefaultDateRange } from "../../logic/date-range";
import { getEuInspections } from "../../server-actions/queries";

type View = "dashboard" | "list";

type Props = {
  allInspections: EuInspectionRow[];
  rawFilters?: Record<string, string | string[]>;
  employees: Employee[];
  assignments: Assignment[];
  initialView: View;
  initialDateRange: DateRange;

  errors?: string[];

  // demo related
  isDemo: boolean;
  alternativeReceiver?: string;
};

// hosts both the dashboard and the workspace list for this module behind
// one filter state — switching between them is just a local state flip,
// not a navigation, so neither view has to re-parse the other's filters
// from the URL.
export function Workspace({
  allInspections,
  rawFilters,
  employees,
  assignments,
  initialView,
  initialDateRange,
  errors,
  isDemo,
  alternativeReceiver,
}: Props) {
  const {
    filters,
    setFilters,
    toggleFilterPredicate,
    toggleOthers,
    removeFilter,
  } = useFilters<EuInspectionRow>(
    rawFilters ? buildFilters(rawFilters) : undefined,
  );

  // owned here, not in ListView — dashboard and list are two views over
  // the same persistent component now (no navigation between them), so a
  // mutation (notify, mark status, change responsible) has to update state
  // both views can see, not a copy local to whichever view made it.
  const [inspections, setInspections] = useState(allInspections);

  const [view, setView] = useState<View>(initialView);

  const [dateRange, setDateRange] = useState(initialDateRange);

  async function changeDateRange(next: DateRange) {
    // the bars move with the start date, so a selected bar no longer exists
    if (next.from !== dateRange.from) removeFilter("timeBucket");
    setDateRange(next);
    const result = await getEuInspections({
      dueDate: { gte: next.from, lte: next.to ?? undefined },
    });
    if (result.ok) setInspections(result.data);
  }

  // keep the URL in sync with filters + date range + view (only when not
  // the default), so either can still be bookmarked/reloaded. Every
  // predicate id in `filters` is already a real, stable id (the dashboard
  // expands "others" into real ids at click time, so no synthetic id ever
  // lands here) — no translation needed before writing to the URL.
  const query = toQueryParams({
    ...toUrlFilterObj(filters),
    ...(isDefaultDateRange(dateRange)
      ? {}
      : { from: dateRange.from, to: dateRange.to ?? "none" }),
    ...(view === "list" ? { view } : {}),
  }).toString();

  useEffect(() => {
    window.history.replaceState(
      null,
      "",
      query ? `?${query}` : window.location.pathname,
    );
  }, [query]);

  if (view === "list") {
    return (
      <div key="list" className="view-in">
        <ListView
          inspections={inspections}
          setInspections={setInspections}
          employees={employees}
          assignments={assignments}
          errors={errors}
          isDemo={isDemo}
          alternativeReceiver={alternativeReceiver}
          filters={filters}
          toggleFilterPredicate={toggleFilterPredicate}
          onViewDashboard={() => setView("dashboard")}
          onBack={(backFilters) => {
            setFilters(backFilters);
            setView("dashboard");
          }}
        />
      </div>
    );
  }

  return (
    <div key="dashboard" className="view-in">
      <EuInspectionDashboard
        items={inspections}
        filters={filters}
        toggleFilterPredicate={toggleFilterPredicate}
        toggleOthers={toggleOthers}
        removeFilter={removeFilter}
        dateRange={dateRange}
        onDateRangeChange={changeDateRange}
        onViewList={() => setView("list")}
      />
    </div>
  );
}
