"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { io, type Socket } from "socket.io-client";
import { appEnv } from "@/config/env";
import { queryKeys } from "@/hooks/queries/query-keys";
import {
  type DashboardRealtimeEvent,
  RealtimeEventTracker,
  type RealtimeConnectionState,
  resolveInvalidationTargets,
} from "@/lib/realtime-events";
import { useAuth } from "@/providers/auth-provider";
import {
  getInMemoryAccessToken,
  refreshAccessTokenSingleFlight,
  subscribeAccessTokenChange,
} from "@/services/api-client";

interface RealtimeContextValue {
  connectionState: RealtimeConnectionState;
  lastSyncedAt: string | null;
  recordSnapshotVersion: (version: number | undefined) => void;
}

const RealtimeContext = createContext<RealtimeContextValue>({
  connectionState: "disabled",
  lastSyncedAt: null,
  recordSnapshotVersion: () => {},
});

const COALESCE_WINDOW_MS = 350;

export function RealtimeProvider({ children }: { children: React.ReactNode }) {
  const { status, user } = useAuth();
  const queryClient = useQueryClient();

  const [connectionState, setConnectionState] = useState<RealtimeConnectionState>(
    appEnv.socketEnabled ? "connecting" : "disabled",
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const trackerRef = useRef(new RealtimeEventTracker());
  const pendingEventTypesRef = useRef<Set<string>>(new Set());
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hadConnectedOnceRef = useRef(false);
  const lastVisibilityRefreshRef = useRef(0);

  const flushInvalidations = useCallback(() => {
    flushTimerRef.current = null;
    const types = Array.from(pendingEventTypesRef.current);
    pendingEventTypesRef.current.clear();
    if (types.length === 0) return;

    const targets = resolveInvalidationTargets(types);
    if (targets.dashboard) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    }
    if (targets.notifications) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
    }
    if (targets.groups) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.groups.all });
    }
    if (targets.members) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.members.all });
    }
    if (targets.obligations) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.obligations.all });
    }
    if (targets.announcements) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.announcements.all });
    }
    setLastSyncedAt(new Date().toISOString());
  }, [queryClient]);

  const scheduleCoalescedRefresh = useCallback(
    (eventType: string) => {
      pendingEventTypesRef.current.add(eventType);
      if (flushTimerRef.current) return;
      flushTimerRef.current = setTimeout(flushInvalidations, COALESCE_WINDOW_MS);
    },
    [flushInvalidations],
  );

  const recordSnapshotVersion = useCallback((version: number | undefined) => {
    trackerRef.current.recordRestSnapshotVersion(version);
    setLastSyncedAt(new Date().toISOString());
  }, []);

  useEffect(() => {
    if (status !== "authenticated" || !user) {
      if (flushTimerRef.current) {
        clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
      pendingEventTypesRef.current.clear();
      trackerRef.current.reset();
      hadConnectedOnceRef.current = false;
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setConnectionState(appEnv.socketEnabled ? "connecting" : "disabled");
      return;
    }

    if (!appEnv.socketEnabled || !appEnv.socketUrl) {
      setConnectionState("polling-fallback");
      return;
    }

    const token = getInMemoryAccessToken();
    if (!token) {
      setConnectionState("polling-fallback");
      return;
    }

    setConnectionState("connecting");

    const socket = io(`${appEnv.socketUrl}/realtime`, {
      path: "/socket.io",
      transports: appEnv.isDevelopment ? ["websocket", "polling"] : ["websocket"],
      withCredentials: false,
      auth: (cb) => cb({ token: getInMemoryAccessToken() }),
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 2_000,
      reconnectionDelayMax: 30_000,
      randomizationFactor: 0.4,
      timeout: 10_000,
    });

    socketRef.current = socket;

    socket.on("realtime:ready", (ready: { snapshotVersion?: number } | undefined) => {
      setConnectionState("live");
      setLastSyncedAt(new Date().toISOString());

      const serverVersion = ready?.snapshotVersion;
      const clientVersion = trackerRef.current.currentVersion;
      // On reconnect (or when server snapshot moved ahead while disconnected), reconcile via REST once.
      if (
        hadConnectedOnceRef.current ||
        (typeof serverVersion === "number" && clientVersion > 0 && serverVersion > clientVersion)
      ) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
        void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
      }
      hadConnectedOnceRef.current = true;
    });

    socket.on("dashboard:event", (event: DashboardRealtimeEvent) => {
      if (!trackerRef.current.shouldProcessEvent(event)) {
        return;
      }
      scheduleCoalescedRefresh(event.type);
    });

    socket.on("realtime:error", (payload: { code?: string } | undefined) => {
      const code = payload?.code;
      if (code === "TOKEN_EXPIRED" || code === "UNAUTHORIZED") {
        void refreshAccessTokenSingleFlight().then((nextToken) => {
          if (nextToken && socketRef.current === socket) {
            socket.connect();
          } else {
            setConnectionState("polling-fallback");
          }
        });
      } else if (code === "SESSION_REVOKED") {
        socket.disconnect();
        setConnectionState("disabled");
      }
    });

    socket.on("disconnect", (reason) => {
      if (reason === "io client disconnect") {
        return;
      }
      setConnectionState("reconnecting");
    });

    socket.on("connect_error", () => {
      setConnectionState((prev) => (prev === "live" ? "reconnecting" : "polling-fallback"));
    });

    socket.io.on("reconnect_attempt", () => {
      setConnectionState("reconnecting");
    });

    socket.io.on("reconnect_failed", () => {
      setConnectionState("polling-fallback");
    });

    const pendingTypes = pendingEventTypesRef.current;
    const unsubToken = subscribeAccessTokenChange((nextToken) => {
      if (!nextToken) {
        socket.disconnect();
        return;
      }
      if (socket.connected) {
        socket.emit("auth:refresh", { token: nextToken });
      }
    });

    return () => {
      unsubToken();
      if (flushTimerRef.current) {
        clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
      pendingTypes.clear();
      socket.disconnect();
      if (socketRef.current === socket) {
        socketRef.current = null;
      }
    };
  }, [queryClient, scheduleCoalescedRefresh, status, user]);

  // Recover missed updates when browser wakes or tab returns to foreground.
  useEffect(() => {
    if (status !== "authenticated" || typeof document === "undefined") {
      return;
    }
    const handleVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastVisibilityRefreshRef.current < 10_000) return;
      lastVisibilityRefreshRef.current = now;

      if (connectionState !== "live") {
        void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
        void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [connectionState, queryClient, status]);

  const value = useMemo<RealtimeContextValue>(
    () => ({
      connectionState,
      lastSyncedAt,
      recordSnapshotVersion,
    }),
    [connectionState, lastSyncedAt, recordSnapshotVersion],
  );

  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

export function useRealtime(): RealtimeContextValue {
  return useContext(RealtimeContext);
}
