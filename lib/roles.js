// The five roles in the system. lib/permissions.js says what each role may do.
export const ROLES = {
  SUPER_ADMIN: "super_admin",
  MUNICIPAL_ADMIN: "municipal_admin",
  INSPECTION_OFFICER: "inspection_officer",
  FIELD_WORKER: "field_worker",
  CITIZEN: "citizen",
};

export const ROLE_LABELS = {
  super_admin: "Super Admin",
  municipal_admin: "Municipal Admin",
  inspection_officer: "Inspection Officer",
  field_worker: "Field Worker",
  citizen: "Citizen",
};

export function getRoleLabel(role) {
  return ROLE_LABELS[role] || "Unknown role";
}
