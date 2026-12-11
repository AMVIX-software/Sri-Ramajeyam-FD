import {
  calculateChitEndDate,
  calculateMonthlyContribution,
  calculatePayoutAmount,
  generateFixedChitPayoutSchedule,
  getChitMonthScheduleMeta,
  toFixedChitConfig,
} from "@/server/domain/financial/fixedChit";
import type {
  Announcement,
  AppNotification,
  AppSettings,
  AuditLogEntry,
  ContributionObligation,
  DemoUser,
  GroupEnrollment,
  Member,
  PaymentRecord,
  PayoutRecord,
  ReceiptRecord,
  SavingsGroup,
  SavingsTransaction,
} from "@/types/domain";

export const DEMO_USERS: DemoUser[] = [
  {
    id: "usr-super-admin",
    mobile: "9000000001",
    fullName: "Karthikeyan Sundaram",
    fullNameTa: "கார்த்திகேயன் சுந்தரம்",
    role: "ADMIN",
    permissions: [
      "groups:read",
      "groups:write",
      "groups:activate",
      "members:read",
      "members:write",
      "collections:read",
      "payments:record",
      "payments:verify",
      "payments:reverse",
      "payouts:manage",
      "payouts:approve",
      "payouts:confirm",
      "savings:manage",
      "receipts:read",
      "reports:export",
      "announcements:manage",
      "users:manage",
      "audit:read",
      "settings:manage",
    ],
    preferredLang: "en",
    mustChangePassword: false,
    status: "ACTIVE",
    lastLoginAt: "2026-12-09T09:15:00+05:30",
  },
  {
    id: "usr-admin-1",
    mobile: "9000000002",
    fullName: "Meenakshi Balasubramanian",
    fullNameTa: "மீனாட்சி பாலசுப்ரமணியன்",
    role: "ADMIN",
    permissions: [
      "groups:read",
      "members:read",
      "members:write",
      "collections:read",
      "payments:record",
      "payments:verify",
      "payouts:manage",
      "savings:manage",
      "receipts:read",
      "reports:export",
      "announcements:manage",
    ],
    preferredLang: "en",
    mustChangePassword: false,
    status: "ACTIVE",
    lastLoginAt: "2026-12-09T08:40:00+05:30",
  },
  {
    id: "usr-member-1",
    mobile: "9000000101",
    fullName: "Aravindhan Murugan",
    fullNameTa: "அரவிந்தன் முருகன்",
    role: "MEMBER",
    memberId: "mem-001",
    permissions: ["receipts:read"],
    preferredLang: "en",
    mustChangePassword: false,
    status: "ACTIVE",
    lastLoginAt: "2026-12-08T19:20:00+05:30",
  },
  {
    id: "usr-member-new",
    mobile: "9000000105",
    fullName: "Kavitha Rajendran",
    fullNameTa: "கவிதா ராஜேந்திரன்",
    role: "MEMBER",
    memberId: "mem-005",
    permissions: ["receipts:read"],
    preferredLang: "ta",
    mustChangePassword: true,
    status: "ACTIVE",
    lastLoginAt: "2026-12-01T10:00:00+05:30",
  },
];

const AMAVASAI_DATES_25 = [
  "2026-04-17", "2026-05-16", "2026-06-15", "2026-07-14", "2026-08-12",
  "2026-09-11", "2026-10-10", "2026-11-09", "2026-12-08", "2027-01-07",
  "2027-02-06", "2027-03-07", "2027-04-06", "2027-05-05", "2027-06-04",
  "2027-07-03", "2027-08-02", "2027-08-31", "2027-09-30", "2027-10-29",
  "2027-11-28", "2027-12-27", "2028-01-26", "2028-02-25", "2028-03-25",
];

const CHIT_A_CONFIG = {
  initialPayoutAmountPaise: 5000000, // ₹50,000
  baseContributionPaise: 210000, // ₹2,100
  monthlyInterestPaise: 30000, // ₹300
  durationMonths: 25,
  startDate: "2026-12-05",
  dueDay: 5,
};

const CHIT_B_CONFIG = {
  initialPayoutAmountPaise: 5000000, // ₹50,000
  baseContributionPaise: 210000, // ₹2,100
  monthlyInterestPaise: 30000, // ₹300
  durationMonths: 25,
  startDate: "2026-04-05",
  dueDay: 5,
};

const CHIT_C_CONFIG = {
  initialPayoutAmountPaise: 5000000, // ₹50,000
  baseContributionPaise: 210000, // ₹2,100
  monthlyInterestPaise: 35000, // ₹350
  durationMonths: 25,
  startDate: "2027-01-05",
  dueDay: 5,
};

