import PageHeader from "@/components/ui/PageHeader";
import RoadMap from "@/components/map/RoadMap";
import { requirePermission } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";
import { mapFilterSchema } from "@/lib/validators";
import { getMapFilterOptions, getVisibleStatuses } from "@/services/mapService";

export const metadata = { title: "Road Map" };

const descriptions = {
  staff: "Every detected pothole in the city. Confirm or reject new detections straight from the map.",
  public: "Potholes confirmed by inspection officers, and what is being done about them.",
};

// The page only prepares the filter options and the starting filters (from the address, e.g. ?severity=critical).
// The potholes themselves are loaded by the browser from /api/map/potholes, so changing a filter needs no page reload.
export default async function MapPage({ searchParams }) {
  const user = await requirePermission(PERMISSIONS.MAP_VIEW);
  const params = await searchParams;
  const flat = Object.fromEntries(Object.entries(params).map(([key, value]) => [key, Array.isArray(value) ? value[0] : value]));

  // Ignore a hand-edited address with nonsense in it instead of crashing
  const parsed = mapFilterSchema.safeParse(flat);
  const f = parsed.success ? parsed.data : { severity: [], status: [] };
  const initialFilters = {
    severity: f.severity || [],
    status: f.status || [],
    ward: f.ward ? String(f.ward) : "",
    road: f.road || "",
    days: f.days ? String(f.days) : "",
    q: f.q || "",
  };
  const focus = /^PTH-\d{4,}$/.test(flat.pothole || "") ? flat.pothole : null;

  const options = await getMapFilterOptions();
  const statusOptions = getVisibleStatuses(user.role);
  const staff = statusOptions.includes("detected");

  return (
    <>
      <PageHeader title="Road Map" description={staff ? descriptions.staff : descriptions.public} />
      <RoadMap options={options} statusOptions={statusOptions} initialFilters={initialFilters} focusPotholeId={focus} />
    </>
  );
}
