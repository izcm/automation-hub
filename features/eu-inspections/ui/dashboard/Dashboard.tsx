import { useMemo } from "react";

import { buildDimensionBreakdown, toggleRow } from "@a2zb/features/analytics";
import {
  applyFilters,
  applyFiltersExcept,
  getSelectedIds,
  type Filter,
} from "@a2zb/features/filtering";
import { DateRangePicker, cn } from "@a2zb/react";

import { Calendar, ClearFilters, GoTo } from "@/components/icons";
import { DashboardHeader } from "@/components/dashboard";

import { EuInspectionRow } from "../../types";

import {
  aggregateByAssignment,
  aggregateByEmployee,
  aggregateByTimeBucket,
  DASHBOARD_TABLE_LIMIT,
} from "../../logic/dashboard-aggregates";
import {
  getInspectionStatus,
  STATUS_INFO,
  type Status,
} from "../../logic/status";
import { EU_INSPECTION_PREDICATE_BUILDERS } from "../../logic/filters";
import {
  defaultDateRange,
  isDefaultDateRange,
  type DateRange,
} from "../../logic/date-range";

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
  );

  const employeeBreakdown = buildDimensionBreakdown(
    items,
    filters,
    "responsible",
    aggregateByEmployee,
    DASHBOARD_TABLE_LIMIT,
  );

  // time bucket and bar chart stuff
  const allTimeBucketEntries = aggregateByTimeBucket(items, dateRange.from);
  const filteredTimeBucketRows = aggregateByTimeBucket(
    applyFiltersExcept(items, filters, "timeBucket"),
    dateRange.from,
  );

  const selectedTimeBuckets = getSelectedIds(filters, "timeBucket");
  const selectedStatuses = getSelectedIds(filters, "status") as Status[];

  const ALL_STATUSES = Object.keys(STATUS_INFO) as Status[];

  const today = new Date();
  const in3Months = new Date(today);
  in3Months.setDate(today.getDate() + 90);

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
        employeeBreakdown.otherSelectedCount > 0 &&
        employeeBreakdown.otherSelectedCount < employeeBreakdown.otherIds.length
      }
      othersSelectedCount={employeeBreakdown.otherSelectedCount}
      onRowClick={(id) =>
        toggleRow(id, {
          filterId: "responsible",
          breakdown: employeeBreakdown,
          buildPredicate: EU_INSPECTION_PREDICATE_BUILDERS.responsible!,
          actions: { toggleFilterPredicate, toggleOthers, removeFilter },
        })
      }
    />
  );

  // the date span isn't in `filters` (it decides what's fetched), but a
  // non-default one still counts as active and is reset by "Clear all"
  const dateRangeActive = !isDefaultDateRange(dateRange);
  const activeFilterCount = filters.length + (dateRangeActive ? 1 : 0);

  const clearFilterSection = (
    <div className="flex items-center gap-3 text-accent">
      <span className="whitespace-nowrap">
        {activeFilterCount} filters active
      </span>
      <div className="vertical-line h-4 self-center" />
      <button
        disabled={activeFilterCount === 0}
        onClick={() => {
          filters.forEach((filter) =>
            filter.predicates.forEach((p) =>
              toggleFilterPredicate(filter.id, p.id, p.predicate),
            ),
          );
          if (dateRangeActive) onDateRangeChange(defaultDateRange());
        }}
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
      <DashboardHeader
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
          <div className="mr-auto flex flex-wrap items-center gap-x-2 gap-y-2 px-2 font-medium tracking-wide">
            <h2
              id="inspections-overview-heading"
              className="inline-flex items-center gap-3 whitespace-nowrap"
            >
              <span className="inline-flex items-center justify-center rounded-md bg-accent/10 p-1.5 text-accent">
                <Calendar size={18} />
              </span>
              EU Inspections
            </h2>
            {/* "due From 01.01.2027" reads oddly, so only with an end date */}
            {dateRange.to && <span>due</span>}
            <DateRangePicker
              value={dateRange}
              onChange={onDateRangeChange}
              className="ml-2"
              allowOpenEnd
            />
          </div>

          {/* ml-auto keeps it right-aligned when it wraps under the title */}
          <div className="ml-auto flex flex-wrap items-center gap-3 text-sm">
            {clearFilterSection}

            <button
              type="button"
              className="
                flex items-center gap-2 whitespace-nowrap
                btn text-fg btn-secondary rounded-lg
                min-h-0 py-1.5 text-sm
              "
              onClick={onViewList}
            >
              Drill to workspace
              <span aria-hidden="true">
                <GoTo size={14} />
              </span>
            </button>
          </div>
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
              assignmentBreakdown.otherSelectedCount > 0 &&
              assignmentBreakdown.otherSelectedCount < assignmentBreakdown.otherIds.length
            }
            othersSelectedCount={assignmentBreakdown.otherSelectedCount}
            relevantColumns={selectedStatuses}
            onRowClick={(id) =>
              toggleRow(id, {
                filterId: "assignment",
                breakdown: assignmentBreakdown,
                buildPredicate: EU_INSPECTION_PREDICATE_BUILDERS.assignment!,
                actions: { toggleFilterPredicate, toggleOthers, removeFilter },
              })
            }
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
