import { useMemo } from "react";

import { cn } from "@/lib/cn";
import { parseDay } from "@/lib/time-bucket";

import { Calendar, ClearFilters, GoTo } from "@/components/icons";
import { ResourceHeader } from "@/components/workspace/resource-management";

import { applyFilters, type Filter } from "@/features/filtering/predicate";

import { EuInspectionRow } from "../../types";

import {
  aggregateByAssignment,
  aggregateByEmployee,
  aggregateByTimeBucket,
  buildDimensionBreakdown,
  DASHBOARD_TABLE_LIMIT,
} from "../../logic/dashboard-aggregates";
import {
  getInspectionStatus,
  STATUS_INFO,
  type Status,
} from "../../logic/status";
import { EU_INSPECTION_PREDICATE_BUILDERS } from "../../logic/filters";
import type { DateRange } from "../../logic/date-range";

import {
  AssignmentsPanel,
  BackgroundWorkersCard,
  EuInspectionsKPIs,
  InspectionRecordsPanel,
  InspectionTimelinePanel,
  ResponsibleEmployeesPanel,
} from "./cards";

const panel =
  "flex flex-col gap-1 border border-extra-faint rounded bg-raised p-2";

const formatDate = (d: Date) =>
  d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });

function formatDateRange(from: Date, to: Date): string {
  return `${formatDate(from)} – ${formatDate(to)}`;
}

type Props = {
  items: EuInspectionRow[];
  filters: Filter<EuInspectionRow>[];
  toggleFilterPredicate: (
    filterId: string,
    predicateId: string,
    predicate: (item: EuInspectionRow) => boolean,
  ) => void;
  toggleOthers: (
    filterId: string,
    otherIds: string[],
    buildPredicate: (id: string) => (item: EuInspectionRow) => boolean,
  ) => void;
  removeFilter: (filterId: string) => void;
  dateRange: DateRange;
  onDateRangeChange: (range: DateRange) => void;
  // filters/view live one level up (Workspace) so dashboard and
  // workspace list share one filter state instead of each parsing its own
  // copy from the URL — this just flips which one is shown.
  onViewList: () => void;
};

