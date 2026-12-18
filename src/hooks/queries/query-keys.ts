export const queryKeys = {
  health: ["health"] as const,
  auth: {
    me: ["auth", "me"] as const,
  },
  users: {
    all: ["users"] as const,
    list: (filters?: Record<string, unknown>) => ["users", "list", filters ?? {}] as const,
    detail: (id: string) => ["users", "detail", id] as const,
  },
  members: {
    all: ["members"] as const,
    me: ["members", "me"] as const,
    list: (filters?: Record<string, unknown>) => ["members", "list", filters ?? {}] as const,
    search: (filters?: Record<string, unknown>) => ["members", "search", filters ?? {}] as const,
    detail: (id: string) => ["members", "detail", id] as const,
    enrollments: (id: string) => ["members", "enrollments", id] as const,
  },
  groups: {
    all: ["groups"] as const,
    list: (filters?: Record<string, unknown>) => ["groups", "list", filters ?? {}] as const,
    detail: (id: string) => ["groups", "detail", id] as const,
    schedule: (id: string) => ["groups", "schedule", id] as const,
    fundBalance: (id: string) => ["groups", "fund-balance", id] as const,
    fundReservations: (id: string, status?: string) =>
      ["groups", "fund-reservations", id, status ?? "ALL"] as const,
    borrowingSummary: (id: string) => ["groups", "borrowing-summary", id] as const,
    borrowings: (id: string, filters?: Record<string, unknown>) =>
      ["groups", "borrowings", id, filters ?? {}] as const,
    enrollments: (id: string) => ["groups", "enrollments", id] as const,
  },
  enrollments: {
    all: ["enrollments"] as const,
    me: ["enrollments", "me"] as const,
    list: (filters?: Record<string, unknown>) => ["enrollments", "list", filters ?? {}] as const,
    detail: (id: string) => ["enrollments", "detail", id] as const,
  },
  obligations: {
    all: ["obligations"] as const,
    me: (filters?: Record<string, unknown>) => ["obligations", "me", filters ?? {}] as const,
    list: (filters?: Record<string, unknown>) => ["obligations", "list", filters ?? {}] as const,
    byEnrollment: (enrollmentId: string, filters?: Record<string, unknown>) =>
      ["obligations", "enrollment", enrollmentId, filters ?? {}] as const,
    byMember: (memberId: string, filters?: Record<string, unknown>) =>
      ["obligations", "member", memberId, filters ?? {}] as const,
    detail: (id: string) => ["obligations", "detail", id] as const,
  },
  collections: {
    all: ["collections"] as const,
    list: (filters?: Record<string, unknown>) => ["collections", "list", filters ?? {}] as const,
    summary: (filters?: Record<string, unknown>) => ["collections", "summary", filters ?? {}] as const,
  },
  payments: {
    all: ["payments"] as const,
    me: (filters?: Record<string, unknown>) => ["payments", "me", filters ?? {}] as const,
    list: (filters?: Record<string, unknown>) => ["payments", "list", filters ?? {}] as const,
    detail: (id: string) => ["payments", "detail", id] as const,
  },
  payoutRequests: {
    all: ["payout-requests"] as const,
    me: (filters?: Record<string, unknown>) => ["payout-requests", "me", filters ?? {}] as const,
    list: (filters?: Record<string, unknown>) => ["payout-requests", "list", filters ?? {}] as const,
    detail: (id: string) => ["payout-requests", "detail", id] as const,
    fundAvailability: (id: string) => ["payout-requests", "fund-availability", id] as const,
  },
  payouts: {
    all: ["payouts"] as const,
    me: (filters?: Record<string, unknown>) => ["payouts", "me", filters ?? {}] as const,
    list: (filters?: Record<string, unknown>) => ["payouts", "list", filters ?? {}] as const,
    byEnrollment: (enrollmentId: string) => ["payouts", "enrollment", enrollmentId] as const,
    detail: (id: string) => ["payouts", "detail", id] as const,
  },
  maturitySettlements: {
    all: ["maturity-settlements"] as const,
    me: (filters?: Record<string, unknown>) => ["maturity-settlements", "me", filters ?? {}] as const,
    list: (filters?: Record<string, unknown>) =>
      ["maturity-settlements", "list", filters ?? {}] as const,
    detail: (id: string) => ["maturity-settlements", "detail", id] as const,
  },
  fundingSources: {
    all: ["funding-sources"] as const,
    list: (filters?: Record<string, unknown>) => ["funding-sources", "list", filters ?? {}] as const,
    detail: (id: string) => ["funding-sources", "detail", id] as const,
  },
  borrowings: {
    all: ["borrowings"] as const,
    list: (filters?: Record<string, unknown>) => ["borrowings", "list", filters ?? {}] as const,
    detail: (id: string) => ["borrowings", "detail", id] as const,
    drawdown: (id: string) => ["borrowings", "drawdown", id] as const,
    statement: (id: string, filters?: Record<string, unknown>) =>
      ["borrowings", "statement", id, filters ?? {}] as const,
    receipts: (id: string, filters?: Record<string, unknown>) =>
      ["borrowings", "receipts", id, filters ?? {}] as const,
    interestDues: (id: string, filters?: Record<string, unknown>) =>
      ["borrowings", "interest-dues", id, filters ?? {}] as const,
    interestPayments: (id: string, filters?: Record<string, unknown>) =>
      ["borrowings", "interest-payments", id, filters ?? {}] as const,
    repayments: (id: string, filters?: Record<string, unknown>) =>
      ["borrowings", "repayments", id, filters ?? {}] as const,
  },
  borrowingInterest: {
    all: ["borrowing-interest"] as const,
    list: (filters?: Record<string, unknown>) => ["borrowing-interest", "list", filters ?? {}] as const,
  },
  interGroupFunding: {
    all: ["inter-group-funding"] as const,
    list: (filters?: Record<string, unknown>) =>
      ["inter-group-funding", "list", filters ?? {}] as const,
  },
  fundChit: {
    groups: (filters?: Record<string, unknown>) => ["fund-chit", "groups", filters ?? {}] as const,
    terms: (groupId: string, filters?: Record<string, unknown>) =>
      ["fund-chit", "terms", groupId, filters ?? {}] as const,
    termDetail: (termId: string) => ["fund-chit", "term", termId] as const,
    termSummary: (termId: string) => ["fund-chit", "term-summary", termId] as const,
    termFundBalance: (termId: string) => ["fund-chit", "term-fund-balance", termId] as const,
    calendar: (termId: string) => ["fund-chit", "calendar", termId] as const,
    enrollments: (filters?: Record<string, unknown>) =>
      ["fund-chit", "enrollments", filters ?? {}] as const,
    myEnrollments: (filters?: Record<string, unknown>) =>
      ["fund-chit", "enrollments", "me", filters ?? {}] as const,
    obligations: (filters?: Record<string, unknown>) =>
      ["fund-chit", "obligations", filters ?? {}] as const,
    payments: (filters?: Record<string, unknown>) => ["fund-chit", "payments", filters ?? {}] as const,
    myPayments: (filters?: Record<string, unknown>) =>
      ["fund-chit", "payments", "me", filters ?? {}] as const,
    penalties: (filters?: Record<string, unknown>) =>
      ["fund-chit", "penalties", filters ?? {}] as const,
    myPenalties: (filters?: Record<string, unknown>) =>
      ["fund-chit", "penalties", "me", filters ?? {}] as const,
    fundRequests: (filters?: Record<string, unknown>) =>
      ["fund-chit", "fund-requests", filters ?? {}] as const,
    myFundRequests: (filters?: Record<string, unknown>) =>
      ["fund-chit", "fund-requests", "me", filters ?? {}] as const,
    fundAgreements: (filters?: Record<string, unknown>) =>
      ["fund-chit", "fund-agreements", filters ?? {}] as const,
    myFundAgreements: (filters?: Record<string, unknown>) =>
      ["fund-chit", "fund-agreements", "me", filters ?? {}] as const,
    distributions: (agreementId: string) =>
      ["fund-chit", "distributions", agreementId] as const,
    interestDues: (filters?: Record<string, unknown>) =>
      ["fund-chit", "interest-dues", filters ?? {}] as const,
    myInterestDues: (filters?: Record<string, unknown>) =>
      ["fund-chit", "interest-dues", "me", filters ?? {}] as const,
    agreementInterestPayments: (agreementId: string) =>
      ["fund-chit", "interest-payments", agreementId] as const,
    agreementRepayments: (agreementId: string) =>
      ["fund-chit", "repayments", agreementId] as const,
    savingsInterest: (filters?: Record<string, unknown>) =>
      ["fund-chit", "savings-interest", filters ?? {}] as const,
    settlements: (filters?: Record<string, unknown>) =>
      ["fund-chit", "settlements", filters ?? {}] as const,
    mySettlements: (filters?: Record<string, unknown>) =>
      ["fund-chit", "settlements", "me", filters ?? {}] as const,
    earlyExits: (filters?: Record<string, unknown>) =>
      ["fund-chit", "early-exits", filters ?? {}] as const,
    expenses: (filters?: Record<string, unknown>) => ["fund-chit", "expenses", filters ?? {}] as const,
    mySummary: ["fund-chit", "my-summary"] as const,
    myStatement: (filters?: Record<string, unknown>) =>
      ["fund-chit", "my-statement", filters ?? {}] as const,
  },
  dashboard: {
    all: ["dashboard"] as const,
    adminOverview: (filters?: Record<string, unknown>) =>
      ["dashboard", "admin", "overview", filters ?? {}] as const,
    memberOverview: (filters?: Record<string, unknown>) =>
      ["dashboard", "member", "overview", filters ?? {}] as const,
    admin: (section: string, filters?: Record<string, unknown>) =>
      ["dashboard", "admin", section, filters ?? {}] as const,
    member: (section: string, filters?: Record<string, unknown>) =>
      ["dashboard", "member", section, filters ?? {}] as const,
  },
  reports: {
    all: ["reports"] as const,
    view: (reportType: string, filters?: Record<string, unknown>) =>
      ["reports", reportType, filters ?? {}] as const,
    reconciliation: (scope: string, filters?: Record<string, unknown>) =>
      ["reports", "reconciliation", scope, filters ?? {}] as const,
  },
  statements: {
    all: ["statements"] as const,
    view: (scope: string, id: string, filters?: Record<string, unknown>) =>
      ["statements", scope, id, filters ?? {}] as const,
  },
  receipts: {
    all: ["receipts"] as const,
    list: (filters?: Record<string, unknown>) => ["receipts", "list", filters ?? {}] as const,
    me: (filters?: Record<string, unknown>) => ["receipts", "me", filters ?? {}] as const,
    detail: (id: string) => ["receipts", "detail", id] as const,
  },
  auditLogs: {
    all: ["audit-logs"] as const,
    list: (filters?: Record<string, unknown>) => ["audit-logs", "list", filters ?? {}] as const,
  },
  notifications: {
    all: ["notifications"] as const,
    list: (filters?: Record<string, unknown>) => ["notifications", "list", filters ?? {}] as const,
    unreadCount: ["notifications", "unread-count"] as const,
  },
  announcements: {
    all: ["announcements"] as const,
    list: (filters?: Record<string, unknown>) => ["announcements", "list", filters ?? {}] as const,
    mine: (filters?: Record<string, unknown>) => ["announcements", "me", filters ?? {}] as const,
    detail: (id: string) => ["announcements", "detail", id] as const,
    targetGroups: ["announcements", "target-groups"] as const,
  },
  settings: {
    organization: ["settings", "organization"] as const,
    preferences: ["settings", "preferences"] as const,
    profile: ["settings", "profile"] as const,
  },
  ledger: {
    all: ["ledger"] as const,
    list: (filters?: Record<string, unknown>) => ["ledger", "list", filters ?? {}] as const,
  },
} as const;
