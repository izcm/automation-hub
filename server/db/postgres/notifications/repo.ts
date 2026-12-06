import { makeNotificationRepo } from "@a2zb/features/notifications/postgres";

import { db } from "../pool";
import { notificationsTable } from "./schema";

export const notificationRepo = makeNotificationRepo(db, notificationsTable);
