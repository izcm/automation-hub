import * as z from "zod";

import {
  MAX_ID_LENGTH,
  MAX_NOTIFICATIONS_PER_BATCH,
} from "@/server/config/limits";
import type { Builders } from "@a2zb/features/notifications/server";
import type { Employee } from "@/types/employee";
import type { VehiclePort } from "@server/domain/vehicles/port";
import type { EmployeePort } from "@server/domain/employees/port";

import { euInspectionReminder, type MessageUseCase } from "./templates";
import type { Channel } from "./types";

// what the builders below can read
export type Ports = {
  vehicles: VehiclePort;
  employees: EmployeePort;
  // add ports here as builders need them
};

// how to reach an employee on each channel
export const getContact: Record<Channel, (employee: Employee) => string> = {
  email: (e) => e.email,
};

const EuInspectionReminderPayload = z.strictObject({
  vehicleIds: z
    .string()
    .max(MAX_ID_LENGTH)
    .array()
    .max(MAX_NOTIFICATIONS_PER_BATCH),
});

export const builders: Builders<Ports, MessageUseCase, Channel> = {
  "eu-inspection-reminder": async (
    { vehicles, employees },
    { payload, channel },
  ) => {
    const { vehicleIds } = EuInspectionReminderPayload.parse(payload);
    const relevantVehicles = await vehicles.findByKeys(vehicleIds);
    const targets = relevantVehicles.flatMap((v) =>
      v.maintenanceResponsibleId && v.dueDate
        ? [
            {
              plateNumber: v.plateNumber,
              dueDate: v.dueDate,
              receiverId: v.maintenanceResponsibleId,
            },
          ]
        : [],
    );

    // resolve each recipient's contact, then render — drop unknown employees
    const maybeRequests = await Promise.all(
      targets.map(async (target) => {
        const employee = await employees.findByKey(target.receiverId);
        if (!employee) return;

        return {
          to: getContact[channel](employee),
          channel,
          ...euInspectionReminder(target.plateNumber, target.dueDate),
        };
      }),
    );

    return maybeRequests.filter(
      (req): req is NonNullable<typeof req> => req !== undefined,
    );
  },
};
