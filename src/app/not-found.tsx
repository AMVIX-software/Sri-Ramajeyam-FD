import Link from "next/link";
import { PublicShell } from "@/components/layouts/PublicShell";

export default function NotFoundPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-md px-4 py-20 text-center space-y-4">
        <p className="text-5xl font-bold text-[#166534]">404</p>
        <h1 className="text-xl font-bold">Page Not Found / பக்கம் கிடைக்கவில்லை</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          The page you requested does not exist or has been moved.
        </p>
        <Link
          href="/"
          className="inline-flex rounded-xl bg-[#166534] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#14532D]"
        >
          Back to Home
        </Link>
      </div>
    </PublicShell>
  );
}
