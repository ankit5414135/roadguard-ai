// The build roadmap. Shown on the Stage 1 dashboard so you can see progress.
// Change `currentStage` as you finish each stage.
export const currentStage = 18;

export const stages = [
  { number: 1, title: "Foundation", summary: "Layout, theme, sidebar, header, landing page" },
  { number: 2, title: "Authentication", summary: "Login, register, logout, password reset" },
  { number: 3, title: "Authorization", summary: "Roles, permissions, protected routes and APIs" },
  { number: 4, title: "Database", summary: "MongoDB + Mongoose models and demo data" },
  { number: 5, title: "Dashboards", summary: "Role-specific dashboards with real data" },
  { number: 6, title: "AI Detection", summary: "Upload, validation, mock AI service, results" },
  { number: 7, title: "Road Map", summary: "Interactive Leaflet map, markers, filters" },
  { number: 8, title: "Complaints", summary: "Citizen reports, details, timeline, statuses" },
  { number: 9, title: "Maintenance Tickets", summary: "Tickets, assignment, Kanban, field worker flow" },
  { number: 10, title: "Inspections", summary: "Vehicles, routes, inspections, uploads" },
  { number: 11, title: "Teams & Users", summary: "Team and user management" },
  { number: 12, title: "Analytics", summary: "Charts, ward and team analytics, road health" },
  { number: 13, title: "Reports", summary: "Generate, download and print reports" },
  { number: 14, title: "AI Chatbot", summary: "Floating, role-aware assistant" },
  { number: 15, title: "Notifications & Search", summary: "Unread counts and global search" },
  { number: 16, title: "Profile & Settings", summary: "Account, notifications, system settings" },
  { number: 17, title: "Final Polish", summary: "Skeletons, accessibility, performance" },
  { number: 18, title: "Deployment", summary: "GitHub, MongoDB Atlas, Vercel" },
];

export function getStageStatus(stageNumber) {
  if (stageNumber <= currentStage) return "done";
  if (stageNumber === currentStage + 1) return "next";
  return "upcoming";
}
