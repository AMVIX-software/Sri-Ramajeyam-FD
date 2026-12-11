export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiSuccessResponse<T> {
  success: true;
  message: string;
  data: T;
  meta?: PaginationMeta;
}

export interface ApiPaginatedResponse<T> {
  success: true;
  message: string;
  data: T[];
  meta: PaginationMeta;
}

export interface ApiErrorResponse {
  success: false;
  statusCode: number;
  message: string;
  errors: string[];
  timestamp?: string;
  path?: string;
}

export interface ReportEnvelope<
  TSummary = Record<string, unknown>,
  TRow = Record<string, unknown>,
> {
  reportType: string;
  generatedAt: string;
  asOfDate: string;
  timezone: "Asia/Kolkata";
  currency: "INR";
  amountUnit: "PAISE";
  filters: Record<string, unknown>;
  summary: TSummary;
  data: TRow[];
  pagination?: PaginationMeta;
  warnings?: string[];
}

export interface PaginatedQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export class NormalizedApiError extends Error {
  readonly statusCode: number;
  readonly errors: string[];
  readonly isNetworkError: boolean;
  readonly isTimeout: boolean;
  readonly isUnauthorized: boolean;
  readonly isForbidden: boolean;
  readonly isConflict: boolean;
  readonly isRateLimited: boolean;
  readonly fieldErrors: Record<string, string>;

  constructor(params: {
    message: string;
    statusCode: number;
    errors?: string[];
    isNetworkError?: boolean;
    isTimeout?: boolean;
  }) {
    super(params.message);
    this.name = "NormalizedApiError";
    this.statusCode = params.statusCode;
    this.errors = params.errors ?? [];
    this.isNetworkError = Boolean(params.isNetworkError);
    this.isTimeout = Boolean(params.isTimeout);
    this.isUnauthorized = params.statusCode === 401;
    this.isForbidden = params.statusCode === 403;
    this.isConflict = params.statusCode === 409;
    this.isRateLimited = params.statusCode === 429;
    this.fieldErrors = {};
    for (const entry of this.errors) {
      const idx = entry.indexOf(" ");
      if (idx > 0) {
        const maybeField = entry.slice(0, idx).replace(/[^a-zA-Z0-9_.]/g, "");
        if (maybeField && !this.fieldErrors[maybeField]) {
          this.fieldErrors[maybeField] = entry;
        }
      }
    }
  }
}
