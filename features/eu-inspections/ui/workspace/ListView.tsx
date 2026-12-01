"use client";

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import { toast } from "sonner";
import { useSearchParams } from "next/navigation";

import { Spinner, useRegexValidatedInput } from "@a2zb/react";

import { cn } from "@/lib/cn";
import { confirmWith, rejectWith, warningWith } from "@/lib/toast";
import { useLanguage } from "@/lib/contexts/LanguageContext";

import { Employee, Assignment } from "@/types";

import { Back, Dashboard, Notify, User } from "@components/icons";
import { ResourceListView } from "@/components/workspace/resource-management";

import {
  getListViewLabels,
  type Language,
} from "@/features/core/config/labels";
import {
  type EuInspectionRow,
  EU_INSPECTIONS_LABELS,
} from "@/features/eu-inspections";

import { applyFilters, type Filter } from "@/features/filtering/predicate";

import { AppModal } from "@/features/core/ui/AppModal";

import { Row } from "./Row";
import { SidePanel } from "./SidePanel";
import { ChangeResponsibleModal } from "../ChangeResponsibleModal";
import { useDemoInboxChoice } from "../../demo-behaviour/use-demo-inbox-choice";
import { useNotifications } from "../../hooks/use-notifications";
import { getInspectionStatus } from "../../logic/status";

import {
  sendEuInspectionNotifications,
  markEuInspectionsStatus,
} from "../../server-actions/mutate";
import { EU_INSPECTION_PREDICATE_BUILDERS } from "../../logic/filters";
import { defaultDateRange } from "../../logic/date-range";
import { FilterBar } from "@/components/filtering";
import { buildFilterRegistry } from "./filter-registry";

// lenient: 2 letters + 4-5 digits, space optional/anywhere — normalize strips
// all whitespace and re-inserts the single space the API expects
const SEARCH_PLATE_NUMBER_PATTERN = /^[A-Z]{2} \d{4,5}$/;

function normalizeSearchPlateNumber(input: string): string {
  const stripped = input.replace(/\s+/g, "").toUpperCase();
  return `${stripped.slice(0, 2)} ${stripped.slice(2)}`;
}

type Props = {
  // owned by Workspace, not local — dashboard and list both need to see
  // the same live data, so mutations here (notify, mark status, change
  // responsible) have to update the shared copy, not a local one.
  inspections: EuInspectionRow[];
  setInspections: Dispatch<SetStateAction<EuInspectionRow[]>>;
  employees: Employee[];
  assignments: Assignment[];

  errors?: string[];

  // demo related
  isDemo: boolean;
  alternativeReceiver?: string;

  // filters/view live one level up (Workspace) so this and the
  // dashboard share one filter state instead of each parsing its own copy
  // from the URL.
  filters: Filter<EuInspectionRow>[];
  toggleFilterPredicate: (
    filterId: string,
    predicateId: string,
    predicate: (item: EuInspectionRow) => boolean,
  ) => void;
  onViewDashboard: () => void;
  // like onViewDashboard, but also resets filters to the given snapshot —
  // used by the back button to undo any filter edits made while in list
  // view, not just switch views.
  onBack: (filters: Filter<EuInspectionRow>[]) => void;
};

