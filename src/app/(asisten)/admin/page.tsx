import { redirect } from "next/navigation";

import { STAFF_ROLES, requireRole } from "@/server/auth/guards";

export default async function AdminIndex() {
  await requireRole(STAFF_ROLES);
  redirect("/admin/modul");
}
