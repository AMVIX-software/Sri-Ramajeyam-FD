"use client";

import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { appEnv } from "@/config/env";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useRealtime } from "@/providers/realtime-provider";
import { dashboardService, type ReportFilterParams } from "@/services/reports.service";

export function useAdminDashboardOverview(filters: ReportFilterParams) {
  const { connectionState, recordSnapshotVersion } = useRealtime();
  const isLive = connectionState === "live";

  const query = useQuery({
    queryKey: queryKeys.dashboard.adminOverview(filters as Record<string, unknown>),
    queryFn: () => dashboardService.getAdminOverview(filters),
    refetchInterval: isLive ? false : appEnv.dashboardFallbackPollMs,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: !isLive,
    staleTime: isLive ? 30_000 : 15_000,
  });

  useEffect(() => {
    if (query.data?.version !== undefined) {
      recordSnapshotVersion(query.data.version);
    }
  }, [query.data?.version, recordSnapshotVersion]);

  return {
    ...query,
    connectionState,
  };
}

export function useMemberDashboardOverview() {
  const { connectionState, recordSnapshotVersion } = useRealtime();
  const isLive = connectionState === "live";

  const query = useQuery({
    queryKey: queryKeys.dashboard.memberOverview(),
    queryFn: () => dashboardService.getMemberOverview(),
    refetchInterval: isLive ? false : appEnv.dashboardFallbackPollMs,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: !isLive,
    staleTime: isLive ? 30_000 : 15_000,
  });

  useEffect(() => {
    if (query.data?.version !== undefined) {
      recordSnapshotVersion(query.data.version);
    }
  }, [query.data?.version, recordSnapshotVersion]);

  return {
    ...query,
    connectionState,
  };
}
