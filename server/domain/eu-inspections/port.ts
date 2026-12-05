import {
  ByKey,
  Countable,
  Pageable,
  RelationalReadPort,
  Updatable,
} from "@a2zb/types";
import { EuInspection } from "@/types/eu-inspection";

// keyed by id, like employees/vehicles — (vehicleId, dueDate) is a unique
// constraint used as ensure()'s upsert target, not the PK.
export interface EuInspectionPort
  extends
    ByKey<EuInspection, string>,
    Pageable<EuInspection>,
    Countable,
    Updatable<EuInspection, string> {
  /** Upsert an inspection by (vehicleId, dueDate), assigning `id` on insert.
   *  Inserted rows default to hasBeen: false, status: "unresolved". */
  ensure(
    vehicleId: string,
    dueDate: string,
    id: string,
  ): Promise<{ id: string; didUpsert: boolean }>;

  // namespaced rather than flattened — RelationalReadPort's findOne/findPage
  // would otherwise collide (same names, different signatures) with
  // ByKey/Pageable above.
  relations: RelationalReadPort<EuInspection>;
}
