import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { PublicShell } from "@/components/layouts/PublicShell";

export default function UnauthorizedPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-md px-4 py-20 text-center space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-[#DC2626]">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h1 className="text-2xl font-bold">403 — Access Restricted</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          You do not have permission to view this resource. Members can only access their own financial records.
        </p>
        <div className="pt-2 flex justify-center gap-3">
          <Link
            href="/login"
            className="rounded-xl bg-[#166534] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#14532D]"
          >
            Return to Sign In
          </Link>
        </div>
      </div>
    </PublicShell>
  );
}
