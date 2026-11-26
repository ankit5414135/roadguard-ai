// One place to import every model:   import { Pothole, Ticket } from "@/models";
// Importing from here also registers ALL models, which Mongoose needs for .populate()
// (for example loading a pothole together with its road and ward).

export { default as User } from "./User.js";
export { default as Ward } from "./Ward.js";
export { default as Road } from "./Road.js";
export { default as Team } from "./Team.js";
export { default as Vehicle } from "./Vehicle.js";
export { default as Inspection } from "./Inspection.js";
export { default as Pothole } from "./Pothole.js";
export { default as Complaint } from "./Complaint.js";
export { default as Ticket } from "./MaintenanceTicket.js";
export { default as DetectionScan } from "./DetectionScan.js";
export { default as Notification } from "./Notification.js";
export { default as ChatConversation } from "./ChatConversation.js";
export { default as Counter } from "./Counter.js";
export { default as Upload } from "./Upload.js";
