import mongoose from "mongoose";
import { SEVERITIES, TICKET_PRIORITIES, TICKET_SOURCES, TICKET_STATUSES } from "../lib/constants.js";
import { locationFields, timelineEntrySchema } from "./shared.js";

const { ObjectId } = mongoose.Schema.Types;

// A repair job. It is created from an AI detection, a verified complaint, or a manual report.
const ticketSchema = new mongoose.Schema(
  {
    ticketId: { type: String, required: true, unique: true }, // "TKT-3002"
    issue: { type: String, required: true, trim: true, maxlength: 160 }, // "Critical pothole"
    severity: { type: String, enum: SEVERITIES, required: true },
    priority: { type: String, enum: TICKET_PRIORITIES, required: true },
    source: { type: String, enum: TICKET_SOURCES, default: "ai_detection" },

    pothole: { type: ObjectId, ref: "Pothole" },
    // Holds the pothole's id while this ticket is not closed, and is removed on closing. The unique index below then
    // guarantees, at database level, that a pothole never has two open tickets (even if two officers click at once).
    activeFor: { type: ObjectId, ref: "Pothole" },
    complaint: { type: ObjectId, ref: "Complaint" },

    road: { type: ObjectId, ref: "Road" },
    ward: { type: ObjectId, ref: "Ward" },
    ...locationFields,

    assignedTeam: { type: ObjectId, ref: "Team" },
    assignedTo: { type: ObjectId, ref: "User" }, // the field worker doing the repair
    createdBy: { type: ObjectId, ref: "User" },

    status: { type: String, enum: TICKET_STATUSES, default: "open" },
    dueDate: { type: Date },
    repairCost: { type: Number, min: 0 }, // in rupees, filled in when the repair is done
    notes: [
      {
        text: { type: String, required: true, maxlength: 1000 },
        by: { type: ObjectId, ref: "User" },
        at: { type: Date, default: Date.now },
        _id: false,
      },
    ],

    beforePhoto: { type: String, default: "" },
    afterPhoto: { type: String, default: "" },

    // A field worker marks the repair "resolved"; an officer then verifies it, which closes the ticket.
    completedAt: { type: Date },
    verifiedBy: { type: ObjectId, ref: "User" },
    verifiedAt: { type: Date },

    timeline: [timelineEntrySchema],
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true }
);

ticketSchema.index({ status: 1 });
ticketSchema.index({ assignedTeam: 1, status: 1 });
ticketSchema.index({ dueDate: 1 });
ticketSchema.index({ pothole: 1 });
ticketSchema.index({ activeFor: 1 }, { unique: true, sparse: true });

export default mongoose.models.MaintenanceTicket || mongoose.model("MaintenanceTicket", ticketSchema);