export const INITIAL_GROUPS: SavingsGroup[] = [
  {
    id: "grp-chit-a",
    groupCode: "SRJ-CHIT-A",
    name: "Sri Ramajeyam Chit Group — Batch A",
    nameTa: "ஸ்ரீ ராமஜெயம் சீட்டு குழு — தொகுதி அ",
    type: "FIXED_CHIT",
    status: "ACTIVE",
    startDate: CHIT_A_CONFIG.startDate,
    endDate: calculateChitEndDate(
      CHIT_A_CONFIG.startDate,
      CHIT_A_CONFIG.durationMonths,
      CHIT_A_CONFIG.dueDay
    ),
    durationMonths: CHIT_A_CONFIG.durationMonths,
    currentMonthNumber: 1,
    capacity: 25,
    enrolledCount: 5,
    initialPayoutAmountPaise: CHIT_A_CONFIG.initialPayoutAmountPaise,
    baseContributionPaise: CHIT_A_CONFIG.baseContributionPaise,
    monthlyInterestPaise: CHIT_A_CONFIG.monthlyInterestPaise,
    postPayoutIncrementPaise: CHIT_A_CONFIG.monthlyInterestPaise,
    dueDayOfMonth: CHIT_A_CONFIG.dueDay,
    allowMultipleSlots: true,
    scheduleApproved: true,
    payoutSchedule: generateFixedChitPayoutSchedule(CHIT_A_CONFIG),
    amavasaiSchedule: [],
    ruleVersion: 1,
    notes:
      "Primary 25-month fixed monthly chit (Dec 2026 – Dec 2028). Initial payout ₹50,000 + ₹300 monthly interest increment; base contribution ₹2,100 (₹2,400 from month after payout).",
  },
  {
    id: "grp-chit-b",
    groupCode: "SRJ-CHIT-B",
    name: "Sri Ramajeyam Chit Group — Batch B",
    nameTa: "ஸ்ரீ ராமஜெயம் சீட்டு குழு — தொகுதி ஆ",
    type: "FIXED_CHIT",
    status: "ACTIVE",
    startDate: CHIT_B_CONFIG.startDate,
    endDate: calculateChitEndDate(
      CHIT_B_CONFIG.startDate,
      CHIT_B_CONFIG.durationMonths,
      CHIT_B_CONFIG.dueDay
    ),
    durationMonths: CHIT_B_CONFIG.durationMonths,
    currentMonthNumber: 9,
    capacity: 25,
    enrolledCount: 7,
    initialPayoutAmountPaise: CHIT_B_CONFIG.initialPayoutAmountPaise,
    baseContributionPaise: CHIT_B_CONFIG.baseContributionPaise,
    monthlyInterestPaise: CHIT_B_CONFIG.monthlyInterestPaise,
    postPayoutIncrementPaise: CHIT_B_CONFIG.monthlyInterestPaise,
    dueDayOfMonth: CHIT_B_CONFIG.dueDay,
    allowMultipleSlots: true,
    scheduleApproved: true,
    payoutSchedule: generateFixedChitPayoutSchedule(CHIT_B_CONFIG),
    amavasaiSchedule: [],
    ruleVersion: 1,
    notes:
      "Active mid-cycle 25-month chit (Apr 2026 – Apr 2028, currently Month 9). Same ₹50,000 initial payout, ₹2,100 base contribution, and ₹300 fixed monthly interest.",
  },
  {
    id: "grp-amavasai-1",
    groupCode: "SRJ-AMV-01",
    name: "Amavasai Special Savings Group",
    nameTa: "அமாவாசை சிறப்பு சேமிப்பு குழு",
    type: "AMAVASAI_SAVINGS",
    status: "ACTIVE",
    startDate: "2026-04-17",
    endDate: "2028-03-25",
    durationMonths: 25,
    currentMonthNumber: 9,
    capacity: 30,
    enrolledCount: 5,
    initialPayoutAmountPaise: 0,
    baseContributionPaise: 100000, // suggested minimum reference only; variable deposits
    monthlyInterestPaise: 0,
    postPayoutIncrementPaise: 0,
    dueDayOfMonth: 15,
    allowMultipleSlots: false,
    scheduleApproved: true,
    payoutSchedule: [],
    amavasaiSchedule: AMAVASAI_DATES_25.map((dt, index) => ({
      monthNumber: index + 1,
      periodLabel: `Amavasai Cycle ${index + 1}`,
      amavasaiDate: dt,
    })),
    ruleVersion: 1,
    notes:
      "Variable monthly savings collected on lunar Amavasai dates. Maturity formula pending owner confirmation.",
  },
  {
    id: "grp-chit-c-draft",
    groupCode: "SRJ-CHIT-C",
    name: "Sri Ramajeyam Chit Group — Batch C (₹350 Interest Draft)",
    nameTa: "ஸ்ரீ ராமஜெயம் சீட்டு குழு — தொகுதி இ (₹350 வட்டி வரைவு)",
    type: "FIXED_CHIT",
    status: "DRAFT",
    startDate: CHIT_C_CONFIG.startDate,
    endDate: calculateChitEndDate(
      CHIT_C_CONFIG.startDate,
      CHIT_C_CONFIG.durationMonths,
      CHIT_C_CONFIG.dueDay
    ),
    durationMonths: CHIT_C_CONFIG.durationMonths,
    currentMonthNumber: 0,
    capacity: 25,
    enrolledCount: 2,
    initialPayoutAmountPaise: CHIT_C_CONFIG.initialPayoutAmountPaise,
    baseContributionPaise: CHIT_C_CONFIG.baseContributionPaise,
    monthlyInterestPaise: CHIT_C_CONFIG.monthlyInterestPaise,
    postPayoutIncrementPaise: CHIT_C_CONFIG.monthlyInterestPaise,
    dueDayOfMonth: CHIT_C_CONFIG.dueDay,
    allowMultipleSlots: true,
    scheduleApproved: false,
    payoutSchedule: generateFixedChitPayoutSchedule(CHIT_C_CONFIG),
    amavasaiSchedule: [],
    ruleVersion: 1,
    notes:
      "Draft setup demonstrating ₹350 fixed monthly interest (₹50,000 → ₹58,400 payout; ₹2,450 post-payout contribution).",
  },
];

