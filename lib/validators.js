import { z } from "zod";
import { NOTIFICATION_TYPES } from "./constants";

// These schemas run in the browser (instant feedback) AND on the server (the real check).
// Never trust browser validation alone: anyone can call the API directly.

const email = z
  .string({ required_error: "Email is required" })
  .trim()
  .toLowerCase()
  .min(1, "Email is required")
  .email("Enter a valid email address")
  .max(254);

const password = z
  .string({ required_error: "Password is required" })
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password must be at most 72 characters") // bcrypt ignores anything after 72 bytes
  .regex(/[A-Za-z]/, "Password must contain at least one letter")
  .regex(/[0-9]/, "Password must contain at least one number");

const phone = z
  .string()
  .trim()
  .regex(/^$|^[0-9+()\-\s]{7,15}$/, "Enter a valid phone number")
  .optional()
  .default("");

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Password is required"),
  remember: z.boolean().optional().default(false),
});

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
    email,
    phone,
    password,
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({
    email,
    token: z.string().min(10, "Reset link is invalid"),
    password,
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

// Used by PATCH /api/users/[id]: any of these can be changed (at least one is required).
const optionalPhone = z.string().trim().regex(/^$|^[0-9+()\-\s]{7,15}$/, "Enter a valid phone number");
const personName = z.string({ required_error: "Name is required" }).trim().min(2, "Name must be at least 2 characters").max(80, "Name must be at most 80 characters");
const roleEnum = z.enum(["super_admin", "municipal_admin", "inspection_officer", "field_worker", "citizen"], { errorMap: () => ({ message: "Choose a role" }) });

export const updateUserSchema = z
  .object({
    name: personName.optional(),
    phone: optionalPhone.optional(),
    role: roleEnum.optional(),
    status: z.enum(["active", "disabled"], { errorMap: () => ({ message: "Choose a status" }) }).optional(),
    password: password.optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "Nothing to update",
  });

// POST /api/users: an admin creates an account with a temporary password.
export const createUserSchema = z.object({
  name: personName,
  email,
  phone: optionalPhone.optional().default(""),
  role: roleEnum,
  password,
  status: z.enum(["active", "disabled"]).optional().default("active"),
});

// Turns a zod error into { fieldName: "first message" } so forms can show it under each input.
export function getFieldErrors(zodError) {
  const errors = {};
  for (const issue of zodError.issues) {
    const field = issue.path[0];
    if (field && !errors[field]) errors[field] = issue.message;
  }
  return errors;
}

// An empty text box arrives as "", which z.coerce.number() would turn into 0 (a real place in the sea). Treat it as missing.
const blankToUndefined = (value) => (typeof value === "string" && value.trim() === "" ? undefined : value);

// Saving the detections of one scan as pothole records
export const saveDetectionSchema = z.object({
  roadId: z.string({ required_error: "Choose the road." }).regex(/^[0-9a-fA-F]{24}$/, "Choose the road."),
  latitude: z.preprocess(blankToUndefined, z.coerce.number({ required_error: "Enter a latitude.", invalid_type_error: "Enter a latitude." }).min(-90, "Latitude must be between -90 and 90.").max(90, "Latitude must be between -90 and 90.")),
  longitude: z.preprocess(blankToUndefined, z.coerce.number({ required_error: "Enter a longitude.", invalid_type_error: "Enter a longitude." }).min(-180, "Longitude must be between -180 and 180.").max(180, "Longitude must be between -180 and 180.")),
  detections: z.array(z.number().int().min(0)).min(1, "Select at least one detection to save.").max(20),
  // Optional: the inspection drive this photo was taken on (INS-2001). Saved potholes are then counted for that drive.
  inspectionId: z.preprocess(blankToUndefined, z.string().regex(/^INS-\d{4,}$/, "Choose an inspection drive.").optional()),
});

// Filters of the road map. They arrive as text in the URL (?severity=critical,high&days=30).
const csv = (allowed) =>
  z
    .string()
    .optional()
    .transform((value) => (value ? value.split(",").filter(Boolean) : []))
    .refine((list) => list.every((item) => allowed.includes(item)), { message: "Unknown value in the filter." });

export const mapFilterSchema = z.object({
  severity: csv(["critical", "high", "medium", "low"]),
  status: csv(["detected", "confirmed", "rejected", "assigned", "in_progress", "repaired"]),
  ward: z.preprocess(blankToUndefined, z.coerce.number().int().min(1).max(999).optional()),
  road: z.preprocess(blankToUndefined, z.string().regex(/^[0-9a-fA-F]{24}$/, "Unknown road.").optional()),
  q: z.preprocess(blankToUndefined, z.string().trim().max(30).optional()),
  days: z.preprocess(blankToUndefined, z.coerce.number().refine((n) => [0, 7, 30, 90].includes(n), "Choose 7, 30, 90 or 0 days.").optional()),
});

export const reviewPotholeSchema = z.object({ decision: z.enum(["confirm", "reject"], { errorMap: () => ({ message: "Decision must be confirm or reject." }) }) });

// ---- Complaints (Stage 8) ----
const complaintCategories = ["pothole", "cracked_road", "waterlogging", "broken_street", "open_manhole", "damaged_divider", "other"];

export const complaintSchema = z.object({
  category: z.enum(complaintCategories, { errorMap: () => ({ message: "Choose what kind of problem it is." }) }),
  description: z
    .string({ required_error: "Describe the problem." })
    .trim()
    .min(10, "Please describe the problem in at least 10 characters.")
    .max(1000, "Please keep the description under 1000 characters."),
  latitude: z.preprocess(blankToUndefined, z.coerce.number({ required_error: "Enter a latitude.", invalid_type_error: "Enter a latitude." }).min(-90, "Latitude must be between -90 and 90.").max(90, "Latitude must be between -90 and 90.")),
  longitude: z.preprocess(blankToUndefined, z.coerce.number({ required_error: "Enter a longitude.", invalid_type_error: "Enter a longitude." }).min(-180, "Longitude must be between -180 and 180.").max(180, "Longitude must be between -180 and 180.")),
  roadId: z.preprocess(blankToUndefined, z.string().regex(/^[0-9a-fA-F]{24}$/, "Choose a road from the list.").optional()),
  roadName: z.preprocess(blankToUndefined, z.string().trim().max(120, "Keep the road name under 120 characters.").optional()),
});

export const complaintReviewSchema = z
  .object({
    action: z.enum(["verify", "reject"], { errorMap: () => ({ message: "Action must be verify or reject." }) }),
    severity: z.enum(["critical", "high", "medium", "low"], { errorMap: () => ({ message: "Choose a severity." }) }).optional(),
    note: z.preprocess(blankToUndefined, z.string().trim().max(500, "Keep the note under 500 characters.").optional()),
  })
  .superRefine((data, ctx) => {
    if (data.action === "reject" && (!data.note || data.note.length < 5)) {
      ctx.addIssue({ code: "custom", path: ["note"], message: "Explain why the complaint is rejected (at least 5 characters)." });
    }
  });

export const complaintListSchema = z.object({
  status: z.preprocess(blankToUndefined, z.enum(["submitted", "ai_analysis", "under_review", "verified", "assigned", "in_progress", "resolved", "closed", "rejected"]).optional()),
  category: z.preprocess(blankToUndefined, z.enum(complaintCategories).optional()),
  q: z.preprocess(blankToUndefined, z.string().trim().max(40).optional()),
  page: z.preprocess(blankToUndefined, z.coerce.number().int().min(1).max(10000).default(1)),
});

// ---- Maintenance tickets (Stage 9) ----
const potholeIdField = z.string({ required_error: "Choose a pothole" }).trim().regex(/^PTH-\d{4,}$/, "Choose a pothole");
const objectIdField = z.string().regex(/^[a-f\d]{24}$/i, "Invalid selection");

export const ticketCreateSchema = z.object({
  potholeId: potholeIdField,
  priority: z.preprocess(blankToUndefined, z.enum(["critical", "high", "medium", "low"]).optional()),
  note: z.preprocess(blankToUndefined, z.string().trim().max(500, "Keep the note under 500 characters").optional()),
});

export const TICKET_ACTIONS = ["assign", "start", "hold", "resume", "resolve", "verify", "reject", "note"];
export const MAX_REPAIR_COST = 10000000;

// One endpoint, one schema: the action says which fields matter.
export const ticketActionSchema = z
  .object({
    action: z.enum(TICKET_ACTIONS, { errorMap: () => ({ message: "Unknown action" }) }),
    teamId: z.preprocess(blankToUndefined, objectIdField.optional()),
    workerId: z.preprocess(blankToUndefined, objectIdField.optional()),
    note: z.preprocess(blankToUndefined, z.string().trim().max(500, "Keep the note under 500 characters").optional()),
    repairCost: z.preprocess(blankToUndefined, z.coerce.number({ invalid_type_error: "Enter the cost as a number" }).min(0, "The cost cannot be negative").max(MAX_REPAIR_COST, "That cost looks too high").optional()),
  })
  .superRefine((value, ctx) => {
    const need = (field, min, message) => {
      if (!value[field] || value[field].length < min) ctx.addIssue({ code: "custom", path: [field], message });
    };
    if (value.action === "assign" && !value.teamId) ctx.addIssue({ code: "custom", path: ["teamId"], message: "Choose a team" });
    if (value.action === "hold") need("note", 5, "Say why the work is paused (at least 5 characters)");
    if (value.action === "reject") need("note", 5, "Say what is still wrong (at least 5 characters)");
    if (value.action === "resolve") need("note", 5, "Describe the repair that was done (at least 5 characters)");
    if (value.action === "note") need("note", 2, "Write a note");
  });

export const ticketListSchema = z.object({
  status: z.preprocess(blankToUndefined, z.enum(["open", "assigned", "in_progress", "on_hold", "resolved", "closed"]).optional()),
  priority: z.preprocess(blankToUndefined, z.enum(["critical", "high", "medium", "low"]).optional()),
  q: z.preprocess(blankToUndefined, z.string().trim().max(40).optional()),
  overdue: z.preprocess(blankToUndefined, z.enum(["1"]).optional()),
  page: z.preprocess(blankToUndefined, z.coerce.number().int().min(1).max(10000).default(1)),
});

// ---- Inspections and vehicles (Stage 10) ----
export const inspectionCreateSchema = z.object({
  vehicleId: z.string({ required_error: "Choose a vehicle" }).trim().regex(/^[A-Za-z0-9-]{2,20}$/, "Choose a vehicle"),
  roadIds: z.array(objectIdField, { required_error: "Choose at least one road", invalid_type_error: "Choose at least one road" }).min(1, "Choose at least one road").max(12, "A drive can have at most 12 roads").refine((ids) => new Set(ids).size === ids.length, "Each road can be chosen only once"),
  scheduledFor: z.string({ required_error: "Choose the date" }).trim().refine((v) => !Number.isNaN(Date.parse(v)), "Choose a valid date"),
  officerId: z.preprocess(blankToUndefined, objectIdField.optional()),
});

export const INSPECTION_ACTIONS = ["start", "progress", "complete", "cancel"];
const kmField = z.preprocess(blankToUndefined, z.coerce.number({ invalid_type_error: "Enter a number" }).min(0, "Cannot be negative").max(100000, "That looks too high").optional());
export const inspectionActionSchema = z
  .object({
    action: z.enum(INSPECTION_ACTIONS, { errorMap: () => ({ message: "Unknown action" }) }),
    coveredKm: kmField,
    imagesCaptured: z.preprocess(blankToUndefined, z.coerce.number({ invalid_type_error: "Enter a whole number" }).int("Enter a whole number").min(0, "Cannot be negative").max(10000000, "That looks too high").optional()),
    note: z.preprocess(blankToUndefined, z.string().trim().max(300, "Keep the note under 300 characters").optional()),
  })
  .superRefine((value, ctx) => {
    if (value.action === "cancel" && (!value.note || value.note.length < 5)) ctx.addIssue({ code: "custom", path: ["note"], message: "Say why the drive is cancelled (at least 5 characters)" });
    if (value.action === "progress" && value.coveredKm === undefined && value.imagesCaptured === undefined) ctx.addIssue({ code: "custom", path: ["coveredKm"], message: "Enter the distance covered or the photos taken" });
  });

export const inspectionListSchema = z.object({
  status: z.preprocess(blankToUndefined, z.enum(["planned", "in_progress", "completed", "cancelled"]).optional()),
  q: z.preprocess(blankToUndefined, z.string().trim().max(40).optional()),
  page: z.preprocess(blankToUndefined, z.coerce.number().int().min(1).max(10000).default(1)),
});

const registration = z.string({ required_error: "Enter the registration number" }).trim().toUpperCase().min(5, "Enter the registration number").max(20, "At most 20 characters").regex(/^[A-Z0-9 -]+$/, "Use letters, numbers, spaces and dashes");
export const VEHICLE_MANUAL_STATUSES = ["available", "maintenance", "offline"];
export const vehicleCreateSchema = z.object({
  registrationNumber: registration,
  status: z.preprocess(blankToUndefined, z.enum(VEHICLE_MANUAL_STATUSES, { errorMap: () => ({ message: "Choose a status" }) }).default("available")),
  assignedOfficerId: z.preprocess(blankToUndefined, objectIdField.optional()),
});
export const vehicleUpdateSchema = z
  .object({
    registrationNumber: registration.optional(),
    status: z.enum(VEHICLE_MANUAL_STATUSES, { errorMap: () => ({ message: "Choose a status" }) }).optional(),
    assignedOfficerId: z.union([objectIdField, z.literal("none")]).optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), { message: "Nothing to change" });

// ---- Repair teams (Stage 11) ----
export const teamSchema = z.object({
  name: z.string({ required_error: "Enter a team name" }).trim().min(2, "Team name must be at least 2 characters").max(80, "Team name must be at most 80 characters"),
  leaderId: z.string({ required_error: "Choose the team leader" }).regex(/^[a-f\d]{24}$/i, "Choose the team leader"),
  memberIds: z.array(z.string().regex(/^[a-f\d]{24}$/i, "Invalid member")).max(30, "A team can have at most 30 members").default([]).refine((ids) => new Set(ids).size === ids.length, "Each person can be added only once"),
});

// Analytics period: how many days back from today.
export const ANALYTICS_RANGES = [30, 90, 180, 365];
export const analyticsQuerySchema = z.object({
  days: z.preprocess((v) => (v === undefined || v === "" || v === null ? 90 : Number(v)), z.number().refine((n) => ANALYTICS_RANGES.includes(n), { message: "days must be 30, 90, 180 or 365" })),
});

// Reports: which kind, and an optional date range (YYYY-MM-DD, both ends included).
export const REPORT_TYPES = ["potholes", "complaints", "tickets", "inspections"];
const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use the format YYYY-MM-DD").refine((v) => !Number.isNaN(Date.parse(v + "T00:00:00Z")) && new Date(v + "T00:00:00Z").toISOString().slice(0, 10) === v, "Not a real date");
const blankDay = (schema) => z.preprocess((v) => (v === "" || v === null ? undefined : v), schema.optional());
export const reportQuerySchema = z
  .object({
    type: z.enum(REPORT_TYPES, { errorMap: () => ({ message: "Choose a report" }) }),
    from: blankDay(isoDay),
    to: blankDay(isoDay),
    format: z.enum(["json", "csv"]).optional().default("json"),
  })
  .refine((d) => !d.from || !d.to || d.from <= d.to, { message: "The start date must not be after the end date", path: ["to"] });

// Assistant: one short question, plus the page the person is on (so "this ticket" can be understood).
export const chatSchema = z.object({
  message: z.string({ required_error: "Type a question" }).trim().min(1, "Type a question").max(500, "Keep the question under 500 characters"),
  page: z.string().max(200).optional().default(""),
});

// Notifications and search
export const notificationListSchema = z.object({
  filter: z.preprocess(blankToUndefined, z.enum(["all", "unread"]).optional().default("all")),
  page: z.preprocess(blankToUndefined, z.coerce.number().int().min(1).max(1000).optional().default(1)),
  limit: z.preprocess(blankToUndefined, z.coerce.number().int().min(1).max(50).optional().default(15)),
});
export const notificationPatchSchema = z.object({ read: z.boolean({ required_error: "Say whether it is read", invalid_type_error: "Say whether it is read" }) });
export const searchSchema = z.object({
  q: z.string({ required_error: "Type something to search for" }).trim().min(2, "Type at least 2 characters").max(60, "Use at most 60 characters"),
  limit: z.preprocess(blankToUndefined, z.coerce.number().int().min(1).max(20).optional().default(6)),
});

// Your own account (Settings)
export const profileSchema = z
  .object({ name: personName.optional(), phone: optionalPhone.optional() })
  .refine((d) => d.name !== undefined || d.phone !== undefined, { message: "Change at least one thing", path: ["name"] });
export const changePasswordSchema = z
  .object({
    currentPassword: z.string({ required_error: "Enter your current password" }).min(1, "Enter your current password").max(72),
    newPassword: password,
    confirmPassword: z.string({ required_error: "Repeat the new password" }).min(1, "Repeat the new password"),
  })
  .refine((d) => d.newPassword === d.confirmPassword, { message: "The two passwords do not match", path: ["confirmPassword"] })
  .refine((d) => d.newPassword !== d.currentPassword, { message: "Choose a password you have not used just now", path: ["newPassword"] });
export const preferencesSchema = z.object({
  mutedTypes: z.array(z.enum(NOTIFICATION_TYPES, { errorMap: () => ({ message: "Unknown notification type" }) }), { required_error: "Choose which types to hide" }).max(NOTIFICATION_TYPES.length).refine((a) => new Set(a).size === a.length, "Each type can only be listed once"),
});
