import mongoose from "mongoose";
import { VEHICLE_STATUSES } from "../lib/constants.js";

// A road inspection vehicle that carries the camera.
const vehicleSchema = new mongoose.Schema(
  {
    vehicleId: { type: String, required: true, unique: true, trim: true }, // "RV-104"
    registrationNumber: { type: String, required: true, unique: true, trim: true },
    assignedOfficer: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    status: { type: String, enum: VEHICLE_STATUSES, default: "available" },
    currentRoute: { type: String, default: "" },
    lastInspectionAt: { type: Date },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.models.Vehicle || mongoose.model("Vehicle", vehicleSchema);
