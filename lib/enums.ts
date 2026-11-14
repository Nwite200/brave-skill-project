/**
 * Enum value unions.
 *
 * Cloudflare D1 is SQLite, which has no native enum type, so the Prisma schema
 * stores these as plain strings. These unions keep the same compile-time safety
 * the generated Prisma enums used to provide.
 */

export const ROLES = ["MASTER_ADMIN", "ADMIN", "INSTRUCTOR", "STUDENT"] as const;
export type Role = (typeof ROLES)[number];

export const USER_STATUSES = ["ACTIVE", "SUSPENDED"] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const COURSE_LEVELS = ["BEGINNER", "INTERMEDIATE", "ADVANCED"] as const;
export type CourseLevel = (typeof COURSE_LEVELS)[number];

export const LESSON_TYPES = ["VIDEO", "PDF", "TEXT"] as const;
export type LessonType = (typeof LESSON_TYPES)[number];

export const ENROLLMENT_STATUSES = ["ACTIVE", "COMPLETED", "REVOKED"] as const;
export type EnrollmentStatus = (typeof ENROLLMENT_STATUSES)[number];

export const ORDER_STATUSES = ["PENDING", "PAID", "FAILED", "REFUNDED"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_GATEWAYS = ["PAYSTACK", "FREE", "ADMIN"] as const;
export type PaymentGateway = (typeof PAYMENT_GATEWAYS)[number];

export const QUIZ_TYPES = ["QUIZ", "EXAM"] as const;
export type QuizType = (typeof QUIZ_TYPES)[number];

export const ASSET_KINDS = ["VIDEO", "PDF", "IMAGE", "APK", "OTHER"] as const;
export type AssetKind = (typeof ASSET_KINDS)[number];

export const NOTIFICATION_TYPES = [
  "SYSTEM",
  "PAYMENT",
  "COURSE",
  "CERTIFICATE",
  "ANNOUNCEMENT",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const ANNOUNCEMENT_AUDIENCES = ["ALL", "STUDENTS", "COURSE"] as const;
export type AnnouncementAudience = (typeof ANNOUNCEMENT_AUDIENCES)[number];

export const CONTACT_STATUSES = ["NEW", "READ", "RESOLVED"] as const;
export type ContactStatus = (typeof CONTACT_STATUSES)[number];

export const COUPON_TYPES = ["PERCENT", "FIXED"] as const;
export type CouponType = (typeof COUPON_TYPES)[number];

export const AGENT_ROLES = ["USER", "ASSISTANT", "SYSTEM", "TOOL"] as const;
export type AgentRole = (typeof AGENT_ROLES)[number];

export const SUPPORT_TICKET_STATUSES = ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"] as const;
export type SupportTicketStatus = (typeof SUPPORT_TICKET_STATUSES)[number];

export const SUPPORT_TICKET_PRIORITIES = ["LOW", "NORMAL", "HIGH", "URGENT"] as const;
export type SupportTicketPriority = (typeof SUPPORT_TICKET_PRIORITIES)[number];
