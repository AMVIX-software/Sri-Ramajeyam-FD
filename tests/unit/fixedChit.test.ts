import {
  FixedChitDomainError,
  calculateChitEndDate,
  calculateEnrollmentFinancialSummary,
  calculateMemberScheduledSummary,
  calculateMonthlyContribution,
  calculatePayoutAmount,
  deriveEnrollmentPayoutStatus,
  generateFixedChitPayoutSchedule,
  getConfirmedPayoutMonth,
  type FixedChitConfig,
} from "@/server/domain/financial/fixedChit";
import {
  INITIAL_ENROLLMENTS,
  INITIAL_GROUPS,
  INITIAL_OBLIGATIONS,
  INITIAL_PAYMENTS,
  INITIAL_PAYOUTS,
} from "@/data/mock/seed";
import type { ContributionObligation, PaymentRecord, PayoutRecord, SavingsGroup } from "@/types/domain";

const CONFIG_300: FixedChitConfig = {
  initialPayoutAmountPaise: 5000000, // ₹50,000
  baseContributionPaise: 210000, // ₹2,100
  monthlyInterestPaise: 30000, // ₹300
  durationMonths: 25,
  startDate: "2026-12-05",
  dueDay: 5,
};

const CONFIG_350: FixedChitConfig = {
  ...CONFIG_300,
  monthlyInterestPaise: 35000, // ₹350
};