export function ListView({
  inspections,
  setInspections,
  alternativeReceiver, // static
  employees, // static
  assignments, // static
  isDemo, // static
  filters,
  toggleFilterPredicate,
  onViewDashboard,
  onBack,
}: Props) {
  // const []
  // const [searchInput, setSearchInput] = useState<string>("");

  // rows edited by an action here stay visible even if they stop matching
  // the filters, so they don't vanish mid-task. Cleared when filters change
  // or via the "no longer match" button.
  const [keptIds, setKeptIds] = useState<Set<string>>(new Set());
  const [keptForFilters, setKeptForFilters] = useState(filters);
  if (keptForFilters !== filters) {
    setKeptForFilters(filters);
    setKeptIds(new Set());
  }
  const keep = (ids: string[]) =>
    setKeptIds((prev) => new Set([...prev, ...ids]));

  const { visibleInspections, staleCount } = useMemo(() => {
    if (!filters) return { visibleInspections: inspections, staleCount: 0 };

    const matchingIds = new Set(
      applyFilters(inspections, filters).map((i) => i.id),
    );
    return {
      visibleInspections: inspections.filter(
        (i) => matchingIds.has(i.id) || keptIds.has(i.id),
      ),
      staleCount: [...keptIds].filter((id) => !matchingIds.has(id)).length,
    };
  }, [inspections, filters, keptIds]);

  const language = useLanguage() as Language;
  const LABELS = EU_INSPECTIONS_LABELS[language];
  const RESOURCE_MANAGEMENT_VIEW_LABELS = getListViewLabels(
    language,
    LABELS.searchPlaceholder,
    LABELS.heading,
  );

  // --- notifications ---

  const { getEmailChoice, modal: demoInboxModal } = useDemoInboxChoice({
    alternativeReceiver,
  });

  async function sendNotification(
    euInspectionIds: string[],
    { askForInbox = true } = {},
  ) {
    const overrideEmail =
      isDemo && askForInbox ? await getEmailChoice() : undefined;

    const result = await sendEuInspectionNotifications(
      euInspectionIds,
      "email",
      overrideEmail,
    );
    if (!result.ok) return;

    addSent(
      result.data
        .filter((r) => r !== undefined)
        .map(({ euInspectionId, notificationId }) => ({
          subjectId: euInspectionId,
          notificationId,
        })),
    );
  }

  async function markStatus(
    euInspectionIds: string[],
    status: "approved" | "rejected",
  ) {
    const result = await markEuInspectionsStatus(euInspectionIds, status);
    if (!result.ok) return;

    keep(euInspectionIds);

    setInspections((prev) =>
      prev.map((item) =>
        euInspectionIds.includes(item.id) ? { ...item, status } : item,
      ),
    );
  }

  // runs after a new responsible is saved
  function handleAssigned(savedIds: string[], changedIds: string[]) {
    keep(savedIds);

    // email the new responsible, except for approved inspections
    const toNotify = changedIds.filter((id) => {
      const item = inspections.find((i) => i.id === id);
      return item && getInspectionStatus(item) !== "approved";
    });
    if (toNotify.length > 0) sendNotification(toNotify, { askForInbox: false });
  }

  const resolvedToastIdRef = useRef<string | number | undefined>(undefined);

  const { statusBySubjectId, addSent } = useNotifications(
    (v: EuInspectionRow) => v.id,
    setInspections,
    ({ success, failed }) => {
      if (failed === 0) {
        resolvedToastIdRef.current = confirmWith(
          "Notifications sent!",
          "All notifications were sent successfully.",
        );
      } else if (success === 0) {
        resolvedToastIdRef.current = rejectWith(
          "Notifications failed",
          "No notifications could be sent.",
        );
      } else {
        resolvedToastIdRef.current = warningWith(
          "Some notifications failed",
          `${success} sent, ${failed} failed.`,
        );
      }
    },
  );

  // don't let the resolved-notification toast survive navigating away
  useEffect(() => {
    return () => {
      if (resolvedToastIdRef.current !== undefined) {
        toast.dismiss(resolvedToastIdRef.current);
      }
    };
  }, []);

  const [assignTargetIds, setAssignTargetIds] = useState<string[] | null>(null);
  const [isAssigning, setIsAssigning] = useState(false);
  const clearAssignSelectionRef = useRef<() => void>(() => {});

  const [pendingNotifyIds, setPendingNotifyIds] = useState<string[] | null>(
    null,
  );
  const clearNotifySelectionRef = useRef<() => void>(() => {});

  async function resolvePendingNotify(mode: "skipApproved" | "notifyAll") {
    if (!pendingNotifyIds) return;
    setPendingNotifyIds(null);

    const ids =
      mode === "notifyAll"
        ? pendingNotifyIds
        : pendingNotifyIds.filter((id) => {
            const item = inspections.find((i) => i.id === id);
            return item ? getInspectionStatus(item) !== "approved" : true;
          });

    if (ids.length > 0) await sendNotification(ids);
    clearNotifySelectionRef.current();
  }

  const searchbarRef = useRef<HTMLInputElement>(null);

  // --- etc. ui effects ---

  useLayoutEffect(() => {
    searchbarRef.current?.focus();
  }, []);

  // weeks for the dropdown start where the dashboard's do — Workspace keeps
  // `from` in the URL
  const timeBucketStart =
    useSearchParams().get("from") ?? defaultDateRange().from;
  const filterRegistry = buildFilterRegistry(
    employees,
    assignments,
    timeBucketStart,
  );

  // filters as they were when the list view was opened — not the live
  // `filters` prop, which can change while the user is in here (adding a
  // chip via the FilterBar below). Back undoes navigating into the list,
  // not in-list filter edits.
  const [initialFilters] = useState(filters);

  return (
    <>
      <ResourceListView
        items={visibleInspections}
        getId={(v) => v.id}
        labels={RESOURCE_MANAGEMENT_VIEW_LABELS}
        back={
          <button
            type="button"
            className="btn group"
            onClick={() => onBack(initialFilters)}
          >
            <Back
              className="text-accent group-hover:text-accent-strong group-hover:bg-accent/4 rounded-full"
              size={20}
            />
          </button>
        }
        filterChips={
          filters && (
            <div className="flex flex-wrap gap-3">
              {isAssigning && (
                <span className="inline-flex items-center gap-2 text-sm text-subtle">
                  <Spinner size={14} />
                  Updating…
                </span>
              )}

              <FilterBar
                filterGroups={filters}
                filterRegistry={filterRegistry}
                onToggle={(filterId, predicateId) =>
                  toggleFilterPredicate(
                    filterId,
                    predicateId,
                    EU_INSPECTION_PREDICATE_BUILDERS[filterId]!(predicateId),
                  )
                }
              />

              {staleCount > 0 && (
                <button
                  type="button"
                  className="text-sm text-subtle hover:text-fg"
                  onClick={() => setKeptIds(new Set())}
                >
                  {LABELS.noLongerMatchFilters(staleCount)}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onViewDashboard();
                }}
                className={cn(
                  "btn btn-secondary rounded-xl disabled-look",
                  "border border-accent/20 text-accent transition-colors",
                )}
                title="View in dashboard"
              >
                <Dashboard size={20} />
              </button>
            </div>
          )
        }
        batchActions={(batchSelected) => [
          {
            label: (count) => LABELS.notify(count),
            title:
              "Can't notify as a selected item has an unresolved notification. Please wait.",
            icon: <Notify size={14} />,
            disabled: batchSelected.some(
              (id) => statusBySubjectId.get(id) === "queued",
            ),
            onClick: async (euInspectionIds, clearSelection) => {
              const hasApproved = euInspectionIds.some((id) => {
                const item = inspections.find((i) => i.id === id);
                return item ? getInspectionStatus(item) === "approved" : false;
              });

              if (hasApproved) {
                setPendingNotifyIds(euInspectionIds);
                clearNotifySelectionRef.current = clearSelection;
                return;
              }

              await sendNotification(euInspectionIds);
              clearSelection();
            },
          },
          {
            label: LABELS.assignTo,
            icon: <User size={14} />,
            onClick: (euInspectionIds, clearSelection) => {
              setAssignTargetIds(euInspectionIds);
              clearAssignSelectionRef.current = clearSelection;
            },
          },
        ]}
        listItem={(
          item,
          picked,
          batchSelectMobile,
          activeId,
          openInWorkspace,
        ) => (
          <Row
            item={item}
            picked={picked}
            activeId={activeId}
            setActiveId={() => openInWorkspace()}
            statusBySubjectId={statusBySubjectId}
            LABELS={LABELS}
            mode={batchSelectMobile ? "batchSelect" : "inspection"}
          />
        )}
        detailsPanel={(item) => (
          <SidePanel
            activeItem={item}
            employees={employees}
            statusBySubjectId={statusBySubjectId}
            setEuInspections={setInspections}
            sendNotification={sendNotification}
            markStatus={markStatus}
            onAssigned={handleAssigned}
          />
        )}
      />

      <ChangeResponsibleModal
        isOpen={assignTargetIds !== null}
        onClose={() => setAssignTargetIds(null)}
        euInspectionIds={assignTargetIds ?? []}
        employees={employees}
        setEuInspections={setInspections}
        onAssigned={handleAssigned}
        onLoadingChange={(loading) => {
          setIsAssigning(loading);
          if (!loading) clearAssignSelectionRef.current();
        }}
      />

      <AppModal
        isOpen={pendingNotifyIds !== null}
        onClose={() => setPendingNotifyIds(null)}
        title={LABELS.confirmNotifyApprovedTitle}
        className="min-w-sm"
        actions={[
          {
            label: LABELS.confirmNotifySendAll,
            variant: "neutral",
            onClick: () => resolvePendingNotify("notifyAll"),
          },
          {
            label: LABELS.confirmNotifySkipApproved,
            variant: "primary",
            id: "modal-focus-element",
            onClick: () => resolvePendingNotify("skipApproved"),
          },
        ]}
      >
        <p className="text-sm text-subtle">
          {LABELS.confirmNotifyApprovedBody}
        </p>
      </AppModal>

      {demoInboxModal}
    </>
  );
}
