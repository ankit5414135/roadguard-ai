import mongoose from "mongoose";
import { POTHOLE_SOURCES, POTHOLE_STATUSES, SEVERITIES } from "../lib/constants.js";
import { locationFields } from "./shared.js";

const { ObjectId } = mongoose.Schema.Types;

const potholeSchema = new mongoose.Schema(
  {
    potholeId: { type: String, required: true, unique: true }, // "PTH-1024"

    // We store only the address of the picture (a URL or file path), never the picture itself.
    // Big files do not belong inside MongoDB documents.
    image: { type: String, default: "" },

    severity: { type: String, enum: SEVERITIES, required: true },
    confidence: { type: Number, min: 0, max: 100 }, // AI confidence in percent (empty for manual reports)
    sizeLengthM: { type: Number, min: 0 }, // estimated size in metres
    sizeWidthM: { type: Number, min: 0 },

    latitude: { ...locationFields.latitude, required: true },
    longitude: { ...locationFields.longitude, required: true },
    road: { type: ObjectId, ref: "Road" },
    ward: { type: ObjectId, ref: "Ward" },

    status: { type: String, enum: POTHOLE_STATUSES, default: "detected" },
    source: { type: String, enum: POTHOLE_SOURCES, default: "ai_detection" },

    // Set when the pothole was saved from an AI detection scan (see services/detectionService.js)
    scan: { type: ObjectId, ref: "DetectionScan" },
    scanDetectionIndex: { type: Number, min: 0 },

    // Set when an officer verified a citizen complaint and this pothole was created from it
    originComplaint: { type: ObjectId, ref: "Complaint" },

    inspection: { type: ObjectId, ref: "Inspection" }, // set when found during an inspection drive
    detectedBy: { type: ObjectId, ref: "User" }, // the officer who uploaded / reported it
    detectedAt: { type: Date, default: Date.now },
    reviewedBy: { type: ObjectId, ref: "User" }, // the officer who confirmed or rejected it
    reviewedAt: { type: Date },

    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Indexes make the map filters and dashboard counts fast. Think of them as the index of a book.
potholeSchema.index({ status: 1, severity: 1 });
potholeSchema.index({ ward: 1 });
potholeSchema.index({ road: 1 });
potholeSchema.index({ detectedAt: -1 });
// The same detection of the same scan can become a pothole only once, whatever the timing.
// (This is the database-level guarantee behind the "already saved" check; sparse = ignore potholes without a scan.)
potholeSchema.index({ scan: 1, scanDetectionIndex: 1 }, { unique: true, sparse: true });
// One complaint can create at most one pothole, even if two officers press Verify at the same moment.
potholeSchema.index({ originComplaint: 1 }, { unique: true, sparse: true });

export default mongoose.models.Pothole || mongoose.model("Pothole", potholeSchema);
