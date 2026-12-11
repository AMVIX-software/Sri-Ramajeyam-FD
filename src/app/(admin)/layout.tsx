"use client";

import React from "react";
import { AuthGate } from "@/providers/auth-provider";

export default function AdminRouteLayout({ children }: { children: React.ReactNode }) {
  return <AuthGate allowedRoles={["ADMIN"]}>{children}</AuthGate>;
}