describe("Fixed Monthly Chit Domain Engine", () => {
  test("1. Initial payout ₹50,000 and interest ₹300 produce Month 1 payout ₹50,000", () => {
    expect(calculatePayoutAmount(CONFIG_300, 1)).toBe(5000000);
  });

  test("2. Month 2 payout with ₹300 interest is ₹50,300", () => {
    expect(calculatePayoutAmount(CONFIG_300, 2)).toBe(5030000);
  });

  test("3. Month 8 payout with ₹300 interest is ₹52,100", () => {
    expect(calculatePayoutAmount(CONFIG_300, 8)).toBe(5210000);
  });

  test("4. Month 25 payout with ₹300 interest is ₹57,200", () => {
    expect(calculatePayoutAmount(CONFIG_300, 25)).toBe(5720000);
  });

  test("5. Interest ₹350 produces Month 2 payout ₹50,350", () => {
    expect(calculatePayoutAmount(CONFIG_350, 2)).toBe(5035000);
  });

  test("6. Interest ₹350 produces Month 25 payout ₹58,400", () => {
    expect(calculatePayoutAmount(CONFIG_350, 25)).toBe(5840000);
  });

  test("7. Base ₹2,100 and interest ₹300 produce post-payout contribution ₹2,400", () => {
    expect(calculateMonthlyContribution(CONFIG_300, 9, 8)).toBe(240000);
  });

  test("8. Base ₹2,100 and interest ₹350 produce post-payout contribution ₹2,450", () => {
    expect(calculateMonthlyContribution(CONFIG_350, 9, 8)).toBe(245000);
  });

  test("9. A member receiving a payout in Month 8 pays ₹2,100 during Month 8", () => {
    expect(calculateMonthlyContribution(CONFIG_300, 8, 8)).toBe(210000);
  });

  test("10. The same member pays ₹2,400 during Month 9 (and through Month 25)", () => {
    expect(calculateMonthlyContribution(CONFIG_300, 9, 8)).toBe(240000);
    expect(calculateMonthlyContribution(CONFIG_300, 25, 8)).toBe(240000);

    const summary = calculateMemberScheduledSummary(CONFIG_300, 8);
    expect(summary.prePayoutMonths).toBe(8); // 8 * ₹2,100 = ₹16,800
    expect(summary.postPayoutMonths).toBe(17); // 17 * ₹2,400 = ₹40,800
    expect(summary.payoutAmountPaise).toBe(5210000);
    expect(summary.totalScheduledPaise).toBe(5760000); // ₹57,600
  });

  test("11. A member who has not received a payout continues paying ₹2,100", () => {
    for (let m = 1; m <= 25; m++) {
      expect(calculateMonthlyContribution(CONFIG_300, m, null)).toBe(210000);
    }
    const summary = calculateMemberScheduledSummary(CONFIG_300, null);
    expect(summary.totalScheduledPaise).toBe(25 * 210000);
  });

  test("12. A member receiving a payout in the final month (Month 25) has no subsequent additional contribution", () => {
    const summary = calculateMemberScheduledSummary(CONFIG_300, 25);
    expect(summary.prePayoutMonths).toBe(25);
    expect(summary.postPayoutMonths).toBe(0);
    expect(summary.payoutAmountPaise).toBe(5720000);
    expect(summary.totalScheduledPaise).toBe(25 * 210000);
  });

  test("13. Multiple enrollment slots for the same member maintain independent payout months", () => {
    const batchB = INITIAL_GROUPS.find((g) => g.id === "grp-chit-b")!;
    // Aravindhan holds slot 1 (enr-b-1, payout M8) and slot 2 (enr-b-7, no payout)
    const slot1 = calculateEnrollmentFinancialSummary({
      group: batchB,
      enrollmentId: "enr-b-1",
      obligations: INITIAL_OBLIGATIONS,
      payments: INITIAL_PAYMENTS,
      payouts: INITIAL_PAYOUTS,
    });
    const slot2 = calculateEnrollmentFinancialSummary({
      group: batchB,
      enrollmentId: "enr-b-7",
      obligations: INITIAL_OBLIGATIONS,
      payments: INITIAL_PAYMENTS,
      payouts: INITIAL_PAYOUTS,
    });

    expect(slot1.payoutStatus).toBe("RECEIVED");
    expect(slot1.payoutReceivedMonth).toBe(8);
    expect(slot1.payoutReceivedAmountPaise).toBe(5210000);
    expect(slot1.currentMonthlyContributionPaise).toBe(240000);

    expect(slot2.payoutStatus).toBe("NOT_RECEIVED");
    expect(slot2.payoutReceivedMonth).toBeNull();
    expect(slot2.currentMonthlyContributionPaise).toBe(210000);
  });

  test("14. Invalid month numbers and invalid financial inputs are rejected", () => {
    expect(() => calculatePayoutAmount(CONFIG_300, 0)).toThrow(FixedChitDomainError);
    expect(() => calculatePayoutAmount(CONFIG_300, 26)).toThrow(FixedChitDomainError);
    expect(() => calculatePayoutAmount(CONFIG_300, 1.5)).toThrow(FixedChitDomainError);
    expect(() => calculateMonthlyContribution(CONFIG_300, 26, 8)).toThrow(FixedChitDomainError);
    expect(() => calculateMonthlyContribution(CONFIG_300, 5, 26)).toThrow(FixedChitDomainError);
    expect(() =>
      calculatePayoutAmount({ ...CONFIG_300, initialPayoutAmountPaise: -100 }, 1)
    ).toThrow(FixedChitDomainError);
    expect(() =>
      calculatePayoutAmount({ ...CONFIG_300, baseContributionPaise: 2100.5 }, 1)
    ).toThrow(FixedChitDomainError);
    expect(() =>
      calculatePayoutAmount({ ...CONFIG_300, monthlyInterestPaise: -50 }, 1)
    ).toThrow(FixedChitDomainError);
  });

  test("15. Historical contribution records remain unchanged (Months 1-8 stay ₹2,100 after Month 8 payout)", () => {
    const slot1Obligations = INITIAL_OBLIGATIONS.filter(
      (o) => o.enrollmentId === "enr-b-1" && o.monthNumber <= 8
    );
    expect(slot1Obligations).toHaveLength(8);
    for (const obl of slot1Obligations) {
      expect(obl.additionalAmountPaise).toBe(0);
      expect(obl.totalExpectedPaise).toBe(210000);
    }
    const month9 = INITIAL_OBLIGATIONS.find(
      (o) => o.enrollmentId === "enr-b-1" && o.monthNumber === 9
    )!;
    expect(month9.additionalAmountPaise).toBe(30000);
    expect(month9.totalExpectedPaise).toBe(240000);
  });

  test("16. Partial payments produce correct outstanding balances", () => {
    const batchB = INITIAL_GROUPS.find((g) => g.id === "grp-chit-b")!;
    // Lakshmi (enr-b-2): Month 9 due ₹2,400, paid ₹1,200 -> ₹1,200 outstanding
    const summary = calculateEnrollmentFinancialSummary({
      group: batchB,
      enrollmentId: "enr-b-2",
      obligations: INITIAL_OBLIGATIONS,
      payments: INITIAL_PAYMENTS,
      payouts: INITIAL_PAYOUTS,
    });
    expect(summary.currentMonthlyContributionPaise).toBe(240000);
    expect(summary.outstandingAmountPaise).toBe(120000);
    expect(summary.paymentStatus).toBe("PARTIALLY_PAID");
    expect(summary.paidToDatePaise).toBe(summary.dueToDatePaise - 120000);
  });

  test("17. Pending, scheduled, approved, or reversed payouts do not silently trigger additional contributions", () => {
    const mockGroup: SavingsGroup = {
      ...INITIAL_GROUPS[0]!,
      currentMonthNumber: 5,
    };
    const pendingOrReversedPayouts: PayoutRecord[] = [
      {
        id: "p-1",
        payoutCode: "P1",
        groupId: mockGroup.id,
        enrollmentId: "enr-test",
        memberId: "mem-test",
        monthNumber: 2,
        amountPaise: 5030000,
        status: "APPROVED",
        scheduledDate: "2027-01-10",
      },
      {
        id: "p-2",
        payoutCode: "P2",
        groupId: mockGroup.id,
        enrollmentId: "enr-test",
        memberId: "mem-test",
        monthNumber: 1,
        amountPaise: 5000000,
        status: "REVERSED",
        scheduledDate: "2026-12-10",
        reversalReason: "Bank transfer returned",
      },
    ];

    expect(getConfirmedPayoutMonth(pendingOrReversedPayouts)).toBeNull();
    expect(deriveEnrollmentPayoutStatus(pendingOrReversedPayouts).payoutStatus).toBe("SCHEDULED");
    expect(
      calculateMonthlyContribution(
        CONFIG_300,
        5,
        getConfirmedPayoutMonth(pendingOrReversedPayouts)
      )
    ).toBe(210000);

    const reversedOnly: PayoutRecord[] = [pendingOrReversedPayouts[1]!];
    expect(deriveEnrollmentPayoutStatus(reversedOnly).payoutStatus).toBe("REVERSED");
    expect(getConfirmedPayoutMonth(reversedOnly)).toBeNull();

    const obs: ContributionObligation[] = [
      {
        id: "o-1",
        groupId: mockGroup.id,
        enrollmentId: "enr-test",
        memberId: "mem-test",
        monthNumber: 1,
        periodLabel: "Dec 2026",
        dueDate: "2026-12-05",
        baseAmountPaise: 210000,
        additionalAmountPaise: 0,
        totalExpectedPaise: 210000,
        paidAmountPaise: 210000,
        status: "PAID",
      },
    ];
    const pmts: PaymentRecord[] = [
      {
        id: "pm-1",
        paymentCode: "PAY-1",
        receiptNumber: "REC-1",
        groupId: mockGroup.id,
        memberId: "mem-test",
        enrollmentId: "enr-test",
        obligationId: "o-1",
        monthNumber: 1,
        paymentDate: "2026-12-05",
        amountPaise: 210000,
        method: "UPI",
        recordedBy: "Admin",
        verifiedBy: "Admin",
        verificationStatus: "VERIFIED",
        idempotencyKey: "k-1",
        createdAt: "2026-12-05T10:00:00Z",
      },
    ];
    const summary = calculateEnrollmentFinancialSummary({
      group: mockGroup,
      enrollmentId: "enr-test",
      obligations: obs,
      payments: pmts,
      payouts: reversedOnly,
    });
    expect(summary.currentMonthlyContributionPaise).toBe(210000);
    expect(summary.payoutStatus).toBe("REVERSED");
    expect(summary.paymentStatus).toBe("PAID");
  });

  test("Schedule generation produces Dec 2026 -> Dec 2028 dates and exact ₹50,000 -> ₹57,200 amounts", () => {
    const schedule = generateFixedChitPayoutSchedule(CONFIG_300);
    expect(schedule).toHaveLength(25);
    expect(schedule[0]).toEqual({
      monthNumber: 1,
      periodLabel: "Dec 2026",
      dueDate: "2026-12-05",
      payoutAmountPaise: 5000000,
      label: "Month 1",
    });
    expect(schedule[24]).toEqual({
      monthNumber: 25,
      periodLabel: "Dec 2028",
      dueDate: "2028-12-05",
      payoutAmountPaise: 5720000,
      label: "Month 25",
    });
    expect(calculateChitEndDate("2026-12-05", 25, 5)).toBe("2028-12-05");
  });

  test("Seed enrollments match Batch A & Batch B integrity", () => {
    const batchA = INITIAL_GROUPS.find((g) => g.id === "grp-chit-a")!;
    expect(batchA.enrolledCount).toBe(
      INITIAL_ENROLLMENTS.filter((e) => e.groupId === batchA.id).length
    );
    expect(batchA.payoutSchedule[0]?.payoutAmountPaise).toBe(5000000);
    expect(batchA.payoutSchedule[24]?.payoutAmountPaise).toBe(5720000);
  });
});
