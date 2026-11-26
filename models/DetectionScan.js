import mongoose from "mongoose";
import { DETECTION_MODEL, SCAN_STATUSES } from "../lib/detection.js";
import { SEVERITIES } from "../lib/constants.js";

const { ObjectId } = mongoose.Schema.Types;

// One uploaded photo and what the analyzer found in it.
// The photo itself lives on disk (or object storage later); here we keep only its address.
const detectionSchema = new mongoose.Schema(
  {
    // Where the pothole is inside the photo, in percent of the photo's width/height
    box: {
      x: { type: Number, min: 0, max: 100, required: true },
      y: { type: Number, min: 0, max: 100, required: true },
      width: { type: Number, min: 0, max: 100, required: true },
      height: { type: Number, min: 0, max: 100, required: true },
    },
    confidence: { type: Number, min: 0, max: 100, required: true },
    severity: { type: String, enum: SEVERITIES, required: true },
    sizeLengthM: { type: Number, min: 0 },
    sizeWidthM: { type: Number, min: 0 },
  },
  { _id: false }
);

const scanSchema = new mongoose.Schema(
  {
    scanId: { type: String, required: true, unique: true }, // "SCN-4001"
    uploadedBy: { type: ObjectId, ref: "User", required: true },

    imageUrl: { type: String, required: true }, // "/api/files/<uuid>.jpg"
    originalName: { type: String, default: "", maxlength: 200 },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    sha256: { type: String, required: true },

    model: { type: String, default: DETECTION_MODEL },
    simulated: { type: Boolean, default: false },
    analysisNote: { type: String, default: "" },
    processingMs: { type: Number, min: 0 },
    detections: [detectionSchema],

    // analyzed -> (saving) -> saved   "saving" only lasts while the potholes are being created
    status: { type: String, enum: SCAN_STATUSES, default: "analyzed" },
    potholes: [{ type: ObjectId, ref: "Pothole" }],
    road: { type: ObjectId, ref: "Road" },
    latitude: { type: Number, min: -90, max: 90 },
    longitude: { type: Number, min: -180, max: 180 },
    savedAt: { type: Date },
  },
  { timestamps: true }
);

scanSchema.index({ uploadedBy: 1, createdAt: -1 });
scanSchema.index({ createdAt: -1 });

export default mongoose.models.DetectionScan || mongoose.model("DetectionScan", scanSchema);
