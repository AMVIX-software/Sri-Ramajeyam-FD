"use client";

import React from "react";
import { PublicShell } from "@/components/layouts/PublicShell";
import { Card, CardContent } from "@/components/ui/primitives";
import { useAppPreferences } from "@/i18n/I18nContext";

export default function PrivacyPage() {
  const { locale } = useAppPreferences();
  const isTa = locale === "ta";

  return (
    <PublicShell>
      <div className="mx-auto max-w-3xl px-4 sm:px-6 py-10">
        <Card>
          <CardContent className="space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">
              {isTa ? "தனியுரிமைக் கொள்கை (Privacy Policy)" : "Privacy Policy"}
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Last Updated: 08/12/2026 • Sri Ramajeyam Private Savings Group
            </p>
            <p>
              Sri Ramajeyam is a closed, invitation-only internal record-keeping portal for registered members of our private chit and savings groups in Tamil Nadu, India. We do not operate a public lending marketplace or sell financial products.
            </p>
            <h2 className="text-base font-semibold text-[var(--text-primary)] pt-2">
              1. Information Collected
            </h2>
            <p>
              Only operational member details required for group administration are recorded: full name, registered mobile number, optional email/address, group enrollment slots, manually recorded payment receipts, and payout confirmations. We do not collect Aadhaar, PAN, or government identity scans.
            </p>
            <h2 className="text-base font-semibold text-[var(--text-primary)] pt-2">
              2. Data Isolation & Security
            </h2>
            <p>
              Member accounts are strictly isolated so members can view only their own ledger entries and receipts. Passwords are stored using cryptographic hashing (`Argon2id`/`bcrypt`), and session tokens are protected with `HttpOnly` cookies.
            </p>
            <h2 className="text-base font-semibold text-[var(--text-primary)] pt-2">
              3. Third-Party Sharing
            </h2>
            <p>
              Member records are never sold or shared with third-party advertisers. Future optional WhatsApp notifications will remain disabled until explicitly approved and enabled by the group administrator.
            </p>
          </CardContent>
        </Card>
      </div>
    </PublicShell>
  );
}