export const INITIAL_MEMBERS: Member[] = [
  {
    id: "mem-001",
    memberCode: "SRM-001",
    fullName: "Aravindhan Murugan",
    mobile: "9000000101",
    altMobile: "9000000201",
    email: "aravindhan.demo@example.invalid",
    address: "14, West Masi Street, Madurai, TN",
    joiningDate: "2026-04-01",
    status: "ACTIVE",
    preferredLang: "en",
    notes: "Holds multiple slots across Batch A and Batch B; prefers UPI receipts.",
    createdAt: "2026-04-01T10:00:00+05:30",
    updatedAt: "2026-12-05T10:00:00+05:30",
  },
  {
    id: "mem-002",
    memberCode: "SRM-002",
    fullName: "Lakshmi Narayanan",
    mobile: "9000000102",
    address: "28, Gandhi Road, Thanjavur, TN",
    joiningDate: "2026-04-01",
    status: "ACTIVE",
    preferredLang: "ta",
    notes: "Received Batch B payout in Month 4 (₹50,900).",
    createdAt: "2026-04-01T10:05:00+05:30",
    updatedAt: "2026-12-05T10:00:00+05:30",
  },
  {
    id: "mem-003",
    memberCode: "SRM-003",
    fullName: "Senthil Kumar P",
    mobile: "9000000103",
    address: "9, Big Bazaar Street, Tiruchirappalli, TN",
    joiningDate: "2026-04-02",
    status: "ACTIVE",
    preferredLang: "en",
    notes: "Received Batch B payout in Month 2 (₹50,300).",
    createdAt: "2026-04-02T11:00:00+05:30",
    updatedAt: "2026-11-15T10:00:00+05:30",
  },
  {
    id: "mem-004",
    memberCode: "SRM-004",
    fullName: "Vasanthi Subramanian",
    mobile: "9000000104",
    address: "42, Avinashi Road, Coimbatore, TN",
    joiningDate: "2026-04-02",
    status: "ACTIVE",
    preferredLang: "ta",
    createdAt: "2026-04-02T11:30:00+05:30",
    updatedAt: "2026-12-05T10:00:00+05:30",
  },
  {
    id: "mem-005",
    memberCode: "SRM-005",
    fullName: "Kavitha Rajendran",
    mobile: "9000000105",
    address: "5, Anna Nagar, Salem, TN",
    joiningDate: "2026-04-03",
    status: "ACTIVE",
    preferredLang: "ta",
    notes: "First-login password change pending demo account.",
    createdAt: "2026-04-03T09:00:00+05:30",
    updatedAt: "2026-12-01T10:00:00+05:30",
  },
  {
    id: "mem-006",
    memberCode: "SRM-006",
    fullName: "Muthuvel Pandian",
    mobile: "9000000106",
    address: "17, Palace Road, Tirunelveli, TN",
    joiningDate: "2026-04-04",
    status: "ACTIVE",
    preferredLang: "en",
    createdAt: "2026-04-04T14:00:00+05:30",
    updatedAt: "2026-12-02T10:00:00+05:30",
  },
  {
    id: "mem-007",
    memberCode: "SRM-007",
    fullName: "Selvi Natarajan",
    mobile: "9000000107",
    address: "83, Periyar Salai, Erode, TN",
    joiningDate: "2026-08-25",
    status: "ACTIVE",
    preferredLang: "ta",
    createdAt: "2026-08-25T10:00:00+05:30",
    updatedAt: "2026-12-02T10:00:00+05:30",
  },
  {
    id: "mem-008",
    memberCode: "SRM-008",
    fullName: "Prakash Venkatachalam",
    mobile: "9000000108",
    address: "11, Katpadi Main Road, Vellore, TN",
    joiningDate: "2026-08-28",
    status: "ACTIVE",
    preferredLang: "en",
    createdAt: "2026-08-28T16:00:00+05:30",
    updatedAt: "2026-12-04T10:00:00+05:30",
  },
  {
    id: "mem-009",
    memberCode: "SRM-009",
    fullName: "Anitha Baskaran",
    mobile: "9000000109",
    address: "30, Beach Road, Thoothukudi, TN",
    joiningDate: "2026-09-01",
    status: "ACTIVE",
    preferredLang: "ta",
    createdAt: "2026-09-01T10:00:00+05:30",
    updatedAt: "2026-12-04T10:00:00+05:30",
  },
  {
    id: "mem-010",
    memberCode: "SRM-010",
    fullName: "Ganeshmoorthy K",
    mobile: "9000000110",
    address: "6, Mettur Road, Karur, TN",
    joiningDate: "2026-09-02",
    status: "INACTIVE",
    preferredLang: "en",
    notes: "Deactivated after Batch C draft cancellation request.",
    createdAt: "2026-09-02T10:00:00+05:30",
    updatedAt: "2026-11-20T10:00:00+05:30",
  },
];

export const INITIAL_ENROLLMENTS: GroupEnrollment[] = [
  // Batch A (Dec 2026 - Dec 2028, Month 1 active)
  { id: "enr-a-1", groupId: "grp-chit-a", memberId: "mem-001", slotNumber: 1, status: "ACTIVE", payoutReceived: false, payoutMonth: null, enrolledAt: "2026-12-01" },
  { id: "enr-a-2", groupId: "grp-chit-a", memberId: "mem-007", slotNumber: 1, status: "ACTIVE", payoutReceived: false, payoutMonth: null, enrolledAt: "2026-12-01" },
  { id: "enr-a-3", groupId: "grp-chit-a", memberId: "mem-008", slotNumber: 1, status: "ACTIVE", payoutReceived: false, payoutMonth: null, enrolledAt: "2026-12-01" },
  { id: "enr-a-4", groupId: "grp-chit-a", memberId: "mem-009", slotNumber: 1, status: "ACTIVE", payoutReceived: false, payoutMonth: null, enrolledAt: "2026-12-01" },
  { id: "enr-a-5", groupId: "grp-chit-a", memberId: "mem-004", slotNumber: 1, status: "ACTIVE", payoutReceived: false, payoutMonth: null, enrolledAt: "2026-12-01" },

  // Batch B (Apr 2026 - Apr 2028, Month 9 active):
  // Aravindhan Slot 1 got payout in Month 8 (₹52,100) -> Month 9 is ₹2,400!
  { id: "enr-b-1", groupId: "grp-chit-b", memberId: "mem-001", slotNumber: 1, status: "ACTIVE", payoutReceived: true, payoutMonth: 8, enrolledAt: "2026-04-01" },
  // Lakshmi got payout in Month 4 (₹50,900) -> Months 5-9 are ₹2,400!
  { id: "enr-b-2", groupId: "grp-chit-b", memberId: "mem-002", slotNumber: 1, status: "ACTIVE", payoutReceived: true, payoutMonth: 4, enrolledAt: "2026-04-01" },
  // Senthil got payout in Month 2 (₹50,300) -> Months 3-9 are ₹2,400!
  { id: "enr-b-3", groupId: "grp-chit-b", memberId: "mem-003", slotNumber: 1, status: "ACTIVE", payoutReceived: true, payoutMonth: 2, enrolledAt: "2026-04-02" },
  { id: "enr-b-4", groupId: "grp-chit-b", memberId: "mem-004", slotNumber: 1, status: "ACTIVE", payoutReceived: false, payoutMonth: null, enrolledAt: "2026-04-02" },
  { id: "enr-b-5", groupId: "grp-chit-b", memberId: "mem-005", slotNumber: 1, status: "ACTIVE", payoutReceived: false, payoutMonth: null, enrolledAt: "2026-04-03" },
  { id: "enr-b-6", groupId: "grp-chit-b", memberId: "mem-006", slotNumber: 1, status: "ACTIVE", payoutReceived: false, payoutMonth: null, enrolledAt: "2026-04-04" },
  // Aravindhan Slot 2 has NOT received payout -> independent ₹2,100 rate!
  { id: "enr-b-7", groupId: "grp-chit-b", memberId: "mem-001", slotNumber: 2, status: "ACTIVE", payoutReceived: false, payoutMonth: null, enrolledAt: "2026-04-04" },

  // Batch C Draft
  { id: "enr-c-1", groupId: "grp-chit-c-draft", memberId: "mem-008", slotNumber: 1, status: "ACTIVE", payoutReceived: false, payoutMonth: null, enrolledAt: "2026-12-02" },
  { id: "enr-c-2", groupId: "grp-chit-c-draft", memberId: "mem-009", slotNumber: 1, status: "ACTIVE", payoutReceived: false, payoutMonth: null, enrolledAt: "2026-12-02" },

  // Amavasai Savings (Month 9 active)
  { id: "enr-amv-1", groupId: "grp-amavasai-1", memberId: "mem-001", slotNumber: 1, status: "ACTIVE", payoutReceived: false, payoutMonth: null, enrolledAt: "2026-04-15" },
  { id: "enr-amv-2", groupId: "grp-amavasai-1", memberId: "mem-002", slotNumber: 1, status: "ACTIVE", payoutReceived: false, payoutMonth: null, enrolledAt: "2026-04-15" },
  { id: "enr-amv-3", groupId: "grp-amavasai-1", memberId: "mem-004", slotNumber: 1, status: "ACTIVE", payoutReceived: false, payoutMonth: null, enrolledAt: "2026-04-15" },
  { id: "enr-amv-4", groupId: "grp-amavasai-1", memberId: "mem-006", slotNumber: 1, status: "ACTIVE", payoutReceived: false, payoutMonth: null, enrolledAt: "2026-04-16" },
  { id: "enr-amv-5", groupId: "grp-amavasai-1", memberId: "mem-007", slotNumber: 1, status: "ACTIVE", payoutReceived: false, payoutMonth: null, enrolledAt: "2026-08-26" },
];

