import { createHash } from "node:crypto";
import { connectDB } from "../lib/db.js";
import { ALLOWED_IMAGE_TYPES, DETECTION_MODEL } from "../lib/detection.js";
import { generateId } from "../lib/ids.js";
import { DetectionScan, Inspection, Notification, Pothole, Road, User } from "../models/index.js";
import { findAttachableDrive } from "./inspectionService.js";
import { recalculateRoadHealth } from "./roadService.js";
import { saveUpload } from "./fileStorage.js";
import { analyzePhoto } from "./potholeDetector.js";

// ---------------------------------------------------------------------------------------------
// THE ANALYZER  (real image analysis, see services/potholeDetector.js)
//
// The photo's pixels are analysed: dark, compact hollows on a road surface are reported as potholes.
// It is not a trained neural network. To plug a trained model in later, replace analyzePhoto() in
// potholeDetector.js and keep its return shape. Nothing else in the app needs to change.
// ---------------------------------------------------------------------------------------------
const round1 = (n) => Math.round(n * 10) / 10;

// Assumed camera view used to turn "percent of the photo" into metres: 6 m wide, 4 m deep.
const VIEW_WIDTH_M = 6;
const VIEW_DEPTH_M = 4;

function severityFromArea(areaPercent) {
  if (areaPercent >= 520) return "critical";
  if (areaPercent >= 340) return "high";
  if (areaPercent >= 190) return "medium";
  return "low";
}

export async function analyzeImage(buffer) {
  const sha256 = createHash("sha256").update(buffer).digest("hex");
  let result;
  try {
    result = await analyzePhoto(buffer);
  } catch {
    result = { roadFound: false, note: "The photo could not be read as an image.", detections: [] };
  }
  const detections = result.detections.map(({ box, confidence }) => ({
    box, confidence,
    severity: severityFromArea(box.width * box.height),
    sizeLengthM: round1((box.width / 100) * VIEW_WIDTH_M),
    sizeWidthM: round1((box.height / 100) * VIEW_DEPTH_M),
  }));
  return { sha256, detections, roadFound: result.roadFound, note: result.note };
}

// ---------------------------------------------------------------------------------------------
// Scans
// ---------------------------------------------------------------------------------------------
const SEES_ALL = ["super_admin", "municipal_admin"];
const seesAll = (user) => SEES_ALL.includes(user.role);

// Plain object for JSON and for client components.
function serialize(scan, potholeIds = []) {
  return {
    id: String(scan._id),
    scanId: scan.scanId,
    imageUrl: scan.imageUrl,
    originalName: scan.originalName,
    status: scan.status,
    model: scan.model,
    simulated: scan.simulated,
    analysisNote: scan.analysisNote || "",
    processingMs: scan.processingMs,
    createdAt: scan.createdAt,
    savedAt: scan.savedAt,
    uploadedBy: scan.uploadedBy?.name ? { id: String(scan.uploadedBy._id), name: scan.uploadedBy.name } : { id: String(scan.uploadedBy) },
    detections: scan.detections.map((d) => ({
      box: { x: d.box.x, y: d.box.y, width: d.box.width, height: d.box.height },
      confidence: d.confidence, severity: d.severity, sizeLengthM: d.sizeLengthM, sizeWidthM: d.sizeWidthM,
    })),
    potholeIds,
    latitude: scan.latitude,
    longitude: scan.longitude,
  };
}

// buffer has already been checked for type and size by the caller (the API route).
export async function createScan(user, { buffer, mimeType, originalName }) {
  await connectDB();
  const started = performance.now();
  const { sha256, detections, note } = await analyzeImage(buffer);
  const processingMs = Math.round(performance.now() - started);

  const { url } = await saveUpload(buffer, ALLOWED_IMAGE_TYPES[mimeType]);
  const scan = await DetectionScan.create({
    scanId: await generateId("scan"),
    uploadedBy: user.id,
    imageUrl: url,
    originalName: String(originalName || "").slice(0, 200),
    mimeType,
    sizeBytes: buffer.length,
    sha256,
    model: DETECTION_MODEL,
    simulated: false,
    analysisNote: note || "",
    processingMs,
    detections,
  });
  return serialize(scan);
}

// Admins see every scan; officers only their own.
export async function listScans(user, limit = 20) {
  await connectDB();
  const filter = seesAll(user) ? {} : { uploadedBy: user.id };
  const scans = await DetectionScan.find(filter).sort({ createdAt: -1 }).limit(limit).populate("uploadedBy", "name").lean();
  return scans.map((scan) => serialize(scan));
}

