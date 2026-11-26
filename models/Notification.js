import mongoose from "mongoose";
import { NOTIFICATION_TYPES } from "../lib/constants.js";

// A message for ONE user ("Ticket TKT-3002 was assigned to your team").
const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    title: { type: String, required: true, maxlength: 120 },
    message: { type: String, default: "", maxlength: 300 },
    link: { type: String, default: "" }, // page to open when clicked, e.g. "/tickets/TKT-3002"
    read: { type: Boolean, default: false },
    dedupeKey: { type: String }, // e.g. "overdue:TKT-3001": the same reminder is never sent to the same person twice
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true }
);

notificationSchema.index({ user: 1, dedupeKey: 1 }, { unique: true, sparse: true }); // database-level guard against duplicate reminders
notificationSchema.index({ user: 1, read: 1, createdAt: -1 }); // "my unread notifications, newest first"

export default mongoose.models.Notification || mongoose.model("Notification", notificationSchema);