export const INITIAL_PAYOUTS: PayoutRecord[] = [
  // Batch A (Dec 2026 Month 1 scheduled/approved for initial ₹50,000)
  {
    id: "pout-a-01",
    payoutCode: "POUT-A-M01",
    groupId: "grp-chit-a",
    enrollmentId: "enr-a-2",
    memberId: "mem-007",
    monthNumber: 1,
    amountPaise: calculatePayoutAmount(CHIT_A_CONFIG, 1), // ₹50,000
    status: "APPROVED",
    scheduledDate: "2026-12-12",
    notes: "Month 1 approved payout (₹50,000); post-payout ₹2,400 starts Month 2 upon confirmation.",
    approvedBy: "Karthikeyan Sundaram",
  },
  // Batch B (Apr 2026 - Apr 2028)
  {
    id: "pout-b-01",
    payoutCode: "POUT-B-M02",
    receiptNumber: "SRJ-POUT-2026-0001",
    groupId: "grp-chit-b",
    enrollmentId: "enr-b-3",
    memberId: "mem-003",
    monthNumber: 2,
    amountPaise: calculatePayoutAmount(CHIT_B_CONFIG, 2), // ₹50,300
    status: "PAID",
    scheduledDate: "2026-05-10",
    payoutDate: "2026-05-10",
    method: "BANK_TRANSFER",
    transactionRef: "IMPS2605104431",
    notes: "Confirmed Month 2 payout (₹50,300); +₹300 interest applied from Month 3.",
    approvedBy: "Karthikeyan Sundaram",
    confirmedBy: "Karthikeyan Sundaram",
  },
  {
    id: "pout-b-02",
    payoutCode: "POUT-B-M04",
    receiptNumber: "SRJ-POUT-2026-0002",
    groupId: "grp-chit-b",
    enrollmentId: "enr-b-2",
    memberId: "mem-002",
    monthNumber: 4,
    amountPaise: calculatePayoutAmount(CHIT_B_CONFIG, 4), // ₹50,900
    status: "PAID",
    scheduledDate: "2026-07-10",
    payoutDate: "2026-07-10",
    method: "BANK_TRANSFER",
    transactionRef: "NEFT2607108812",
    notes: "Confirmed Month 4 payout (₹50,900); +₹300 interest applied from Month 5.",
    approvedBy: "Karthikeyan Sundaram",
    confirmedBy: "Karthikeyan Sundaram",
  },
  {
    id: "pout-b-03",
    payoutCode: "POUT-B-M08",
    receiptNumber: "SRJ-POUT-2026-0003",
    groupId: "grp-chit-b",
    enrollmentId: "enr-b-1",
    memberId: "mem-001",
    monthNumber: 8,
    amountPaise: calculatePayoutAmount(CHIT_B_CONFIG, 8), // ₹52,100
    status: "PAID",
    scheduledDate: "2026-11-10",
    payoutDate: "2026-11-10",
    method: "BANK_TRANSFER",
    transactionRef: "NEFT2611103390",
    notes: "Confirmed Month 8 payout (₹52,100); Month 9 contribution updated to ₹2,400.",
    approvedBy: "Karthikeyan Sundaram",
    confirmedBy: "Karthikeyan Sundaram",
  },
  {
    id: "pout-b-04",
    payoutCode: "POUT-B-M09",
    groupId: "grp-chit-b",
    enrollmentId: "enr-b-4",
    memberId: "mem-004",
    monthNumber: 9,
    amountPaise: calculatePayoutAmount(CHIT_B_CONFIG, 9), // ₹52,400
    status: "APPROVED",
    scheduledDate: "2026-12-14",
    notes: "Approved Month 9 payout (₹52,400); Month 9 contribution remains ₹2,100 and becomes ₹2,400 from Month 10 upon confirmation.",
    approvedBy: "Karthikeyan Sundaram",
  },
];