// Returns null when it does not exist OR is not yours (so we never reveal other people's scan ids).
export async function getScan(user, scanId) {
  await connectDB();
  const scan = await DetectionScan.findOne({ scanId }).populate("uploadedBy", "name").lean();
  if (!scan) return null;
  if (!seesAll(user) && String(scan.uploadedBy._id) !== user.id) return null;

  const potholes = scan.potholes?.length ? await Pothole.find({ _id: { $in: scan.potholes } }).select("potholeId").lean() : [];
  const road = scan.road ? await Road.findById(scan.road).select("name").lean() : null;
  return { ...serialize(scan, potholes.map((p) => p.potholeId).sort()), roadName: road?.name };
}

const toRad = (deg) => (deg * Math.PI) / 180;
function distanceKm(lat1, lon1, lat2, lon2) {
  const a = Math.sin(toRad(lat2 - lat1) / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(toRad(lon2 - lon1) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}
export const MAX_DISTANCE_FROM_ROAD_KM = 15;

// Turns the chosen detections into real pothole records.
// Returns { error, status } for business-rule problems, or { scan } on success.
export async function saveScanAsPotholes(user, scanId, { roadId, latitude, longitude, detections: chosen, inspectionId }) {
  await connectDB();

  const scan = await DetectionScan.findOne({ scanId });
  if (!scan || (!seesAll(user) && String(scan.uploadedBy) !== user.id)) return { error: "Scan not found.", status: 404 };

  const unique = [...new Set(chosen)];
  if (unique.some((index) => index >= scan.detections.length)) return { error: "One of the selected detections does not exist.", status: 400 };

  const road = await Road.findById(roadId).lean();
  if (!road) return { error: "That road does not exist.", status: 400 };
  if (road.latitude != null && distanceKm(latitude, longitude, road.latitude, road.longitude) > MAX_DISTANCE_FROM_ROAD_KM) {
    return { error: `That location is more than ${MAX_DISTANCE_FROM_ROAD_KM} km from ${road.name}. Check the coordinates or choose another road.`, status: 400 };
  }

  // Optional: count these potholes for a running inspection drive (checked before anything is saved)
  let drive = null;
  if (inspectionId) {
    const found = await findAttachableDrive(user, inspectionId);
    if (found.error) return { error: found.error, status: found.status };
    drive = found.drive;
  }

  // Claim the scan atomically: if two people press Save at the same moment, only one wins.
  const claim = await DetectionScan.updateOne({ _id: scan._id, status: "analyzed" }, { $set: { status: "saving" } });
  if (claim.modifiedCount !== 1) return { error: "The detections of this scan were already saved.", status: 409 };

  try {
    const created = [];
    for (const index of unique.sort((a, b) => a - b)) {
      const d = scan.detections[index];
      created.push(
        await Pothole.create({
          potholeId: await generateId("pothole"),
          image: scan.imageUrl,
          severity: d.severity,
          confidence: d.confidence,
          sizeLengthM: d.sizeLengthM,
          sizeWidthM: d.sizeWidthM,
          latitude, longitude,
          road: road._id,
          ward: road.ward,
          status: "detected",
          source: "ai_detection",
          detectedBy: user.id,
          detectedAt: new Date(),
          scan: scan._id,
          scanDetectionIndex: index,
          inspection: drive?._id,
        })
      );
    }

    await DetectionScan.updateOne(
      { _id: scan._id },
      { $set: { status: "saved", potholes: created.map((p) => p._id), road: road._id, latitude, longitude, savedAt: new Date() } }
    );

    await recalculateRoadHealth(road._id); // new potholes lower the road's health score
    if (drive) await Inspection.updateOne({ _id: drive._id }, { $inc: { potholesFound: created.length, imagesCaptured: 1 }, $set: { lastSyncAt: new Date() } });

    // Tell the admins about every critical pothole
    const critical = created.filter((p) => p.severity === "critical");
    if (critical.length) {
      const admins = await User.find({ role: { $in: ["municipal_admin", "super_admin"] }, status: "active" }).select("_id").lean();
      await Notification.create(
        admins.flatMap((admin) =>
          critical.map((p) => ({
            user: admin._id, type: "critical_pothole", title: `Critical pothole ${p.potholeId}`,
            message: `${road.name}. Found in scan ${scan.scanId}.`, link: `/detection/${scan.scanId}`,
          }))
        )
      );
    }
  } catch (error) {
    // Duplicate key = another request already saved one of these detections. Leave its work alone.
    if (error?.code === 11000) return { error: "The detections of this scan were already saved.", status: 409 };
    // Roll back the claim so the user can try again. Potholes already created stay (they are valid records).
    await DetectionScan.updateOne({ _id: scan._id, status: "saving" }, { $set: { status: "analyzed" } });
    throw error;
  }

  return { scan: await getScan(user, scanId) };
}