export function EuInspectionDashboard({
  items,
  filters,
  toggleFilterPredicate,
  toggleOthers,
  removeFilter,
  dateRange,
  onDateRangeChange,
  onViewList,
}: Props) {
  // apply filters on every dimension
  // use this result in elements that do not apply filters themselves:
  // eg. EuInspectionTable
  const filteredItems = useMemo(
    () => (filters.length > 0 ? applyFilters(items, filters) : items),
    [filters, items],
  );

  const assignmentBreakdown = buildDimensionBreakdown(
    items,
    filters,
    "assignment",
    aggregateByAssignment,
    DASHBOARD_TABLE_LIMIT,
    // "unassigned" counts as a real id here (unlike responsible below) —
    // it's its own bucket in aggregateByAssignment and can fold into
    // "Others", so a click on "Others" needs to filter it in too when it
    // does.
    (item) => [item.vehicle.assignmentId ?? "unassigned"],
  );

  const employeeBreakdown = buildDimensionBreakdown(
    items,
    filters,
    "responsible",
    aggregateByEmployee,
    DASHBOARD_TABLE_LIMIT,
    (item) =>
      item.vehicle.maintenanceResponsibleId
        ? [item.vehicle.maintenanceResponsibleId]
        : [],
  );

  // time bucket and bar chart stuff
  const allTimeBucketEntries = aggregateByTimeBucket(items, dateRange.from);
  const filteredTimeBucketRows = aggregateByTimeBucket(
    applyFilters(
      items,
      filters.filter((filter) => filter.id !== "timeBucket"),
    ),
    dateRange.from,
  );

  const selectedTimeBuckets = filters
    .filter((filter) => filter.id === "timeBucket")
    .flatMap((filter) => filter.predicates.map((p) => p.id));

  const selectedStatuses = filters
    .filter((filter) => filter.id === "status")
    .flatMap((filter) => filter.predicates.map((p) => p.id)) as Status[];

  const ALL_STATUSES = (Object.keys(STATUS_INFO) as Status[]).filter(
    (status) => status !== "unexpectedCase",
  );

  const today = new Date();
  const in3Months = new Date(today);
  in3Months.setDate(today.getDate() + 90);

  // predicts whether THIS click would complete the set (every row now
  // looking selected) — checking current state alone is one click too
  // late, since the click that finishes the set still sees the
  // pre-click breakdown. isAdding: is this click turning something on
  // (vs. off)? Only an "on" click can ever complete the set.
  function clickWouldSelectEverything(
    breakdown: { allRows: { id: string }[]; tableSelectedIds: string[] },
    isAdding: boolean,
  ) {
    return (
      isAdding &&
      breakdown.tableSelectedIds.length + 1 === breakdown.allRows.length
    );
  }

  // rendered twice below — grouped with Assignments below lg, with
  // Inspection records at lg+ — since an element can only have one DOM
  // parent, the two placements can't share a single instance; the content
  // itself stays identical, only the wrapping div's visibility differs.
  const responsibleEmployeesContent = (
    <ResponsibleEmployeesPanel
      rows={employeeBreakdown.allRows}
      filteredRows={employeeBreakdown.filteredRows}
      selectedIds={employeeBreakdown.tableSelectedIds}
      othersPartiallySelected={
        employeeBreakdown.someOtherSelected &&
        !employeeBreakdown.allOtherSelected
      }
      othersSelectedCount={employeeBreakdown.otherSelectedCount}
      onRowClick={(id) => {
        const isAdding =
          id === "others"
            ? !employeeBreakdown.someOtherSelected
            : !employeeBreakdown.selectedIds.includes(id);

        if (clickWouldSelectEverything(employeeBreakdown, isAdding)) {
          removeFilter("responsible");
          return;
        }
        if (id === "others") {
          toggleOthers(
            "responsible",
            employeeBreakdown.otherIds,
            EU_INSPECTION_PREDICATE_BUILDERS.responsible!,
          );
          return;
        }
        toggleFilterPredicate(
          "responsible",
          id,
          EU_INSPECTION_PREDICATE_BUILDERS.responsible!(id),
        );
      }}
    />
  );

  const clearFilterSection = (
    <div className="flex items-center gap-3 text-accent">
      <span className="whitespace-nowrap">{filters.length} filters active</span>
      <div className="vertical-line h-4 self-center" />
      <button
        disabled={filters.length === 0}
        onClick={() =>
          filters.forEach((filter) =>
            filter.predicates.forEach((p) =>
              toggleFilterPredicate(filter.id, p.id, p.predicate),
            ),
          )
        }
        className="flex items-center gap-1.5 btn btn-menu px-2 whitespace-nowrap"
      >
        <ClearFilters size={14} />
        Clear all
      </button>
    </div>
  );

  return (
    <section className="flex flex-col gap-3 max-w-[1440px] mx-auto p-2 lg:p-4">
      {/*HEADER*/}
      <ResourceHeader
        title="EU Inspections"
        desc="Keep your fleet compliant. See what's due and where to take action."
        tabs={["Overview"]}
      />

      <section
        className={cn(`${panel} gap-3`)}
        aria-labelledby="inspections-overview-heading"
        data-testid="overview-card"
      >
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <h2
            id="inspections-overview-heading"
            className="order-1 mr-auto font-medium inline-flex items-center gap-3 tracking-wide px-2 sm:whitespace-nowrap"
          >
            <span className="inline-flex items-center justify-center rounded-md bg-accent/10 p-1.5 text-accent">
              <Calendar size={18} />
            </span>
            EU Inspections due{" "}
            {dateRange.to
              ? formatDateRange(parseDay(dateRange.from), parseDay(dateRange.to))
              : `from ${formatDate(parseDay(dateRange.from))}`}
          </h2>

          {/* below xl: own full-width row under title + Drill; xl+: between them */}
          <div
            className="
              order-3 basis-full flex flex-wrap items-center justify-between gap-3 px-2 text-sm
              xl:order-2 xl:basis-auto xl:px-0
            "
          >
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                aria-label="Start date"
                className="date-input"
                value={dateRange.from}
                max={dateRange.to ?? undefined}
                onChange={(e) =>
                  e.target.value &&
                  onDateRangeChange({ ...dateRange, from: e.target.value })
                }
              />
              –
              <input
                type="date"
                aria-label="End date"
                className="date-input"
                value={dateRange.to ?? ""}
                min={dateRange.from}
                onChange={(e) =>
                  // clearing the end date means no end
                  onDateRangeChange({
                    ...dateRange,
                    to: e.target.value || null,
                  })
                }
              />
              <button
                type="button"
                className={cn(
                  "btn btn-menu px-2 whitespace-nowrap",
                  dateRange.to === null ? "text-accent" : "text-subtle",
                )}
                onClick={() => onDateRangeChange({ ...dateRange, to: null })}
              >
                No end
              </button>
            </div>

            {clearFilterSection}
          </div>

          <button
            type="button"
            className="
              order-2 xl:order-3
              flex items-center gap-2 whitespace-nowrap
              btn text-fg btn-secondary rounded-lg
            "
            onClick={onViewList}
          >
            Drill to workspace
            <span aria-hidden="true">
              <GoTo size={14} />
            </span>
          </button>
        </div>

        <EuInspectionsKPIs
          rows={filteredItems}
          selectedStatuses={selectedStatuses}
        />
      </section>

      {/* FILTER APPLIERS */}
      <div className="grid grid-cols-1 min-[1152]:grid-cols-[minmax(0,3fr)_minmax(560px,2fr)] gap-3">
        {/* BARCHART */}
        <section className={`${panel} h-96`} data-testid="timeline-card">
          <InspectionTimelinePanel
            rows={allTimeBucketEntries}
            filteredRows={filteredTimeBucketRows}
            selectedStatuses={selectedStatuses}
            selectedTimeBuckets={selectedTimeBuckets}
            onCategoryClick={(bucket) =>
              toggleFilterPredicate(
                "timeBucket",
                bucket,
                EU_INSPECTION_PREDICATE_BUILDERS.timeBucket!(bucket),
              )
            }
            onLegendClick={(status) => {
              const isAdding = !selectedStatuses.includes(status as Status);
              if (
                isAdding &&
                selectedStatuses.length + 1 === ALL_STATUSES.length
              ) {
                removeFilter("status");
                return;
              }
              toggleFilterPredicate("status", status, (inspection) => {
                const id = getInspectionStatus(inspection);
                return id === status;
              });
            }}
          />
        </section>

        {/* ASSIGNMENTS */}
        <section className={panel} data-testid="assignments-card">
          <AssignmentsPanel
            rows={assignmentBreakdown.allRows}
            filteredRows={assignmentBreakdown.filteredRows}
            selectedIds={assignmentBreakdown.tableSelectedIds}
            othersPartiallySelected={
              assignmentBreakdown.someOtherSelected &&
              !assignmentBreakdown.allOtherSelected
            }
            othersSelectedCount={assignmentBreakdown.otherSelectedCount}
            relevantColumns={selectedStatuses}
            onRowClick={(id) => {
              const isAdding =
                id === "others"
                  ? !assignmentBreakdown.someOtherSelected
                  : !assignmentBreakdown.selectedIds.includes(id);

              if (clickWouldSelectEverything(assignmentBreakdown, isAdding)) {
                removeFilter("assignment");
                return;
              }
              if (id === "others") {
                toggleOthers(
                  "assignment",
                  assignmentBreakdown.otherIds,
                  EU_INSPECTION_PREDICATE_BUILDERS.assignment!,
                );
                return;
              }
              toggleFilterPredicate(
                "assignment",
                id,
                EU_INSPECTION_PREDICATE_BUILDERS.assignment!(id),
              );
            }}
          />
        </section>
      </div>

      <div
        className="
          grid grid-cols-3 gap-3 
          lg:grid-cols-[360px_1fr]
        "
      >
        {/* RESPONSIBLE EMPLOYEES — desktop: grouped with Inspection records at lg+ */}
        <section
          className={cn(
            panel,
            "col-span-3 md:col-span-1 lg:order-1 lg:max-w-[400px] order-2 ",
          )}
          data-testid="responsible-employees-card"
        >
          {responsibleEmployeesContent}
        </section>

        {/* EU INSPECTION ROWS */}
        <section
          className={cn(
            `${panel} min-h-92 col-span-3 lg:col-span-1 lg:order-2`,
          )}
          data-testid="inspection-records-card"
        >
          <InspectionRecordsPanel
            items={filteredItems}
            onViewList={onViewList}
          />
        </section>
        <section
          className={cn(
            `${panel} col-span-3 md:col-span-2 order-3 lg:col-span-2`,
          )}
          data-testid="background-workers-card"
        >
          <BackgroundWorkersCard />
        </section>
      </div>
    </section>
  );
}
