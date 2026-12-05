import type * as N from "@a2zb/notifications";
import type { Channel } from "@/server/domain/notifications/messaging/types";

// the package types, with this app's channel list filled in
export { notificationStatuses } from "@a2zb/notifications";
export type NotificationStatus = N.NotificationStatus;
export type Notification = N.Notification<Channel>;
export type NewNotification = N.NewNotification<Channel>;
