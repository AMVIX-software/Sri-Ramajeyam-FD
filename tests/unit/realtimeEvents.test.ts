import {
  RealtimeEventTracker,
  resolveInvalidationTargets,
  type DashboardRealtimeEvent,
} from "@/lib/realtime-events";

const makeEvent = (overrides: Partial<DashboardRealtimeEvent> = {}): DashboardRealtimeEvent => ({
  eventId: "evt-1",
  type: "collection.posted",
  groupId: "g-1",
  affectedMemberIds: ["m-1"],
  snapshotVersion: 10,
  occurredAt: "2026-12-18T00:00:00.000Z",
  ...overrides,
});

describe("RealtimeEventTracker & invalidation targeting", () => {
  it("deduplicates repeated eventIds and rejects stale out-of-order snapshot versions", () => {
    const tracker = new RealtimeEventTracker();
    tracker.recordRestSnapshotVersion(5);

    expect(tracker.shouldProcessEvent(makeEvent({ eventId: "e1", snapshotVersion: 6 }))).toBe(true);
    expect(tracker.currentVersion).toBe(6);

    // Duplicate eventId ignored
    expect(tracker.shouldProcessEvent(makeEvent({ eventId: "e1", snapshotVersion: 7 }))).toBe(false);

    // Stale/older version ignored
    expect(tracker.shouldProcessEvent(makeEvent({ eventId: "e2", snapshotVersion: 5 }))).toBe(false);
    expect(tracker.shouldProcessEvent(makeEvent({ eventId: "e3", snapshotVersion: 6 }))).toBe(false);

    // Newer version accepted
    expect(tracker.shouldProcessEvent(makeEvent({ eventId: "e4", snapshotVersion: 8 }))).toBe(true);
    expect(tracker.currentVersion).toBe(8);

    tracker.reset();
    expect(tracker.currentVersion).toBe(0);
  });

  it("maps coalesced domain event types to targeted React Query caches", () => {
    const bulkTargets = resolveInvalidationTargets(["enrollment.bulk_created"]);
    expect(bulkTargets).toEqual({
      dashboard: true,
      notifications: true,
      groups: true,
      members: false,
      obligations: true,
      announcements: false,
    });

    const payTargets = resolveInvalidationTargets(["collection.posted", "collection.reversed"]);
    expect(payTargets.dashboard).toBe(true);
    expect(payTargets.obligations).toBe(true);
    expect(payTargets.groups).toBe(true);
  });
});
