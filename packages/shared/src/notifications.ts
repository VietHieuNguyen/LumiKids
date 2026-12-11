import { z } from "zod";

export const notificationTypeSchema = z.enum([
  "ACTIVITY_ASSIGNED",
  "TEACHER_ASSESSMENT_PUBLISHED",
  "CLASS_TRANSFERRED",
]);
export type NotificationType = z.infer<typeof notificationTypeSchema>;

export const notificationDeliveryStatusSchema = z.enum(["DELIVERED", "FAILED"]);
export type NotificationDeliveryStatus = z.infer<typeof notificationDeliveryStatusSchema>;

export const notificationQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type NotificationQuery = z.infer<typeof notificationQuerySchema>;

export const guardianNotificationSchema = z.object({
  notificationId: z.uuid(),
  type: notificationTypeSchema,
  childId: z.uuid(),
  childName: z.string(),
  assignmentId: z.uuid().nullable(),
  title: z.string(),
  body: z.string(),
  targetUrl: z.string(),
  deliveryStatus: notificationDeliveryStatusSchema,
  attempts: z.number().int().min(1),
  deliveredAt: z.iso.datetime().nullable(),
  readAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
});
export type GuardianNotification = z.infer<typeof guardianNotificationSchema>;

export const guardianNotificationListSchema = z.object({
  items: z.array(guardianNotificationSchema),
  unreadCount: z.number().int().min(0),
});
export type GuardianNotificationList = z.infer<typeof guardianNotificationListSchema>;

export const markNotificationReadResponseSchema = z.object({
  notificationId: z.uuid(),
  readAt: z.iso.datetime(),
});
export type MarkNotificationReadResponse = z.infer<typeof markNotificationReadResponseSchema>;

export const markAllNotificationsReadResponseSchema = z.object({
  updatedCount: z.number().int().min(0),
});
export type MarkAllNotificationsReadResponse = z.infer<
  typeof markAllNotificationsReadResponseSchema
>;
