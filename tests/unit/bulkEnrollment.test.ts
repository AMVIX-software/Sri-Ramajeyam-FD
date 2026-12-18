import {
  BULK_ENROLLMENT_LIMITS,
  buildBulkEnrollmentPayload,
  computeBulkPayloadFingerprint,
  createSelectedBulkMember,
  resolveDefaultJoiningMonth,
  validateAndSummarizeBulkSelection,
} from "@/lib/bulk-enrollment";
import type { MemberSearchItem } from "@/types/backend";

const makeSearchMember = (id: string, code: string, name: string, existing = 0): MemberSearchItem => ({
  id,
  memberCode: code,
  name,
  phoneNumber: "+919876543210",
  status: "ACTIVE",
  existingGroupEnrollmentCount: existing,
});

describe("Bulk Enrollment helpers & validation", () => {
  it("computes multi-member independent chit totals and monthly base contribution", () => {
    const m1 = { ...createSelectedBulkMember(makeSearchMember("m1", "MEM-0001", "Mangal", 1), 1), chitCount: 2 };
    const m2 = { ...createSelectedBulkMember(makeSearchMember("m2", "MEM-0002", "Prabhu", 0), 1), chitCount: 1 };
    const m3 = { ...createSelectedBulkMember(makeSearchMember("m3", "MEM-0003", "Karan", 2), 2), chitCount: 3 };

    const summary = validateAndSummarizeBulkSelection([m1, m2, m3], 25, 210000, "ACTIVE");
    expect(summary.valid).toBe(true);
    expect(summary.errors).toHaveLength(0);
    expect(summary.totalNewChits).toBe(6);
    expect(summary.totalExistingChits).toBe(3);
    expect(summary.monthlyBaseContributionPaise).toBe(6 * 210000);
    expect(summary.lateJoinersCount).toBe(1);
    expect(summary.lateJoinerPreviousObligationsCount).toBe(3); // Karan: 1 prev month * 3 chits
    expect(summary.lateJoinerPreviousObligationsPaise).toBe(3 * 210000);
    expect(summary.lateJoinerJoiningMonthPaise).toBe(3 * 210000);
  });

  it("rejects empty, zero, negative, excessive, duplicate, and invalid-month selections", () => {
    expect(validateAndSummarizeBulkSelection([], 25, 210000, "DRAFT").valid).toBe(false);

    const zero = { ...createSelectedBulkMember(makeSearchMember("m1", "MEM-0001", "A"), 1), chitCount: 0 };
    expect(validateAndSummarizeBulkSelection([zero], 25, 210000, "DRAFT").valid).toBe(false);

    const negative = { ...createSelectedBulkMember(makeSearchMember("m1", "MEM-0001", "A"), 1), chitCount: -2 };
    expect(validateAndSummarizeBulkSelection([negative], 25, 210000, "DRAFT").valid).toBe(false);

    const excessive = {
      ...createSelectedBulkMember(makeSearchMember("m1", "MEM-0001", "A"), 1),
      chitCount: BULK_ENROLLMENT_LIMITS.maxChitsPerMember + 1,
    };
    expect(validateAndSummarizeBulkSelection([excessive], 25, 210000, "DRAFT").valid).toBe(false);

    const badMonth = { ...createSelectedBulkMember(makeSearchMember("m1", "MEM-0001", "A"), 26), chitCount: 1 };
    expect(validateAndSummarizeBulkSelection([badMonth], 25, 210000, "ACTIVE").valid).toBe(false);

    const dupA = createSelectedBulkMember(makeSearchMember("m1", "MEM-0001", "A"), 1);
    const dupB = createSelectedBulkMember(makeSearchMember("m1", "MEM-0001", "A"), 1);
    const dupRes = validateAndSummarizeBulkSelection([dupA, dupB], 25, 210000, "DRAFT");
    expect(dupRes.valid).toBe(false);
    expect(dupRes.errors.some((e) => e.toLowerCase().includes("duplicate"))).toBe(true);
  });

  it("enforces max distinct members and max total chits operational limits", () => {
    const tooManyMembers = Array.from(
      { length: BULK_ENROLLMENT_LIMITS.maxMembersPerSubmission + 1 },
      (_, idx) => createSelectedBulkMember(makeSearchMember(`m${idx}`, `MEM-${idx}`, `M${idx}`), 1),
    );
    const memRes = validateAndSummarizeBulkSelection(tooManyMembers, 25, 210000, "DRAFT");
    expect(memRes.valid).toBe(false);

    const tooManyChits = Array.from({ length: 21 }, (_, idx) => ({
      ...createSelectedBulkMember(makeSearchMember(`m${idx}`, `MEM-${idx}`, `M${idx}`), 1),
      chitCount: 10,
    }));
    const chitRes = validateAndSummarizeBulkSelection(tooManyChits, 25, 210000, "DRAFT");
    expect(chitRes.valid).toBe(false);
  });

  it("produces deterministic payload and fingerprint regardless of selection order", () => {
    const a = { ...createSelectedBulkMember(makeSearchMember("m1", "MEM-1", "A"), 1), chitCount: 2 };
    const b = { ...createSelectedBulkMember(makeSearchMember("m2", "MEM-2", "B"), 3), chitCount: 1 };
    expect(computeBulkPayloadFingerprint("g1", [a, b])).toBe(
      computeBulkPayloadFingerprint("g1", [b, a]),
    );
    expect(buildBulkEnrollmentPayload([a])).toEqual({
      members: [{ memberId: "m1", chitCount: 2, joiningMonthNumber: 1 }],
    });
  });

  it("resolves default joining month 1 for DRAFT and bounded IST month for ACTIVE", () => {
    expect(resolveDefaultJoiningMonth("DRAFT", "2026-01", 25, new Date("2026-08-10T00:00:00Z"))).toBe(1);
    expect(resolveDefaultJoiningMonth("ACTIVE", "2026-01", 25, new Date("2026-08-10T00:00:00Z"))).toBe(8);
    expect(resolveDefaultJoiningMonth("ACTIVE", "2020-01", 25, new Date("2026-08-10T00:00:00Z"))).toBe(25);
  });
});
