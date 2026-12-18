"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { toast } from "@/lib/toast";
import { Download, FileText, Printer } from "lucide-react";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";
import { useAppPreferences } from "@/i18n/I18nContext";
import { receiptsService } from "@/services/receipts.service";
import { getErrorMessage } from "@/services/api-client";
import { queryKeys } from "@/hooks/queries/query-keys";
import { formatDateDDMMYYYY, formatPaiseToINR, triggerBlobDownload } from "@/lib/format";
import type {
  ReceiptLanguage,
  ReceiptPaperSize,
  ReceiptTheme,
  SafeReceipt,
} from "@/types/backend";

export function ReceiptWorkspace({ scope }: { scope: "admin" | "member" }) {
  const { t } = useAppPreferences();
  const searchParams = useSearchParams();
  const requestedId = searchParams.get("id");

  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string>(requestedId ?? "");
  const [language, setLanguage] = useState<ReceiptLanguage>("en");
  const [paperSize, setPaperSize] = useState<ReceiptPaperSize>("A5");
  const [theme, setTheme] = useState<ReceiptTheme>("color");
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  const receiptsQuery = useQuery({
    queryKey:
      scope === "admin"
        ? queryKeys.receipts.list({ limit: 50, search: search.trim() || undefined })
        : queryKeys.receipts.me({ limit: 50, search: search.trim() || undefined }),
    queryFn: () =>
      scope === "admin"
        ? receiptsService.list({ limit: 50, search: search.trim() || undefined })
        : receiptsService.listMine({ limit: 50, search: search.trim() || undefined }),
  });

  const receipts = useMemo(() => receiptsQuery.data?.data ?? [], [receiptsQuery.data?.data]);

  useEffect(() => {
    if (requestedId) {
      setSelectedId(requestedId);
    } else if (!selectedId && receipts[0]) {
      setSelectedId(receipts[0].id);
    }
  }, [requestedId, receipts, selectedId]);

  const activeReceipt: SafeReceipt | undefined =
    receipts.find((r) => r.id === selectedId) ?? receipts[0];

  useEffect(() => {
    let active = true;
    const loadHtml = async () => {
      if (!activeReceipt) {
        setPreviewHtml(null);
        return;
      }
      setLoadingPreview(true);
      try {
        const html = await receiptsService.fetchPrintHtml(activeReceipt.id, {
          language,
          paperSize,
          theme,
        });
        if (active) setPreviewHtml(html);
      } catch (err) {
        if (active) {
          setPreviewHtml(null);
          toast.error(getErrorMessage(err));
        }
      } finally {
        if (active) setLoadingPreview(false);
      }
    };
    void loadHtml();
    return () => {
      active = false;
    };
  }, [activeReceipt, language, paperSize, theme]);

  const handleDownloadPdf = async () => {
    if (!activeReceipt) return;
    setDownloadingPdf(true);
    try {
      const file = await receiptsService.downloadPdf(activeReceipt.id, {
        language,
        paperSize,
        theme,
      });
      triggerBlobDownload(file.blob, file.filename);
      toast.success(t("shared.receipts.downloaded", { filename: file.filename }));
    } catch (err) {
      toast.error(getErrorMessage(err, t("shared.receipts.pdfFailed")));
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handlePrint = () => {
    if (!previewHtml) return;
    const printWin = window.open("", "_blank", "noopener,noreferrer");
    if (!printWin) {
      toast.error(t("shared.receipts.popupBlocked"));
      return;
    }
    printWin.document.open();
    printWin.document.write(previewHtml);
    printWin.document.close();
    printWin.focus();
    window.setTimeout(() => printWin.print(), 250);
  };

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("shared.receipts.searchPlaceholder")}
          className="w-full sm:w-64"
        />

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={language}
            onChange={(e) => setLanguage(e.target.value as ReceiptLanguage)}
            className="w-32"
            aria-label={t("shared.receipts.languageLabel")}
          >
            <option value="en">{t("common.english")}</option>
            <option value="ta">{t("common.tamil")}</option>
          </Select>
          <Select
            value={paperSize}
            onChange={(e) => setPaperSize(e.target.value as ReceiptPaperSize)}
            className="w-28"
            aria-label={t("shared.receipts.paperSize")}
          >
            <option value="A5">A5</option>
            <option value="A4">A4</option>
          </Select>
          <Select
            value={theme}
            onChange={(e) => setTheme(e.target.value as ReceiptTheme)}
            className="w-36"
            aria-label={t("shared.receipts.theme")}
          >
            <option value="color">{t("shared.receipts.themeColor")}</option>
            <option value="monochrome">{t("shared.receipts.themeMono")}</option>
          </Select>
          <Button
            size="sm"
            variant="outline"
            disabled={!previewHtml || loadingPreview}
            onClick={handlePrint}
          >
            <Printer className="h-4 w-4" /> {t("common.print")}
          </Button>
          <Button
            size="sm"
            disabled={!activeReceipt || downloadingPdf}
            onClick={() => void handleDownloadPdf()}
          >
            <Download className="h-4 w-4" />
            {downloadingPdf ? t("shared.receipts.generatingPdf") : t("shared.receipts.downloadPdf")}
          </Button>
        </div>
      </div>

      {receiptsQuery.isError ? (
        <ErrorState error={receiptsQuery.error} onRetry={() => void receiptsQuery.refetch()} />
      ) : receiptsQuery.isLoading ? (
        <LoadingState rows={5} />
      ) : receipts.length === 0 ? (
        <EmptyState
          title={t("shared.receipts.emptyTitle")}
          description={t("shared.receipts.emptyDesc")}
          icon={FileText}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="no-print lg:col-span-5">
            <Card>
              <CardHeader>
                <CardTitle>{t("shared.receipts.issued", { count: receipts.length })}</CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-[var(--border-soft)] p-0 max-h-[640px] overflow-y-auto">
                {receipts.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedId(r.id)}
                    className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer ${
                      activeReceipt?.id === r.id ? "bg-[#DCFCE7]/50 dark:bg-emerald-950/30" : ""
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-mono font-semibold text-[#166534] dark:text-emerald-400">
                        {r.receiptNumber}
                      </p>
                      <p className="text-sm font-semibold truncate">{r.memberName || r.groupName}</p>
                      <p className="text-[11px] text-[var(--text-secondary)] truncate">
                        {r.receiptType.replace(/_/g, " ")} • {formatDateDDMMYYYY(r.paymentDate)}
                      </p>
                    </div>
                    <div className="text-right shrink-0 space-y-1">
                      <p className="text-sm font-bold tabular-nums">
                        {formatPaiseToINR(r.amountPaise)}
                      </p>
                      <StatusBadge status={r.status} />
                    </div>
                  </button>
                ))}
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-7">
            <Card>
              <CardHeader>
                <CardTitle>
                  {t("shared.receipts.previewTitle", { number: activeReceipt?.receiptNumber ?? "" })}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-3">
                {loadingPreview ? (
                  <LoadingState rows={6} />
                ) : previewHtml ? (
                  <iframe
                    title={t("shared.receipts.previewFrame", { number: activeReceipt?.receiptNumber ?? "" })}
                    srcDoc={previewHtml}
                    sandbox="allow-same-origin"
                    className="w-full h-[580px] rounded-xl border border-[var(--border-soft)] bg-white"
                  />
                ) : (
                  <p className="text-xs text-[var(--text-secondary)] p-4">
                    {t("shared.receipts.selectPrompt")}
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
