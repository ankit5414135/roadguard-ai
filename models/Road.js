import mongoose from "mongoose";
import { ROAD_TYPES } from "../lib/constants.js";
import { locationFields } from "./shared.js";

const roadSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    ward: { type: mongoose.Schema.Types.ObjectId, ref: "Ward", required: true },
    roadType: { type: String, enum: ROAD_TYPES, default: "local" },
    lengthKm: { type: Number, min: 0, default: 0 },
    // 0 (very bad) to 100 (perfect). Recalculated from the potholes on the road.
    healthScore: { type: Number, min: 0, max: 100, default: 100 },
    ...locationFields, // a point in the middle of the road, used to place new reports
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true }
);

roadSchema.index({ ward: 1 });
roadSchema.index({ name: 1 });

export default mongoose.models.Road || mongoose.model("Road", roadSchema);