function buildObligationsAndPayments(): {
  obligations: ContributionObligation[];
  payments: PaymentRecord[];
} {
  const obligations: ContributionObligation[] = [];
  const payments: PaymentRecord[] = [];
  let paySeq = 1;

  const pushVerifiedPayment = (params: {
    obl: ContributionObligation;
    amountPaise: number;
    paymentDate: string;
    method: PaymentRecord["method"];
    transactionRef?: string;
    notes?: string;
    verified?: boolean;
  }) => {
    const num = String(paySeq).padStart(4, "0");
    paySeq += 1;
    const isVerified = params.verified !== false;
    payments.push({
      id: `pay-${num}`,
      paymentCode: `PAY-2026-${num}`,
      receiptNumber: `SRJ-REC-2026-${num}`,
      groupId: params.obl.groupId,
      memberId: params.obl.memberId,
      enrollmentId: params.obl.enrollmentId,
      obligationId: params.obl.id,
      monthNumber: params.obl.monthNumber,
      paymentDate: params.paymentDate,
      amountPaise: params.amountPaise,
      method: params.method,
      transactionRef: params.transactionRef,
      notes: params.notes,
      recordedBy: "Karthikeyan Sundaram",
      verifiedBy: isVerified ? "Karthikeyan Sundaram" : undefined,
      verificationStatus: isVerified ? "VERIFIED" : "PENDING_VERIFICATION",
      idempotencyKey: `seed-idem-${num}`,
      createdAt: `${params.paymentDate}T10:15:00+05:30`,
    });
  };

  // 1. Batch A (Dec 2026 = Month 1, Jan 2027 = Month 2 Upcoming)
  const batchA = INITIAL_GROUPS.find((g) => g.id === "grp-chit-a")!;
  const batchAConfig = toFixedChitConfig(batchA);
  const batchAEnrollments = INITIAL_ENROLLMENTS.filter((e) => e.groupId === "grp-chit-a");

  for (const enr of batchAEnrollments) {
    for (let m = 1; m <= 2; m++) {
      const { dueDate, periodLabel } = getChitMonthScheduleMeta(
        batchAConfig.startDate,
        m,
        batchAConfig.dueDay
      );
      const totalExpectedPaise = calculateMonthlyContribution(
        batchAConfig,
        m,
        enr.payoutReceived ? enr.payoutMonth : null
      );
      const additionalAmountPaise = totalExpectedPaise - batchAConfig.baseContributionPaise;

      let paidAmountPaise = 0;
      let status: ContributionObligation["status"] = m === 2 ? "UPCOMING" : "PENDING";

      const obl: ContributionObligation = {
        id: `obl-${enr.id}-m${m}`,
        groupId: batchA.id,
        enrollmentId: enr.id,
        memberId: enr.memberId,
        monthNumber: m,
        periodLabel,
        dueDate,
        baseAmountPaise: batchAConfig.baseContributionPaise,
        additionalAmountPaise,
        totalExpectedPaise,
        paidAmountPaise,
        status,
      };

      if (m === 1) {
        if (enr.memberId === "mem-001" || enr.memberId === "mem-007") {
          paidAmountPaise = totalExpectedPaise;
          status = "PAID";
          obl.paidAmountPaise = paidAmountPaise;
          obl.status = status;
          pushVerifiedPayment({
            obl,
            amountPaise: paidAmountPaise,
            paymentDate: "2026-12-05",
            method: "UPI",
            transactionRef: `UPI63500${paySeq}`,
            notes: "Month 1 Batch A base contribution",
          });
        } else if (enr.memberId === "mem-008") {
          paidAmountPaise = 100000;
          status = "PARTIALLY_PAID";
          obl.paidAmountPaise = paidAmountPaise;
          obl.status = status;
          pushVerifiedPayment({
            obl,
            amountPaise: paidAmountPaise,
            paymentDate: "2026-12-06",
            method: "CASH",
            notes: "Partial Month 1 payment",
          });
        } else if (enr.memberId === "mem-009") {
          obl.status = "OVERDUE";
        } else if (enr.memberId === "mem-004") {
          // Recorded NEFT awaiting verification -> Paid to Date remains ₹0 until verified
          obl.status = "PENDING";
          pushVerifiedPayment({
            obl,
            amountPaise: totalExpectedPaise,
            paymentDate: "2026-12-07",
            method: "BANK_TRANSFER",
            transactionRef: "NEFT2612071004",
            notes: "Pending verifier approval",
            verified: false,
          });
        }
      }

      obligations.push(obl);
    }
  }

  // 2. Batch B (Apr 2026 = Month 1 .. Dec 2026 = Month 9, Jan 2027 = Month 10 Upcoming)
  const batchB = INITIAL_GROUPS.find((g) => g.id === "grp-chit-b")!;
  const batchBConfig = toFixedChitConfig(batchB);
  const batchBEnrollments = INITIAL_ENROLLMENTS.filter((e) => e.groupId === "grp-chit-b");

  for (const enr of batchBEnrollments) {
    for (let m = 1; m <= 10; m++) {
      const { dueDate, periodLabel } = getChitMonthScheduleMeta(
        batchBConfig.startDate,
        m,
        batchBConfig.dueDay
      );
      const totalExpectedPaise = calculateMonthlyContribution(
        batchBConfig,
        m,
        enr.payoutReceived ? enr.payoutMonth : null
      );
      const additionalAmountPaise = totalExpectedPaise - batchBConfig.baseContributionPaise;

      const obl: ContributionObligation = {
        id: `obl-${enr.id}-m${m}`,
        groupId: batchB.id,
        enrollmentId: enr.id,
        memberId: enr.memberId,
        monthNumber: m,
        periodLabel,
        dueDate,
        baseAmountPaise: batchBConfig.baseContributionPaise,
        additionalAmountPaise,
        totalExpectedPaise,
        paidAmountPaise: 0,
        status: m === 10 ? "UPCOMING" : "PAID",
      };

      if (m <= 8) {
        if (m === 8 && enr.memberId === "mem-005") {
          obl.paidAmountPaise = 110000;
          obl.status = "PARTIALLY_PAID";
          pushVerifiedPayment({
            obl,
            amountPaise: 110000,
            paymentDate: dueDate,
            method: "CASH",
            notes: "Partial Month 8 installment",
          });
        } else {
          obl.paidAmountPaise = totalExpectedPaise;
          obl.status = "PAID";
          pushVerifiedPayment({
            obl,
            amountPaise: totalExpectedPaise,
            paymentDate: dueDate,
            method: enr.memberId === "mem-002" ? "CASH" : "UPI",
            transactionRef: enr.memberId === "mem-002" ? undefined : `UPI62${m}0${paySeq}`,
          });
        }
      } else if (m === 9) {
        if (enr.memberId === "mem-001" && enr.slotNumber === 1) {
          obl.paidAmountPaise = totalExpectedPaise; // ₹2,400 post-payout
          obl.status = "PAID";
          pushVerifiedPayment({
            obl,
            amountPaise: totalExpectedPaise,
            paymentDate: "2026-12-04",
            method: "UPI",
            transactionRef: "UPI6348920145",
            notes: "Month 9 post-payout contribution (₹2,400)",
          });
        } else if (enr.memberId === "mem-001" && enr.slotNumber === 2) {
          obl.paidAmountPaise = 0;
          obl.status = "PENDING";
        } else if (enr.memberId === "mem-002") {
          obl.paidAmountPaise = 120000;
          obl.status = "PARTIALLY_PAID";
          pushVerifiedPayment({
            obl,
            amountPaise: 120000,
            paymentDate: "2026-12-05",
            method: "CASH",
            notes: "Partial Month 9 installment (₹1,200 of ₹2,400)",
          });
        } else if (enr.memberId === "mem-003" || enr.memberId === "mem-005") {
          obl.paidAmountPaise = 0;
          obl.status = "OVERDUE";
        } else if (enr.memberId === "mem-004") {
          // Pending verification -> unpaid until verified
          obl.paidAmountPaise = 0;
          obl.status = "PENDING";
          pushVerifiedPayment({
            obl,
            amountPaise: totalExpectedPaise, // ₹2,100 (payout M9 not yet confirmed, and even if confirmed M9 is ₹2,100)
            paymentDate: "2026-12-05",
            method: "BANK_TRANSFER",
            transactionRef: "NEFT2612059981",
            verified: false,
          });
        } else if (enr.memberId === "mem-006") {
          obl.paidAmountPaise = 100000;
          obl.status = "PARTIALLY_PAID";
          pushVerifiedPayment({
            obl,
            amountPaise: 100000,
            paymentDate: "2026-12-06",
            method: "UPI",
            transactionRef: "UPI6349012287",
            notes: "Partial Month 9 payment",
          });
        }
      }

      obligations.push(obl);
    }
  }

  return { obligations, payments: payments.reverse() };
}

