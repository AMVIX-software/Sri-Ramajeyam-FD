export interface DashboardRealtimeEvent {
  eventId: string;
  type: string;
  groupId: string | null;
  affectedMemberIds: string[];
  snapshotVersion: number;
  occurredAt: string;
}

export type RealtimeConnectionState =
  | "disabled"
  | "connecting"
  | "live"
  | "reconnecting"
  | "polling-fallback";

const MAX_SEEN_EVENT_IDS = 200;

/**
 * Pure tracker for deduplicating Socket.IO eventIds and rejecting stale out-of-order snapshot versions.
 */
export class RealtimeEventTracker {
  private readonly seenOrder: string[] = [];
  private readonly seenSet = new Set<string>();
  private lastSnapshotVersion = 0;

  get currentVersion(): number {
    return this.lastSnapshotVersion;
  }

  recordRestSnapshotVersion(version: number | undefined): void {
    if (typeof version === "number" && Number.isFinite(version) && version > this.lastSnapshotVersion) {
      this.lastSnapshotVersion = version;
    }
  }

  shouldProcessEvent(event: DashboardRealtimeEvent): boolean {
    if (!event || typeof event.eventId !== "string" || !event.eventId) {
      return false;
    }
    if (this.seenSet.has(event.eventId)) {
      return false;
    }

    this.seenSet.add(event.eventId);
    this.seenOrder.push(event.eventId);
    if (this.seenOrder.length > MAX_SEEN_EVENT_IDS) {
      const oldest = this.seenOrder.shift();
      if (oldest) this.seenSet.delete(oldest);
    }

    if (
      typeof event.snapshotVersion === "number" &&
      Number.isFinite(event.snapshotVersion) &&
      event.snapshotVersion > 0 &&
      event.snapshotVersion <= this.lastSnapshotVersion
    ) {
      return false;
    }

    if (typeof event.snapshotVersion === "number" && event.snapshotVersion > this.lastSnapshotVersion) {
      this.lastSnapshotVersion = event.snapshotVersion;
    }

    return true;
  }

  reset(): void {
    this.seenOrder.length = 0;
    this.seenSet.clear();
    this.lastSnapshotVersion = 0;
  }
}

export interface InvalidationTargets {
  dashboard: boolean;
  notifications: boolean;
  groups: boolean;
  members: boolean;
  obligations: boolean;
  announcements: boolean;
}

export function resolveInvalidationTargets(eventTypes: Iterable<string>): InvalidationTargets {
  const targets: InvalidationTargets = {
    dashboard: false,
    notifications: false,
    groups: false,
    members: false,
    obligations: false,
    announcements: false,
  };

  for (const type of eventTypes) {
    targets.dashboard = true;
    targets.notifications = true;
    if (type.startsWith("enrollment.") || type.startsWith("group.")) {
      targets.groups = true;
      targets.obligations = true;
    } else if (type.startsWith("member.")) {
      targets.members = true;
    } else if (type.startsWith("obligation.") || type.startsWith("collection.")) {
      targets.obligations = true;
      targets.groups = true;
    } else if (type.startsWith("payout.") || type.startsWith("maturity.")) {
      targets.groups = true;
    } else if (type === "announcement.published") {
      targets.announcements = true;
    }
  }

  return targets;
}
