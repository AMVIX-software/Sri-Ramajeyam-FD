import { redirect } from "next/navigation";

/** Bare /admin has no content of its own; send users to the admin dashboard. */
export default function AdminIndexPage() {
  redirect("/admin/dashboard");
}