const built = buildObligationsAndPayments();
export const INITIAL_OBLIGATIONS: ContributionObligation[] = built.obligations;
export const INITIAL_PAYMENTS: PaymentRecord[] = built.payments;

export const INITIAL_SAVINGS: SavingsTransaction[] = [
  {
    id: "sav-01",
    receiptNumber: "SRJ-SAV-2026-0041",
    groupId: "grp-amavasai-1",
    enrollmentId: "enr-amv-1",
    memberId: "mem-001",
    monthNumber: 7,
    amavasaiDate: "2026-10-10",
    amountPaise: 150000,
    method: "UPI",
    transactionRef: "UPI6201948120",
    verificationStatus: "VERIFIED",
    recordedBy: "Karthikeyan Sundaram",
    createdAt: "2026-10-10T11:00:00+05:30",
  },
  {
    id: "sav-02",
    receiptNumber: "SRJ-SAV-2026-0042",
    groupId: "grp-amavasai-1",
    enrollmentId: "enr-amv-1",
    memberId: "mem-001",
    monthNumber: 8,
    amavasaiDate: "2026-11-09",
    amountPaise: 200000,
    method: "UPI",
    transactionRef: "UPI6281993104",
    verificationStatus: "VERIFIED",
    recordedBy: "Karthikeyan Sundaram",
    createdAt: "2026-11-09T10:30:00+05:30",
  },
  {
    id: "sav-03",
    receiptNumber: "SRJ-SAV-2026-0043",
    groupId: "grp-amavasai-1",
    enrollmentId: "enr-amv-1",
    memberId: "mem-001",
    monthNumber: 9,
    amavasaiDate: "2026-12-08",
    amountPaise: 250000,
    method: "CASH",
    verificationStatus: "VERIFIED",
    recordedBy: "Meenakshi Balasubramanian",
    createdAt: "2026-12-08T09:50:00+05:30",
  },
  {
    id: "sav-04",
    receiptNumber: "SRJ-SAV-2026-0044",
    groupId: "grp-amavasai-1",
    enrollmentId: "enr-amv-2",
    memberId: "mem-002",
    monthNumber: 9,
    amavasaiDate: "2026-12-08",
    amountPaise: 300000,
    method: "CASH",
    verificationStatus: "VERIFIED",
    recordedBy: "Meenakshi Balasubramanian",
    createdAt: "2026-12-08T10:15:00+05:30",
  },
  {
    id: "sav-05",
    receiptNumber: "SRJ-SAV-2026-0045",
    groupId: "grp-amavasai-1",
    enrollmentId: "enr-amv-3",
    memberId: "mem-004",
    monthNumber: 9,
    amavasaiDate: "2026-12-08",
    amountPaise: 100000,
    method: "UPI",
    transactionRef: "UPI6355128901",
    verificationStatus: "PENDING_VERIFICATION",
    recordedBy: "Meenakshi Balasubramanian",
    createdAt: "2026-12-08T12:05:00+05:30",
  },
  {
    id: "sav-06",
    receiptNumber: "SRJ-SAV-2026-0046",
    groupId: "grp-amavasai-1",
    enrollmentId: "enr-amv-4",
    memberId: "mem-006",
    monthNumber: 9,
    amavasaiDate: "2026-12-08",
    amountPaise: 500000,
    method: "BANK_TRANSFER",
    transactionRef: "IMPS2612087712",
    verificationStatus: "VERIFIED",
    recordedBy: "Karthikeyan Sundaram",
    createdAt: "2026-12-08T13:20:00+05:30",
  },
];

