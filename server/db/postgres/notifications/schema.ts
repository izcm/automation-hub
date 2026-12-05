import { makeNotificationsTable } from "@a2zb/notifications/postgres";
import { channels } from "@/server/domain/notifications/messaging/types";

// the enums are exported too, so drizzle-kit finds them
export const { notificationsTable, notificationStatusEnum, channelEnum } =
  makeNotificationsTable({ channels });
