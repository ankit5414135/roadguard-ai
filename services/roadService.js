import { ACTIVE_POTHOLE_STATUSES, ROAD_HEALTH_PENALTY } from "../lib/constants.js";
import { Pothole, Road } from "../models/index.js";

// Road health = 100 minus a penalty for each pothole still waiting for repair (never below 0).
// Call this whenever a pothole is created or its status changes, so the number never goes stale.
export async function recalculateRoadHealth(roadId) {
  if (!roadId) return null;
  const open = await Pothole.find({ road: roadId, status: { $in: ACTIVE_POTHOLE_STATUSES } }).select("severity").lean();
  const penalty = open.reduce((total, p) => total + (ROAD_HEALTH_PENALTY[p.severity] || 0), 0);
  const healthScore = Math.max(0, 100 - penalty);
  await Road.updateOne({ _id: roadId }, { $set: { healthScore } });
  return healthScore;
}