function buildInitialReceipts(): ReceiptRecord[] {
  const memberById = new Map(INITIAL_MEMBERS.map((m) => [m.id, m]));
  const groupById = new Map(INITIAL_GROUPS.map((g) => [g.id, g]));
  const oblById = new Map(INITIAL_OBLIGATIONS.map((o) => [o.id, o]));

  const paymentReceipts: ReceiptRecord[] = INITIAL_PAYMENTS.filter(
    (p) => p.verificationStatus === "VERIFIED"
  )
    .slice(0, 8)
    .map((p) => {
      const m = memberById.get(p.memberId)!;
      const g = groupById.get(p.groupId)!;
      const o = oblById.get(p.obligationId);
      const remaining = o ? Math.max(0, o.totalExpectedPaise - o.paidAmountPaise) : 0;
      return {
        id: `rec-${p.id}`,
        receiptNumber: p.receiptNumber,
        receiptType: "CONTRIBUTION",
        sourceId: p.id,
        memberId: m.id,
        memberCode: m.memberCode,
        memberName: m.fullName,
        groupId: g.id,
        groupName: g.name,
        groupNameTa: g.nameTa,
        periodLabel: `Month ${p.monthNumber} (${o?.periodLabel ?? ""})`,
        paymentDate: p.paymentDate,
        amountPaise: p.amountPaise,
        outstandingAfterPaise: remaining,
        method: p.method,
        transactionRef: p.transactionRef,
        recordedBy: p.recordedBy,
        generatedAt: p.createdAt,
        status: "ACTIVE",
      };
    });

  const payoutReceipts: ReceiptRecord[] = INITIAL_PAYOUTS.filter(
    (p) => p.status === "PAID" && p.receiptNumber
  ).map((p) => {
    const m = memberById.get(p.memberId)!;
    const g = groupById.get(p.groupId)!;
    return {
      id: `rec-${p.id}`,
      receiptNumber: p.receiptNumber!,
      receiptType: "PAYOUT",
      sourceId: p.id,
      memberId: m.id,
      memberCode: m.memberCode,
      memberName: m.fullName,
      groupId: g.id,
      groupName: g.name,
      groupNameTa: g.nameTa,
      periodLabel: `Month ${p.monthNumber} Payout`,
      paymentDate: p.payoutDate ?? p.scheduledDate,
      amountPaise: p.amountPaise,
      outstandingAfterPaise: 0,
      method: p.method ?? "BANK_TRANSFER",
      transactionRef: p.transactionRef,
      recordedBy: p.confirmedBy ?? "Karthikeyan Sundaram",
      generatedAt: `${p.payoutDate ?? p.scheduledDate}T16:45:00+05:30`,
      status: "ACTIVE",
    };
  });

  const savingsReceipts: ReceiptRecord[] = INITIAL_SAVINGS.filter(
    (s) => s.verificationStatus === "VERIFIED"
  ).map((s) => {
    const m = memberById.get(s.memberId)!;
    const g = groupById.get(s.groupId)!;
    return {
      id: `rec-${s.id}`,
      receiptNumber: s.receiptNumber,
      receiptType: "SAVINGS",
      sourceId: s.id,
      memberId: m.id,
      memberCode: m.memberCode,
      memberName: m.fullName,
      groupId: g.id,
      groupName: g.name,
      groupNameTa: g.nameTa,
      periodLabel: `Amavasai Cycle ${s.monthNumber} (${s.amavasaiDate})`,
      paymentDate: s.amavasaiDate,
      amountPaise: s.amountPaise,
      outstandingAfterPaise: 0,
      method: s.method,
      transactionRef: s.transactionRef,
      recordedBy: s.recordedBy,
      generatedAt: s.createdAt,
      status: "ACTIVE",
    };
  });

  return [...payoutReceipts, ...paymentReceipts, ...savingsReceipts];
}

export const INITIAL_RECEIPTS: ReceiptRecord[] = buildInitialReceipts();

export const INITIAL_ANNOUNCEMENTS: Announcement[] = [
  {
    id: "ann-01",
    groupId: "ALL",
    title: "December Monthly Collection & Amavasai Schedule",
    titleTa: "டிசம்பர் மாத வசூல் மற்றும் அமாவாசை தேதி அறிவிப்பு",
    body: "Batch A (Month 1, Dec 2026) and Batch B (Month 9) monthly dues were due on 05/12/2026. Amavasai Special Savings collection was open on 08/12/2026.",
    bodyTa: "தொகுதி அ (மாதம் 1, டிசம்பர் 2026) மற்றும் தொகுதி ஆ (மாதம் 9) தவணைகள் 05/12/2026 அன்று செலுத்தப்பட வேண்டும். அமாவாசை சிறப்பு சேமிப்பு 08/12/2026 அன்று நடைபெற்றது.",
    publishedAt: "2026-12-01T08:00:00+05:30",
    publishedBy: "Karthikeyan Sundaram",
    pinned: true,
  },
  {
    id: "ann-02",
    groupId: "grp-chit-b",
    title: "Batch B Month 9 Payout Approved (₹52,400)",
    titleTa: "தொகுதி ஆ மாதம் 9 பட்டுவாடா அங்கீகரிக்கப்பட்டது (₹52,400)",
    body: "Month 9 payout (₹52,400) for Batch B has been approved and scheduled for disbursement on 14/12/2026 via bank transfer.",
    bodyTa: "தொகுதி ஆ மாதம் 9 பட்டுவாடா (₹52,400) அங்கீகரிக்கப்பட்டு 14/12/2026 அன்று வங்கி மூலம் வழங்க திட்டமிடப்பட்டுள்ளது.",
    publishedAt: "2026-12-07T18:00:00+05:30",
    publishedBy: "Karthikeyan Sundaram",
    pinned: false,
  },
];

