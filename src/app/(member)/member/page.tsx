import { redirect } from "next/navigation";

/** Bare /member has no content of its own; send users to the member dashboard. */
export default function MemberIndexPage() {
  redirect("/member/dashboard");
}
