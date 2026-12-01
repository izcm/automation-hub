import { IS_DEMO } from "@/server/config/app";

import { Workspace } from "@/features/eu-inspections/ui/workspace/Workspace";
import { getEuInspections } from "@/features/eu-inspections/server-actions/queries";
import {
  defaultDateRange,
  type DateRange,
} from "@/features/eu-inspections/logic/date-range";

import {
  getEmailStorage,
  getEmployees,
  getAssignments,
} from "@/features/core/server-actions";

export default async function EuInspectionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const NON_FILTER_KEYS = ["view", "from", "to"];

  const params = await searchParams;

  const initialView = params.view === "list" ? "list" : "dashboard";

  const rawFilters: Record<string, string[]> = Object.fromEntries(
    Object.entries(params)
      .filter(
        (entry): entry is [string, string | string[]] =>
          !NON_FILTER_KEYS.includes(entry[0]) && entry[1] !== undefined,
      )
      .map(([key, value]) => [key, Array.isArray(value) ? value : [value]]),
  );

  const defaults = defaultDateRange();
  const dateRange: DateRange = {
    from: typeof params.from === "string" ? params.from : defaults.from,
    to:
      params.to === "none"
        ? null
        : typeof params.to === "string"
          ? params.to
          : defaults.to,
  };

  // default sort is on eu date + desc
  const inspectionsResult = await getEuInspections({
    dueDate: { gte: dateRange.from, lte: dateRange.to ?? undefined },
  });

  // for editing maintenance responsible
  const employeesResult = await getEmployees();

  // for the assignment filter's option list
  const assignmentsResult = await getAssignments();

  const errors = [inspectionsResult, employeesResult, assignmentsResult]
    .filter((r) => !r.ok)
    .map((r) => r.error);

  // is demo && check if demo user has consented to email being stored
  let demouserEmail;

  if (IS_DEMO) {
    demouserEmail = (await getEmailStorage()) ?? undefined;
  }

  return (
    <Workspace
      allInspections={inspectionsResult.ok ? inspectionsResult.data : []}
      rawFilters={rawFilters}
      initialView={initialView}
      initialDateRange={dateRange}
      employees={employeesResult.ok ? employeesResult.data : []}
      assignments={assignmentsResult.ok ? assignmentsResult.data : []}
      errors={errors}
      alternativeReceiver={demouserEmail}
      isDemo={IS_DEMO}
    />
  );
}
