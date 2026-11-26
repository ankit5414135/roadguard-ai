import PageHeader from "@/components/ui/PageHeader";
import BuildProgress from "@/components/dashboard/BuildProgress";
import DataOverview from "@/components/dashboard/DataOverview";
import AdminDashboard from "@/components/dashboard/AdminDashboard";
import OfficerDashboard from "@/components/dashboard/OfficerDashboard";
import WorkerDashboard from "@/components/dashboard/WorkerDashboard";
import CitizenDashboard from "@/components/dashboard/CitizenDashboard";
import { requirePermission } from "@/lib/authz";
import { can, PERMISSIONS } from "@/lib/permissions";
import { ROLES } from "@/lib/roles";
import { getAdminDashboard, getCitizenDashboard, getOfficerDashboard, getWorkerDashboard } from "@/services/dashboardService";
import { getRecordCounts } from "@/services/statsService";

export const metadata = { title: "Dashboard" };

const descriptions = {
  [ROLES.SUPER_ADMIN]: "The whole city at a glance.",
  [ROLES.MUNICIPAL_ADMIN]: "The whole city at a glance.",
  [ROLES.INSPECTION_OFFICER]: "What is waiting for your review, and your inspection drives.",
  [ROLES.FIELD_WORKER]: "Your repair jobs and your team.",
  [ROLES.CITIZEN]: "The road problems you reported and what happened to them.",
};

// Each role gets its own dashboard. The numbers are read from the database for the signed-in
// user only: a citizen's query is filtered by their id, so they can never see another person's data.
export default async function DashboardPage() {
  const user = await requirePermission(PERMISSIONS.DASHBOARD_VIEW);
  const firstName = user.name?.split(" ")[0] || "there";

  let view;
  let overview = null;

  if (user.role === ROLES.SUPER_ADMIN || user.role === ROLES.MUNICIPAL_ADMIN) {
    const [data, records] = await Promise.all([
      getAdminDashboard(),
      can(user.role, PERMISSIONS.DATA_OVERVIEW) ? getRecordCounts() : null,
    ]);
    view = <AdminDashboard data={data} />;
    overview = records;
  } else if (user.role === ROLES.INSPECTION_OFFICER) {
    view = <OfficerDashboard data={await getOfficerDashboard(user.id)} />;
  } else if (user.role === ROLES.FIELD_WORKER) {
    view = <WorkerDashboard data={await getWorkerDashboard(user.id)} />;
  } else {
    view = <CitizenDashboard data={await getCitizenDashboard(user.id)} />;
  }

  return (
    <>
      <PageHeader title={`Welcome, ${firstName}`} description={descriptions[user.role]} />
      {view}

      {overview && (
        <section aria-label="Database overview" className="mt-6">
          <DataOverview counts={overview.counts} hasDemoData={overview.hasDemoData} />
        </section>
      )}

      {overview && (
        <section aria-label="Build roadmap" className="mt-6">
          <BuildProgress />
        </section>
      )}
    </>
  );
}
