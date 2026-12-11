import {
  apiClient,
  downloadAuthorizedBinary,
  fetchAuthorizedHtmlText,
  unwrapApiData,
} from "@/services/api-client";
import type { ApiPaginatedResponse, ApiSuccessResponse } from "@/types/api";
import type {
  ReceiptLanguage,
  ReceiptPaperSize,
  ReceiptTheme,
  SafeReceipt,
} from "@/types/backend";

export interface ReceiptListQuery {
  page?: number;
  limit?: number;
  receiptType?: string;
  status?: string;
  groupId?: string;
  memberId?: string;
  fromDate?: string;
  toDate?: string;
  search?: string;
}

export interface ReceiptDocumentOptions {
  language?: ReceiptLanguage;
  paperSize?: ReceiptPaperSize;
  theme?: ReceiptTheme;
}

export const receiptsService = {
  async list(query?: ReceiptListQuery): Promise<ApiPaginatedResponse<SafeReceipt>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeReceipt>>("/receipts", {
      params: query,
    });
    return response.data;
  },

  async listMine(query?: ReceiptListQuery): Promise<ApiPaginatedResponse<SafeReceipt>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeReceipt>>("/receipts/me", {
      params: query,
    });
    return response.data;
  },

  async getById(id: string): Promise<SafeReceipt> {
    return unwrapApiData(apiClient.get<ApiSuccessResponse<SafeReceipt>>(`/receipts/${id}`));
  },

  async downloadPdf(id: string, options?: ReceiptDocumentOptions) {
    return downloadAuthorizedBinary(`/receipts/${id}/pdf`, {
      params: options,
      fallbackFilename: `receipt-${id}.pdf`,
    });
  },

  async fetchPrintHtml(id: string, options?: ReceiptDocumentOptions): Promise<string> {
    return fetchAuthorizedHtmlText(`/receipts/${id}/print`, options as Record<string, unknown>);
  },
};
