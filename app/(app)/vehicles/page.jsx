import PageHeader from "@/components/ui/PageHeader";
import VehicleTable from "@/components/inspections/VehicleTable";
import { requireUser } from "@/lib/authz";
import { can, PERMISSIONS } from "@/lib/permissions";
import { listVehicles } from "@/services/inspectionService";

export const metadata = { title: "Vehicles" };

export default async function VehiclesPage() {
  const user = await requireUser();
  const { vehicles, officers } = await listVehicles();
  const canManage = can(user.role, PERMISSIONS.VEHICLES_MANAGE);
  return (
    <>
      <PageHeader title="Inspection vehicles" description={canManage ? "Vehicles that carry the road camera. Add vehicles, change their status or assign an officer." : "Vehicles that carry the road camera and who they are assigned to."} />
      <VehicleTable vehicles={vehicles} officers={officers} canManage={canManage} />
    </>
  );
}
