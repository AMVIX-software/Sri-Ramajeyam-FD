import { apiClient, downloadAuthorizedBinary, unwrapApiData } from "@/services/api-client";
import type { ApiPaginatedResponse, ApiSuccessResponse, ReportEnvelope } from "@/types/api";
import type {
  AdminActionItemRow,
  AdminActionItemsSummary,
  AdminDashboardOverview,
  AdminFinancialSummary,
  AdminOperationalSummary,
  CashFlowTrendPoint,
  CollectionTrendPoint,
  DateRangePreset,
  IncomeExpenseTrendPoint,
  MemberDashboardOverview,
  MemberDashboardSummary,
  MemberEnrollmentsDashboardSummary,
  MemberEnrollmentSummaryRow,
  MemberRecentTransactionRow,
  MemberUpcomingPaymentRow,
  ReconciliationFinding,
  ReconciliationSeverity,
  ReconciliationSummary,
  ReportExportFormat,
  ReportGroupTypeFilter,
  SafeAuditLog,
  TrendGranularity,
} from "@/types/backend";

export interface ReportFilterParams {
  groupType?: ReportGroupTypeFilter;
  groupId?: string;
  termId?: string;
  memberId?: string;
  enrollmentId?: string;
  fundingSourceId?: string;
  borrowingId?: string;
  cycleNumber?: number;
  monthNumber?: number;
  month?: string;
  financialYear?: string;
  datePreset?: DateRangePreset;
  fromDate?: string;
  toDate?: string;
  asOfDate?: string;
  paymentMethod?: string;
  paymentStatus?: string;
  payoutStatus?: string;
  settlementStatus?: string;
  accountCode?: string;
  granularity?: TrendGranularity;
  search?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export const dashboardService = {
  async getAdminOverview(params?: ReportFilterParams): Promise<AdminDashboardOverview> {
    return unwrapApiData(
      apiClient.get<ApiSuccessResponse<AdminDashboardOverview>>("/dashboard/admin/overview", {
        params,
      }),
    );
  },

  async getAdminSummary(params?: ReportFilterParams) {
    return unwrapApiData(
      apiClient.get<
        ApiSuccessResponse<ReportEnvelope<AdminOperationalSummary, AdminOperationalSummary>>
      >("/dashboard/admin/summary", { params }),
    );
  },

  async getAdminFinancialSummary(params?: ReportFilterParams) {
    return unwrapApiData(
      apiClient.get<
        ApiSuccessResponse<ReportEnvelope<AdminFinancialSummary, AdminFinancialSummary>>
      >("/dashboard/admin/financial-summary", { params }),
    );
  },

  async getCollectionTrends(params?: ReportFilterParams) {
    return unwrapApiData(
      apiClient.get<ApiSuccessResponse<ReportEnvelope<Record<string, unknown>, CollectionTrendPoint>>>(
        "/dashboard/admin/collection-trends",
        { params },
      ),
    );
  },

  async getCashFlowTrends(params?: ReportFilterParams) {
    return unwrapApiData(
      apiClient.get<ApiSuccessResponse<ReportEnvelope<Record<string, unknown>, CashFlowTrendPoint>>>(
        "/dashboard/admin/cash-flow-trends",
        { params },
      ),
    );
  },

  async getIncomeExpenseTrends(params?: ReportFilterParams) {
    return unwrapApiData(
      apiClient.get<
        ApiSuccessResponse<ReportEnvelope<Record<string, unknown>, IncomeExpenseTrendPoint>>
      >("/dashboard/admin/income-expense-trends", { params }),
    );
  },

  async getGroupPerformance(params?: ReportFilterParams) {
    return unwrapApiData(
      apiClient.get<
        ApiSuccessResponse<ReportEnvelope<Record<string, unknown>, Record<string, unknown>>>
      >("/dashboard/admin/group-performance", { params }),
    );
  },

  async getBorrowingSummary(params?: ReportFilterParams) {
    return unwrapApiData(
      apiClient.get<
        ApiSuccessResponse<ReportEnvelope<Record<string, unknown>, Record<string, unknown>>>
      >("/dashboard/admin/borrowing-summary", { params }),
    );
  },

  async getAdminActionItems(params?: ReportFilterParams) {
    return unwrapApiData(
      apiClient.get<ApiSuccessResponse<ReportEnvelope<AdminActionItemsSummary, AdminActionItemRow>>>(
        "/dashboard/admin/action-items",
        { params },
      ),
    );
  },

  async getAdminRecentTransactions(params?: ReportFilterParams) {
    return unwrapApiData(
      apiClient.get<
        ApiSuccessResponse<ReportEnvelope<Record<string, unknown>, Record<string, unknown>>>
      >("/dashboard/admin/recent-transactions", { params }),
    );
  },

  // Member portal dashboards
  async getMemberOverview(): Promise<MemberDashboardOverview> {
    return unwrapApiData(
      apiClient.get<ApiSuccessResponse<MemberDashboardOverview>>("/dashboard/member/overview"),
    );
  },

  async getMemberSummary() {
    return unwrapApiData(
      apiClient.get<
        ApiSuccessResponse<ReportEnvelope<MemberDashboardSummary, MemberDashboardSummary>>
      >("/dashboard/member/summary"),
    );
  },

  async getMemberEnrollments() {
    return unwrapApiData(
      apiClient.get<
        ApiSuccessResponse<ReportEnvelope<MemberEnrollmentsDashboardSummary, MemberEnrollmentSummaryRow>>
      >("/dashboard/member/enrollments"),
    );
  },

  async getMemberUpcomingPayments() {
    return unwrapApiData(
      apiClient.get<
        ApiSuccessResponse<ReportEnvelope<Record<string, unknown>, MemberUpcomingPaymentRow>>
      >("/dashboard/member/upcoming-payments"),
    );
  },

  async getMemberRecentTransactions() {
    return unwrapApiData(
      apiClient.get<
        ApiSuccessResponse<ReportEnvelope<Record<string, unknown>, MemberRecentTransactionRow>>
      >("/dashboard/member/recent-transactions"),
    );
  },

  async getMemberFinancialSummary() {
    return unwrapApiData(
      apiClient.get<
        ApiSuccessResponse<ReportEnvelope<MemberDashboardSummary, MemberDashboardSummary>>
      >("/dashboard/member/financial-summary"),
    );
  },
};

export const reportsService = {
  async fetchReport(endpointPath: string, params?: ReportFilterParams, signal?: AbortSignal) {
    return unwrapApiData(
      apiClient.get<
        ApiSuccessResponse<ReportEnvelope<Record<string, unknown>, Record<string, unknown>>>
      >(`/reports/${endpointPath}`, { params, signal }),
    );
  },

  async exportReport(
    reportType: string,
    format: ReportExportFormat,
    params?: ReportFilterParams,
  ) {
    return downloadAuthorizedBinary(`/reports/${reportType}/export`, {
      params: { ...params, format },
      fallbackFilename: `${reportType}.${format}`,
    });
  },

  async getReconciliationSummary(params?: ReportFilterParams) {
    return unwrapApiData(
      apiClient.get<ApiSuccessResponse<ReportEnvelope<ReconciliationSummary, ReconciliationFinding>>>(
        "/reports/reconciliation/summary",
        { params },
      ),
    );
  },

  async getReconciliationDetails(
    params?: ReportFilterParams & { severity?: ReconciliationSeverity },
  ) {
    return unwrapApiData(
      apiClient.get<ApiSuccessResponse<ReportEnvelope<ReconciliationSummary, ReconciliationFinding>>>(
        "/reports/reconciliation/details",
        { params },
      ),
    );
  },

  async exportReconciliation(format: ReportExportFormat, params?: ReportFilterParams) {
    return downloadAuthorizedBinary("/reports/reconciliation/export", {
      params: { ...params, format },
      fallbackFilename: `reconciliation.${format}`,
    });
  },

  async fetchStatement(scope: "me" | "members" | "enrollments" | "groups" | "terms" | "funding-sources", id?: string, params?: ReportFilterParams) {
    const path = scope === "me" ? "/statements/me" : `/statements/${scope}/${id}`;
    return unwrapApiData(
      apiClient.get<
        ApiSuccessResponse<ReportEnvelope<Record<string, unknown>, Record<string, unknown>>>
      >(path, { params }),
    );
  },

  async fetchMyEnrollmentStatement(enrollmentId: string, params?: ReportFilterParams) {
    return unwrapApiData(
      apiClient.get<
        ApiSuccessResponse<ReportEnvelope<Record<string, unknown>, Record<string, unknown>>>
      >(`/statements/me/enrollments/${enrollmentId}`, { params }),
    );
  },

  async exportStatement(
    scope: "me" | "members" | "enrollments" | "groups" | "terms",
    format: ReportExportFormat,
    id?: string,
    params?: ReportFilterParams,
  ) {
    const path = scope === "me" ? "/statements/me/export" : `/statements/${scope}/${id}/export`;
    return downloadAuthorizedBinary(path, {
      params: { ...params, format },
      fallbackFilename: `statement-${scope}.${format}`,
    });
  },
};

export const auditService = {
  async list(query?: {
    page?: number;
    limit?: number;
    action?: string;
    entityType?: string;
    entityId?: string;
    groupId?: string;
    fromDate?: string;
    toDate?: string;
  }): Promise<ApiPaginatedResponse<SafeAuditLog>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeAuditLog>>("/audit-logs", {
      params: query,
    });
    return response.data;
  },
};
