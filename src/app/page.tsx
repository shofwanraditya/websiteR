import { redirect } from "next/navigation";

import { getCurrentUser, homePathFor } from "@/server/auth/guards";

export default async function RootPage() {
  const user = await getCurrentUser();
  redirect(user ? homePathFor(user.role) : "/login");
}
