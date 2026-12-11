"use client";

import React from "react";
import { AuthGate } from "@/providers/auth-provider";

export default function MemberRouteLayout({ children }: { children: React.ReactNode }) {
  return <AuthGate allowedRoles={["MEMBER"]}>{children}</AuthGate>;
}