export const INITIAL_NOTIFICATIONS: AppNotification[] = [
  {
    id: "not-01",
    memberId: "mem-001",
    type: "PAYMENT_VERIFIED",
    title: "Batch B Month 9 Payment Verified",
    titleTa: "தொகுதி ஆ மாதம் 9 பணம் சரிபார்க்கப்பட்டது",
    message: "Your ₹2,400 post-payout contribution for Batch B (Month 9) has been verified.",
    messageTa: "தொகுதி ஆ (மாதம் 9) க்கான ₹2,400 தவணை சரிபார்க்கப்பட்டது.",
    createdAt: "2026-12-04T10:20:00+05:30",
    isRead: false,
    actionHref: "/member/receipts",
  },
  {
    id: "not-02",
    memberId: "mem-001",
    type: "PAYMENT_VERIFIED",
    title: "Batch A Month 1 Payment Verified",
    titleTa: "தொகுதி அ மாதம் 1 பணம் சரிபார்க்கப்பட்டது",
    message: "Your ₹2,100 contribution for Batch A (Month 1, Dec 2026) has been verified.",
    messageTa: "தொகுதி அ (மாதம் 1, டிசம்பர் 2026) க்கான ₹2,100 தவணை சரிபார்க்கப்பட்டது.",
    createdAt: "2026-12-05T11:00:00+05:30",
    isRead: false,
    actionHref: "/member/receipts",
  },
  {
    id: "not-03",
    memberId: "ADMIN",
    type: "OVERDUE_REMINDER",
    title: "Overdue Obligations in Batch A & Batch B",
    titleTa: "தொகுதி அ & ஆ-வில் காலதாமதமான தவணைகள்",
    message: "Anitha Baskaran (Batch A M1), Senthil Kumar P, and Kavitha Rajendran (Batch B M9) have overdue balances past 05/12/2026.",
    messageTa: "அனிதா பாஸ்கரன், செந்தில் குமார் மற்றும் கவிதா ராஜேந்திரன் ஆகியோரின் தவணைகள் காலதாமதமாக உள்ளன.",
    createdAt: "2026-12-06T09:00:00+05:30",
    isRead: false,
    actionHref: "/admin/collections",
  },
  {
    id: "not-04",
    memberId: "ADMIN",
    type: "PAYMENT_RECORDED",
    title: "2 Payments Pending Verification",
    titleTa: "2 பண வரவுகள் சரிபார்ப்புக்காக காத்திருக்கின்றன",
    message: "NEFT payments of ₹2,100 for Vasanthi Subramanian (Batch A M1 & Batch B M9) await verifier approval.",
    messageTa: "வசந்தி சுப்ரமணியன் செலுத்திய ₹2,100 NEFT பரிவர்த்தனைகள் சரிபார்ப்புக்காக காத்திருக்கின்றன.",
    createdAt: "2026-12-07T17:12:00+05:30",
    isRead: true,
    actionHref: "/admin/payments",
  },
];

export const INITIAL_AUDIT_LOGS: AuditLogEntry[] = [
  {
    id: "aud-01",
    actorName: "Karthikeyan Sundaram",
    actorRole: "ADMIN",
    action: "PAYOUT_CONFIRMED",
    resourceType: "Payout",
    resourceId: "POUT-B-M08",
    summary: "Confirmed Batch B Month 8 payout (₹52,100) for Aravindhan Murugan and updated Month 9–25 obligations (+₹300 → ₹2,400).",
    previousValue: "status: APPROVED, monthlyInterestApplied: ₹0",
    updatedValue: "status: PAID, monthlyInterestApplied: ₹300 (Months 9-25)",
    timestamp: "2026-11-10T16:45:00+05:30",
  },
  {
    id: "aud-02",
    actorName: "Karthikeyan Sundaram",
    actorRole: "ADMIN",
    action: "PAYMENT_VERIFIED",
    resourceType: "Payment",
    resourceId: "PAY-2026-0049",
    summary: "Verified UPI payment ₹2,400 from Aravindhan Murugan (Batch B Month 9).",
    previousValue: "PENDING_VERIFICATION",
    updatedValue: "VERIFIED",
    timestamp: "2026-12-04T10:15:00+05:30",
  },
  {
    id: "aud-03",
    actorName: "Karthikeyan Sundaram",
    actorRole: "ADMIN",
    action: "PAYOUT_APPROVED",
    resourceType: "Payout",
    resourceId: "POUT-B-M09",
    summary: "Approved Batch B Month 9 payout (₹52,400) for Vasanthi Subramanian.",
    previousValue: "SCHEDULED",
    updatedValue: "APPROVED",
    timestamp: "2026-12-07T18:00:00+05:30",
  },
  {
    id: "aud-04",
    actorName: "Karthikeyan Sundaram",
    actorRole: "ADMIN",
    action: "PAYOUT_APPROVED",
    resourceType: "Payout",
    resourceId: "POUT-A-M01",
    summary: "Approved Batch A Month 1 payout (₹50,000) for Selvi Natarajan.",
    previousValue: "SCHEDULED",
    updatedValue: "APPROVED",
    timestamp: "2026-12-08T11:30:00+05:30",
  },
];

export const INITIAL_SETTINGS: AppSettings = {
  organizationName: "Sri Ramajeyam",
  organizationNameTa: "ஸ்ரீ ராமஜெயம் சிறுசேமிப்பு சீட்டு",
  tagline: "Save Together. Grow Together.",
  defaultDueDay: 5,
  timezone: "Asia/Kolkata",
  currency: "INR",
  whatsappEnabled: false,
  whatsappProvider: "disabled",
  internalAdvancesEnabled: false,
  demoMode: true,
  contactPhone: "+91 90000 00001 (Demo)",
  contactEmail: "admin@sriramajeyam-demo.invalid",
  contactAddress: "Private Savings Office, Madurai, Tamil Nadu, India",
};
