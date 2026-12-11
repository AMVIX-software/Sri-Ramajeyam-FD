"use client";

import React from "react";
import type { ReceiptRecord } from "@/types/domain";
import { formatDateDDMMYYYY, formatDateTimeIST, formatPaiseToINR } from "@/lib/format";
import { useAppPreferences } from "@/i18n/I18nContext";
import { StatusBadge } from "@/components/common/StatusBadge";

export function ReceiptDocument({
  receipt,
  format = "a4",
}: {
  receipt: ReceiptRecord;
  format?: "a4" | "compact";
}) {
  const { locale, t } = useAppPreferences();
  const isTa = locale === "ta";

  return (
    <div
      className={`mx-auto rounded-2xl border border-slate-300 bg-white text-slate-900 shadow-sm print:shadow-none print:border-slate-400 ${
        format === "compact" ? "max-w-sm p-5 text-xs" : "max-w-2xl p-8 text-sm"
      }`}
    >
      {/* Header */}
      <div className="border-b-2 border-[#166534] pb-4 text-center">
        <div className="inline-flex items-center gap-2 rounded-full bg-[#DCFCE7] px-3 py-0.5 text-[11px] font-semibold text-[#166534] mb-2">
          {receipt.receiptType === "PAYOUT"
            ? t("shared.receipts.doc.typePayout")
            : receipt.receiptType === "SAVINGS"
              ? t("shared.receipts.doc.typeSavings")
              : t("shared.receipts.doc.typeContribution")}
        </div>
        <h2 className="text-xl font-bold text-[#14532D]">{t("app.name")}</h2>
        <p className="text-sm font-semibold text-slate-800">{t("app.tamilName")}</p>
        <p className="text-xs font-medium text-[#C9A227] mt-0.5">
          {t("app.tagline")}
        </p>
      </div>

      {receipt.status === "CANCELLED" && (
        <div className="mt-4 rounded-xl border border-red-300 bg-red-50 p-3 text-center text-xs font-semibold text-red-700">
          {t("shared.receipts.doc.cancelled")}
        </div>
      )}

      {/* Details Grid */}
      <div className={`mt-5 grid gap-3 ${format === "compact" ? "grid-cols-1" : "grid-cols-2"}`}>
        <div>
          <span className="text-xs text-slate-500 block">
            {t("shared.receipts.doc.receiptNumber")}
          </span>
          <span className="font-semibold tabular-nums">{receipt.receiptNumber}</span>
        </div>
        <div>
          <span className="text-xs text-slate-500 block">
            {t("common.status")}
          </span>
          <StatusBadge status={receipt.status === "CANCELLED" ? "CANCELLED" : "VERIFIED"} />
        </div>
        <div>
          <span className="text-xs text-slate-500 block">
            {t("shared.receipts.doc.memberNameId")}
          </span>
          <span className="font-semibold">
            {receipt.memberName} ({receipt.memberCode})
          </span>
        </div>
        <div>
          <span className="text-xs text-slate-500 block">
            {t("shared.receipts.doc.groupName")}
          </span>
          <span className="font-medium">
            {isTa ? receipt.groupNameTa : receipt.groupName}
          </span>
        </div>
        <div>
          <span className="text-xs text-slate-500 block">
            {t("shared.receipts.doc.period")}
          </span>
          <span className="font-medium">{receipt.periodLabel}</span>
        </div>
        <div>
          <span className="text-xs text-slate-500 block">
            {t("shared.receipts.doc.paymentDate")}
          </span>
          <span className="font-medium tabular-nums">{formatDateDDMMYYYY(receipt.paymentDate)}</span>
        </div>
        <div>
          <span className="text-xs text-slate-500 block">
            {t("shared.receipts.doc.paymentMethod")}
          </span>
          <span className="font-medium">{receipt.method}</span>
        </div>
        <div>
          <span className="text-xs text-slate-500 block">
            {t("shared.receipts.doc.transactionRef")}
          </span>
          <span className="font-mono text-xs">{receipt.transactionRef ?? "—"}</span>
        </div>
      </div>

      {/* Amount Summary Box */}
      <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-xs text-[#14532D] block font-medium">
            {receipt.receiptType === "PAYOUT"
              ? t("shared.receipts.doc.amountDisbursed")
              : t("shared.receipts.doc.amountReceived")}
          </span>
          <span className="text-2xl font-bold text-[#166534] tabular-nums">
            {formatPaiseToINR(receipt.amountPaise)}
          </span>
        </div>
        {receipt.receiptType === "CONTRIBUTION" && (
          <div className="text-right">
            <span className="text-xs text-slate-600 block">
              {t("shared.receipts.doc.remainingBalance")}
            </span>
            <span className="text-base font-semibold text-slate-900 tabular-nums">
              {formatPaiseToINR(receipt.outstandingAfterPaise)}
            </span>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="mt-5 border-t border-slate-200 pt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>
          {t("shared.receipts.doc.recordedBy")} <strong>{receipt.recordedBy}</strong>
        </span>
        <span className="tabular-nums">
          {t("shared.receipts.doc.generated")} {formatDateTimeIST(receipt.generatedAt)}
        </span>
      </div>
      <p className="mt-3 text-[11px] text-slate-400 text-center">
        {t("shared.receipts.doc.disclaimer")}
      </p>
    </div>
  );
}
