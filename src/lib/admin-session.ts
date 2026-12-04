import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "./auth";
import { isAdminRole } from "./admin-roles";

export async function requireAdminPage() {
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session) redirect("/admin/login");
  if (!isAdminRole(session.user.role)) {
    redirect("/admin/login?reason=forbidden");
  }
  return {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    role: session.user.role,
  };
}
