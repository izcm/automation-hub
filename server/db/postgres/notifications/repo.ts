import { makeNotificationRepo } from "@a2zb/notifications/postgres";

import { db } from "../pool";
import { notificationsTable } from "./schema";

export const notificationRepo = makeNotificationRepo(db, notificationsTable);
