// Counts the records in every collection. Used by the dashboard "Database overview"
// card and by `npm run db:status`. Relative imports (not "@/") so plain Node can run it too.

import { connectDB } from "../lib/db.js";
import { ChatConversation, Complaint, DetectionScan, Inspection, Notification, Pothole, Road, Team, Ticket, User, Vehicle, Ward } from "../models/index.js";

export async function getRecordCounts() {
  await connectDB();

  const [users, wards, roads, teams, vehicles, inspections, potholes, complaints, tickets, notifications, conversations, scans, demoPotholes] =
    await Promise.all([
      User.countDocuments(),
      Ward.countDocuments(),
      Road.countDocuments(),
      Team.countDocuments(),
      Vehicle.countDocuments(),
      Inspection.countDocuments(),
      Pothole.countDocuments(),
      Complaint.countDocuments(),
      Ticket.countDocuments(),
      Notification.countDocuments(),
      ChatConversation.countDocuments(),
      DetectionScan.countDocuments(),
      Pothole.countDocuments({ isDemo: true }),
    ]);

  return {
    counts: { users, wards, roads, teams, vehicles, inspections, potholes, complaints, tickets, notifications, conversations, scans },
    // true when the data in the database was created by `npm run seed`
    hasDemoData: demoPotholes > 0,
  };
}
