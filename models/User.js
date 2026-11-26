import mongoose from "mongoose";
import { ROLES } from "../lib/roles.js";
import { NOTIFICATION_TYPES } from "../lib/constants.js";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },

    // We never store the real password, only a bcrypt hash.
    // select:false means queries do NOT return it unless we ask with .select("+passwordHash").
    passwordHash: { type: String, required: true, select: false },

    phone: { type: String, trim: true, default: "" },
    role: { type: String, enum: Object.values(ROLES), default: ROLES.CITIZEN },
    status: { type: String, enum: ["active", "disabled"], default: "active" },
    image: { type: String, default: "" },
    isDemo: { type: Boolean, default: false },
    lastLoginAt: { type: Date },
    // Sign-ins that started before this moment are no longer valid (set when the password changes or you "sign out everywhere")
    sessionsValidAfter: { type: Date },
    // Notification types this person chose not to see (hidden in the bell, the list and the dashboard; never deleted)
    mutedNotificationTypes: { type: [{ type: String, enum: NOTIFICATION_TYPES }], default: [] },

    // Password reset: we store a HASH of the token, so a database leak cannot be used to reset passwords.
    resetTokenHash: { type: String, select: false },
    resetTokenExpires: { type: Date, select: false },
  },
  { timestamps: true } // adds createdAt and updatedAt automatically
);

// In development the file reloads; reuse the model if it already exists.
export default mongoose.models.User || mongoose.model("User", userSchema);
