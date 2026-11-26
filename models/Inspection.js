import mongoose from "mongoose";
import { INSPECTION_STATUSES } from "../lib/constants.js";
import { timelineEntrySchema } from "./shared.js";

// One drive of an inspection vehicle along a route.
const inspectionSchema = new mongoose.Schema(
  {
    inspectionId: { type: String, required: true, unique: true }, // "INS-2001"
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: "Vehicle", required: true },
    officer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    routeName: { type: String, required: true, trim: true }, // "Jalandhar Road → GT Road"
    roads: [{ type: mongoose.Schema.Types.ObjectId, ref: "Road" }], // the roads of the route, in driving order
    totalKm: { type: Number, min: 0, default: 0 },
    coveredKm: { type: Number, min: 0, default: 0 },
    imagesCaptured: { type: Number, min: 0, default: 0 },
    potholesFound: { type: Number, min: 0, default: 0 },
    status: { type: String, enum: INSPECTION_STATUSES, default: "planned" },
    scheduledFor: { type: Date },
    startedAt: { type: Date },
    completedAt: { type: Date },
    lastSyncAt: { type: Date },
    timeline: [timelineEntrySchema], // planned, started, completed ...: every status change
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true, toJSON: { virtuals: true } }
);

// Calculated on the fly, never stored: 32.8 km of 40 km  ->  82
inspectionSchema.virtual("progressPercent").get(function () {
  return this.totalKm > 0 ? Math.min(100, Math.round((this.coveredKm / this.totalKm) * 100)) : 0;
});

inspectionSchema.index({ status: 1 });
inspectionSchema.index({ officer: 1 });

export default mongoose.models.Inspection || mongoose.model("Inspection", inspectionSchema);
