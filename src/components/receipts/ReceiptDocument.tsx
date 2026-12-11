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
  const { locale } = useAppPreferences();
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
            ? isTa ? "பட்டுவாடா ரசீது" : "PAYOUT RECEIPT"
            : receipt.receiptType === "SAVINGS"
              ? isTa ? "சேமிப்பு ரசீது" : "SAVINGS RECEIPT"
              : isTa ? "தவணை ரசீது" : "CONTRIBUTION RECEIPT"}
        </div>
        <h2 className="text-xl font-bold text-[#14532D]">Sri Ramajeyam</h2>
        <p className="text-sm font-semibold text-slate-800">ஸ்ரீ ராமஜெயம் சிறுசேமிப்பு சீட்டு</p>
        <p className="text-xs font-medium text-[#C9A227] mt-0.5">
          Save Together. Grow Together.
        </p>
      </div>

      {receipt.status === "CANCELLED" && (
        <div className="mt-4 rounded-xl border border-red-300 bg-red-50 p-3 text-center text-xs font-semibold text-red-700">
          {isTa
            ? "ரத்து செய்யப்பட்ட / திரும்பப் பெறப்பட்ட ரசீது"
            : "CANCELLED / REVERSED RECEIPT — NOT VALID FOR ACTIVE BALANCE"}
        </div>
      )}

      {/* Details Grid */}
      <div className={`mt-5 grid gap-3 ${format === "compact" ? "grid-cols-1" : "grid-cols-2"}`}>
        <div>
          <span className="text-xs text-slate-500 block">
            {isTa ? "ரசீது எண்" : "Receipt Number"}
          </span>
          <span className="font-semibold tabular-nums">{receipt.receiptNumber}</span>
        </div>
        <div>
          <span className="text-xs text-slate-500 block">
            {isTa ? "நிலை" : "Status"}
          </span>
          <StatusBadge status={receipt.status === "CANCELLED" ? "CANCELLED" : "VERIFIED"} />
        </div>
        <div>
          <span className="text-xs text-slate-500 block">
            {isTa ? "உறுப்பினர் பெயர் & எண்" : "Member Name & ID"}
          </span>
          <span className="font-semibold">
            {receipt.memberName} ({receipt.memberCode})
          </span>
        </div>
        <div>
          <span className="text-xs text-slate-500 block">
            {isTa ? "குழு பெயர்" : "Group Name"}
          </span>
          <span className="font-medium">
            {isTa ? receipt.groupNameTa : receipt.groupName}
          </span>
        </div>
        <div>
          <span className="text-xs text-slate-500 block">
            {isTa ? "தவணை மாதம் / சுழற்சி" : "Contribution Month / Period"}
          </span>
          <span className="font-medium">{receipt.periodLabel}</span>
        </div>
        <div>
          <span className="text-xs text-slate-500 block">
            {isTa ? "பணம் செலுத்திய தேதி" : "Payment Date"}
          </span>
          <span className="font-medium tabular-nums">{formatDateDDMMYYYY(receipt.paymentDate)}</span>
        </div>
        <div>
          <span className="text-xs text-slate-500 block">
            {isTa ? "செலுத்தும் முறை" : "Payment Method"}
          </span>
          <span className="font-medium">{receipt.method}</span>
        </div>
        <div>
          <span className="text-xs text-slate-500 block">
            {isTa ? "பரிவர்த்தனை எண்" : "Transaction Reference"}
          </span>
          <span className="font-mono text-xs">{receipt.transactionRef ?? "—"}</span>
        </div>
      </div>

      {/* Amount Summary Box */}
      <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-xs text-[#14532D] block font-medium">
            {receipt.receiptType === "PAYOUT"
              ? isTa ? "வழங்கப்பட்ட தொகை" : "Amount Disbursed"
              : isTa ? "பெறப்பட்ட தொகை" : "Amount Received"}
          </span>
          <span className="text-2xl font-bold text-[#166534] tabular-nums">
            {formatPaiseToINR(receipt.amountPaise)}
          </span>
        </div>
        {receipt.receiptType === "CONTRIBUTION" && (
          <div className="text-right">
            <span className="text-xs text-slate-600 block">
              {isTa ? "மீதமுள்ள நிலுவை" : "Remaining Balance"}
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
          {isTa ? "பதிவு செய்தவர்:" : "Recorded by:"} <strong>{receipt.recordedBy}</strong>
        </span>
        <span className="tabular-nums">
          {isTa ? "உருவாக்கப்பட்ட நேரம்:" : "Generated:"} {formatDateTimeIST(receipt.generatedAt)}
        </span>
      </div>
      <p className="mt-3 text-[11px] text-slate-400 text-center">
        Private internal group record receipt for Sri Ramajeyam Savings Group. Not a government-regulated banking or financial instrument.
      </p>
    </div>
  );
}
