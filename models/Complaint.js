import mongoose from "mongoose";
import { COMPLAINT_CATEGORIES, COMPLAINT_STATUSES, SEVERITIES } from "../lib/constants.js";
import { locationFields, timelineEntrySchema } from "./shared.js";

const { ObjectId } = mongoose.Schema.Types;

const complaintSchema = new mongoose.Schema(
  {
    complaintId: { type: String, required: true, unique: true }, // "CMP-1024"
    reporter: { type: ObjectId, ref: "User", required: true }, // the citizen who submitted it

    category: { type: String, enum: COMPLAINT_CATEGORIES, required: true },
    description: { type: String, required: true, trim: true, maxlength: 1000 },
    image: { type: String, default: "" }, // address of the photo, not the photo itself

    ...locationFields,
    roadName: { type: String, trim: true, maxlength: 120 }, // what the citizen typed
    road: { type: ObjectId, ref: "Road" }, // matched by the system
    ward: { type: ObjectId, ref: "Ward" },

    // Filled in after the AI analysis step
    severity: { type: String, enum: SEVERITIES },
    aiConfidence: { type: Number, min: 0, max: 100 },

    status: { type: String, enum: COMPLAINT_STATUSES, default: "submitted" },
    timeline: [timelineEntrySchema], // every status change, oldest first

    // The relationship chain:  Complaint -> Pothole -> Ticket -> Team
    pothole: { type: ObjectId, ref: "Pothole" },
    assignedTeam: { type: ObjectId, ref: "Team" },

    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true }
);

complaintSchema.index({ reporter: 1, createdAt: -1 }); // "my complaints"
complaintSchema.index({ status: 1 });
complaintSchema.index({ ward: 1 });

export default mongoose.models.Complaint || mongoose.model("Complaint", complaintSchema);
