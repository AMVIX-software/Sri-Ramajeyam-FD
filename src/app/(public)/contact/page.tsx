"use client";

import React from "react";
import { Mail, Phone, MapPin, Clock } from "lucide-react";
import { PublicShell } from "@/components/layouts/PublicShell";
import { Card, CardContent } from "@/components/ui/primitives";
import { useAppPreferences } from "@/i18n/I18nContext";

export default function ContactPage() {
  const { locale } = useAppPreferences();
  const isTa = locale === "ta";

  return (
    <PublicShell>
      <div className="mx-auto max-w-3xl px-4 sm:px-6 py-10">
        <Card>
          <CardContent className="space-y-5">
            <div>
              <h1 className="text-2xl font-bold text-[var(--text-primary)]">
                {isTa ? "நிர்வாகியைத் தொடர்பு கொள்ள" : "Contact Group Administration"}
              </h1>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                {isTa
                  ? "கணக்கு அணுகல், கடவுச்சொல் மீட்டமைப்பு அல்லது குழு விவரங்களுக்கு நிர்வாகியைத் தொடர்பு கொள்ளவும்."
                  : "For invitation credentials, password resets, or group inquiries, please contact your Sri Ramajeyam Chit & Savings group administrator directly."}
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--border-soft)] p-4 flex items-start gap-3">
                <Phone className="h-5 w-5 text-[#166534] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-[var(--text-secondary)]">Member Support</p>
                  <p className="text-sm font-semibold">Contact Authorized Group Admin</p>
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border-soft)] p-4 flex items-start gap-3">
                <Mail className="h-5 w-5 text-[#166534] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-[var(--text-secondary)]">Portal Policy</p>
                  <p className="text-sm font-semibold">Invitation-Only Private Access</p>
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border-soft)] p-4 flex items-start gap-3">
                <MapPin className="h-5 w-5 text-[#166534] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-[var(--text-secondary)]">Region</p>
                  <p className="text-sm font-semibold">Tamil Nadu, India (IST)</p>
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border-soft)] p-4 flex items-start gap-3">
                <Clock className="h-5 w-5 text-[#166534] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-[var(--text-secondary)]">Operating Hours (IST)</p>
                  <p className="text-sm font-semibold">Mon–Sat, 09:30 AM – 06:30 PM</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </PublicShell>
  );
}
