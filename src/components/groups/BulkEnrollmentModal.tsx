"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/lib/toast";
import {
  AlertTriangle,
  Check,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { Button, Input, Modal } from "@/components/ui/primitives";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useAppPreferences } from "@/i18n/I18nContext";
import {
  BULK_ENROLLMENT_LIMITS,
  buildBulkEnrollmentPayload,
  computeBulkPayloadFingerprint,
  createSelectedBulkMember,
  resolveDefaultJoiningMonth,
  type SelectedBulkMember,
  validateAndSummarizeBulkSelection,
} from "@/lib/bulk-enrollment";
import { formatPaiseToINR, generateIdempotencyKey } from "@/lib/format";
import { cn } from "@/lib/utils";
import { getErrorMessage } from "@/services/api-client";
import { enrollmentsService } from "@/services/groups.service";
import { membersService } from "@/services/members.service";
import type { GroupDetailsView, MemberSearchItem } from "@/types/backend";

interface BulkEnrollmentModalProps {
  open: boolean;
  onClose: () => void;
  group: GroupDetailsView;
  onSuccess?: () => void;
}

interface SearchResultRowProps {
  member: MemberSearchItem;
  isSelected: boolean;
  onToggle: (member: MemberSearchItem) => void;
  selectedLabel: string;
  existingChitsLabel: string;
}

const SearchResultRow = React.memo(function SearchResultRow({
  member,
  isSelected,
  onToggle,
  selectedLabel,
  existingChitsLabel,
}: SearchResultRowProps) {
  return (
    <label
      className={cn(
        "flex items-center justify-between gap-3 px-3.5 py-2.5 cursor-pointer transition-colors text-xs",
        isSelected
          ? "bg-emerald-50/80 dark:bg-emerald-950/30"
          : "hover:bg-slate-50 dark:hover:bg-slate-800/40",
      )}
    >
      <div className="flex items-center gap-3 min-w-0">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => onToggle(member)}
          aria-label={`${member.name} (${member.memberCode})`}
          className="h-4 w-4 rounded border-[var(--border-soft)] accent-[#166534] shrink-0"
        />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-[var(--text-primary)] truncate">
              {member.name}
            </span>
            {isSelected && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-[#166534] text-white px-2 py-0.5 text-[10px] font-medium">
                <Check className="h-2.5 w-2.5" /> {selectedLabel}
              </span>
            )}
          </div>
          <span className="block text-[11px] text-[var(--text-secondary)] truncate">
            {member.memberCode} • {member.phoneNumber}
          </span>
        </div>
      </div>

      {member.existingGroupEnrollmentCount > 0 && (
        <span className="shrink-0 rounded-full border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 text-[10px] font-semibold text-[#166534] dark:text-emerald-300">
          {existingChitsLabel}
        </span>
      )}
    </label>
  );
});

interface SelectedMemberRowProps {
  row: SelectedBulkMember;
  maxMonth: number;
  maxChits: number;
  onUpdateCount: (memberId: string, nextCount: number) => void;
  onUpdateMonth: (memberId: string, nextMonth: number) => void;
  onRemove: (memberId: string) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
}

const SelectedMemberRow = React.memo(function SelectedMemberRow({
  row,
  maxMonth,
  maxChits,
  onUpdateCount,
  onUpdateMonth,
  onRemove,
  t,
}: SelectedMemberRowProps) {
  const resultingTotal = row.existingChits + row.chitCount;

  return (
    <tr className="border-b border-[var(--border-soft)] last:border-b-0 text-xs">
      <td className="px-3 py-2.5">
        <span className="font-semibold text-[var(--text-primary)] block">{row.name}</span>
        <span className="text-[11px] font-mono text-[var(--text-secondary)]">{row.memberCode}</span>
      </td>
      <td className="px-2.5 py-2.5 text-center tabular-nums text-[var(--text-secondary)]">
        {row.existingChits}
      </td>
      <td className="px-2.5 py-2.5">
        <div className="inline-flex items-center rounded-lg border border-[var(--border-soft)] bg-[var(--surface)]">
          <button
            type="button"
            onClick={() => onUpdateCount(row.memberId, Math.max(1, row.chitCount - 1))}
            disabled={row.chitCount <= 1}
            aria-label={t("adminOps.bulkEnroll.decreaseChits", { name: row.name })}
            className="h-7 w-7 inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
          >
            <Minus className="h-3 w-3" />
          </button>
          <input
            type="number"
            min={1}
            max={maxChits}
            value={row.chitCount}
            aria-label={t("adminOps.bulkEnroll.chitCountInput", { name: row.name })}
            onChange={(e) => {
              const parsed = Number.parseInt(e.target.value, 10);
              onUpdateCount(
                row.memberId,
                Number.isNaN(parsed) ? 1 : Math.min(maxChits, Math.max(1, parsed)),
              );
            }}
            className="h-7 w-11 text-center text-xs font-semibold tabular-nums bg-transparent focus:outline-none"
          />
          <button
            type="button"
            onClick={() => onUpdateCount(row.memberId, Math.min(maxChits, row.chitCount + 1))}
            disabled={row.chitCount >= maxChits}
            aria-label={t("adminOps.bulkEnroll.increaseChits", { name: row.name })}
            className="h-7 w-7 inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
          >
            <Plus className="h-3 w-3" />
          </button>
        </div>
      </td>
      <td className="px-2.5 py-2.5">
        <input
          type="number"
          min={1}
          max={maxMonth}
          value={row.joiningMonthNumber}
          aria-label={t("adminOps.bulkEnroll.joiningMonthInput", { name: row.name })}
          onChange={(e) => {
            const parsed = Number.parseInt(e.target.value, 10);
            onUpdateMonth(
              row.memberId,
              Number.isNaN(parsed) ? 1 : Math.min(maxMonth, Math.max(1, parsed)),
            );
          }}
          className="h-7 w-14 rounded-lg border border-[var(--border-soft)] bg-[var(--surface)] px-2 text-center text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-[#166534]"
        />
      </td>
      <td className="px-2.5 py-2.5 text-center font-bold tabular-nums text-[#166534]">
        {resultingTotal}
      </td>
      <td className="px-2.5 py-2.5 text-right">
        <button
          type="button"
          onClick={() => onRemove(row.memberId)}
          aria-label={t("adminOps.bulkEnroll.removeMember", { name: row.name })}
          className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-red-50 hover:text-[#DC2626] dark:hover:bg-red-950/40 cursor-pointer"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </td>
    </tr>
  );
});

const SelectedMemberMobileCard = React.memo(function SelectedMemberMobileCard({
  row,
  maxMonth,
  maxChits,
  onUpdateCount,
  onUpdateMonth,
  onRemove,
  t,
}: SelectedMemberRowProps) {
  const resultingTotal = row.existingChits + row.chitCount;

  return (
    <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-3 space-y-2.5 text-xs">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="font-semibold text-[var(--text-primary)] block">{row.name}</span>
          <span className="text-[11px] font-mono text-[var(--text-secondary)]">
            {row.memberCode} • {t("adminOps.bulkEnroll.existingCountShort", { count: row.existingChits })}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onRemove(row.memberId)}
          aria-label={t("adminOps.bulkEnroll.removeMember", { name: row.name })}
          className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-red-50 hover:text-[#DC2626]"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="grid grid-cols-3 gap-2 items-center">
        <div>
          <span className="block text-[10px] text-[var(--text-secondary)] mb-1">
            {t("adminOps.bulkEnroll.colNewChits")}
          </span>
          <div className="inline-flex items-center rounded-lg border border-[var(--border-soft)] bg-[var(--surface)]">
            <button
              type="button"
              onClick={() => onUpdateCount(row.memberId, Math.max(1, row.chitCount - 1))}
              disabled={row.chitCount <= 1}
              aria-label={t("adminOps.bulkEnroll.decreaseChits", { name: row.name })}
              className="h-7 w-7 inline-flex items-center justify-center disabled:opacity-40"
            >
              <Minus className="h-3 w-3" />
            </button>
            <input
              type="number"
              min={1}
              max={maxChits}
              value={row.chitCount}
              aria-label={t("adminOps.bulkEnroll.chitCountInput", { name: row.name })}
              onChange={(e) => {
                const parsed = Number.parseInt(e.target.value, 10);
                onUpdateCount(
                  row.memberId,
                  Number.isNaN(parsed) ? 1 : Math.min(maxChits, Math.max(1, parsed)),
                );
              }}
              className="h-7 w-9 text-center text-xs font-semibold tabular-nums bg-transparent focus:outline-none"
            />
            <button
              type="button"
              onClick={() => onUpdateCount(row.memberId, Math.min(maxChits, row.chitCount + 1))}
              disabled={row.chitCount >= maxChits}
              aria-label={t("adminOps.bulkEnroll.increaseChits", { name: row.name })}
              className="h-7 w-7 inline-flex items-center justify-center disabled:opacity-40"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>
        </div>
        <div>
          <span className="block text-[10px] text-[var(--text-secondary)] mb-1">
            {t("adminOps.bulkEnroll.colJoinMonth")}
          </span>
          <input
            type="number"
            min={1}
            max={maxMonth}
            value={row.joiningMonthNumber}
            aria-label={t("adminOps.bulkEnroll.joiningMonthInput", { name: row.name })}
            onChange={(e) => {
              const parsed = Number.parseInt(e.target.value, 10);
              onUpdateMonth(
                row.memberId,
                Number.isNaN(parsed) ? 1 : Math.min(maxMonth, Math.max(1, parsed)),
              );
            }}
            className="h-7 w-full rounded-lg border border-[var(--border-soft)] bg-[var(--surface)] px-2 text-center text-xs tabular-nums"
          />
        </div>
        <div className="text-right">
          <span className="block text-[10px] text-[var(--text-secondary)] mb-1">
            {t("adminOps.bulkEnroll.colTotalAfter")}
          </span>
          <span className="text-sm font-bold tabular-nums text-[#166534]">{resultingTotal}</span>
        </div>
      </div>
    </div>
  );
});

export function BulkEnrollmentModal({
  open,
  onClose,
  group,
  onSuccess,
}: BulkEnrollmentModalProps) {
  const { t } = useAppPreferences();
  const queryClient = useQueryClient();

  const [rawSearch, setRawSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selections, setSelections] = useState<SelectedBulkMember[]>([]);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Preserve Idempotency-Key across retries of the EXACT same selection payload
  const idempotencyRef = useRef<{ fingerprint: string; key: string } | null>(null);

  const defaultJoiningMonth = useMemo(
    () => resolveDefaultJoiningMonth(group.status, group.startMonth, group.durationMonths),
    [group.status, group.startMonth, group.durationMonths],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(rawSearch.trim());
    }, BULK_ENROLLMENT_LIMITS.searchDebounceMs);
    return () => clearTimeout(timer);
  }, [rawSearch]);

  const searchQuery = useInfiniteQuery({
    queryKey: queryKeys.members.search({
      groupId: group.id,
      status: "ACTIVE",
      q: debouncedSearch,
      limit: BULK_ENROLLMENT_LIMITS.searchPageLimit,
    }),
    queryFn: ({ pageParam, signal }) =>
      membersService.search(
        {
          q: debouncedSearch || undefined,
          cursor: pageParam ?? undefined,
          limit: BULK_ENROLLMENT_LIMITS.searchPageLimit,
          status: "ACTIVE",
          groupId: group.id,
        },
        signal,
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => (lastPage.hasMore ? lastPage.nextCursor : undefined),
    enabled: open,
    staleTime: 30_000,
  });

  // Deduplicate infinite pages safely across concurrent page fetches
  const searchResults = useMemo(() => {
    const seen = new Set<string>();
    const combined: MemberSearchItem[] = [];
    for (const page of searchQuery.data?.pages ?? []) {
      for (const item of page.items) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          combined.push(item);
        }
      }
    }
    return combined;
  }, [searchQuery.data]);

  const selectedIds = useMemo(() => new Set(selections.map((s) => s.memberId)), [selections]);

  const summary = useMemo(
    () =>
      validateAndSummarizeBulkSelection(
        selections,
        group.durationMonths,
        group.baseContributionPaise ?? 0,
        group.status,
      ),
    [selections, group.durationMonths, group.baseContributionPaise, group.status],
  );

  const handleToggleMember = useCallback(
    (member: MemberSearchItem) => {
      setSubmitError(null);
      setSelections((prev) => {
        const exists = prev.some((row) => row.memberId === member.id);
        if (exists) {
          return prev.filter((row) => row.memberId !== member.id);
        }
        return [...prev, createSelectedBulkMember(member, defaultJoiningMonth)];
      });
    },
    [defaultJoiningMonth],
  );

  const handleUpdateCount = useCallback((memberId: string, nextCount: number) => {
    setSubmitError(null);
    setSelections((prev) =>
      prev.map((row) => (row.memberId === memberId ? { ...row, chitCount: nextCount } : row)),
    );
  }, []);

  const handleUpdateMonth = useCallback((memberId: string, nextMonth: number) => {
    setSubmitError(null);
    setSelections((prev) =>
      prev.map((row) =>
        row.memberId === memberId ? { ...row, joiningMonthNumber: nextMonth } : row,
      ),
    );
  }, []);

  const handleRemoveMember = useCallback((memberId: string) => {
    setSubmitError(null);
    setSelections((prev) => prev.filter((row) => row.memberId !== memberId));
  }, []);

  const handleClose = useCallback(() => {
    setSubmitError(null);
    onClose();
  }, [onClose]);

  const bulkEnrollMutation = useMutation({
    mutationFn: async () => {
      if (!summary.valid) {
        throw new Error(summary.errors[0] ?? "Invalid bulk enrollment selection.");
      }
      const fingerprint = computeBulkPayloadFingerprint(group.id, selections);
      if (!idempotencyRef.current || idempotencyRef.current.fingerprint !== fingerprint) {
        idempotencyRef.current = {
          fingerprint,
          key: generateIdempotencyKey("bulk_enr"),
        };
      }
      const payload = buildBulkEnrollmentPayload(selections);
      return enrollmentsService.createBulk(group.id, payload, idempotencyRef.current.key);
    },
    onSuccess: (res) => {
      toast.success(
        t("adminOps.bulkEnroll.successToast", {
          chits: res.enrollmentsCreated,
          members: res.membersProcessed,
        }),
      );
      idempotencyRef.current = null;
      setSelections([]);
      setRawSearch("");
      setDebouncedSearch("");
      setSubmitError(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.groups.detail(group.id) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.groups.enrollments(group.id) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.groups.fundBalance(group.id) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.groups.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.members.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.obligations.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.collections.all });
      onSuccess?.();
      onClose();
    },
    onError: (err) => {
      const msg = getErrorMessage(err);
      setSubmitError(msg);
      toast.error(msg);
    },
  });

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={t("adminOps.bulkEnroll.modalTitle")}
      description={t("adminOps.bulkEnroll.modalDescription", {
        group: `${group.name} (${group.groupCode})`,
      })}
      maxWidth="max-w-5xl"
    >
      <div className="space-y-5">
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Section A — Member Search */}
          <section className="lg:col-span-5 flex flex-col rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] overflow-hidden">
            <div className="p-3.5 border-b border-[var(--border-soft)] bg-[var(--surface)] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                  {t("adminOps.bulkEnroll.sectionSearch")}
                </h4>
                {searchQuery.isFetching && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
                    <Loader2 className="h-3 w-3 animate-spin" /> {t("common.loading")}
                  </span>
                )}
              </div>
              <div className="relative">
                <Search className="h-4 w-4 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={rawSearch}
                  onChange={(e) => setRawSearch(e.target.value)}
                  placeholder={t("adminOps.bulkEnroll.searchPlaceholder")}
                  aria-label={t("adminOps.bulkEnroll.searchPlaceholder")}
                  className="pl-9 pr-8 h-9 text-xs"
                />
                {rawSearch.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setRawSearch("")}
                    aria-label={t("adminOps.bulkEnroll.clearSearch")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-[var(--border-soft)] bg-[var(--surface)]">
              {searchQuery.isLoading ? (
                <div className="p-6 text-center text-xs text-[var(--text-secondary)] flex items-center justify-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" /> {t("adminOps.bulkEnroll.searchingMembers")}
                </div>
              ) : searchQuery.isError ? (
                <div className="p-5 text-center space-y-2 text-xs">
                  <p className="text-[#DC2626]">{getErrorMessage(searchQuery.error)}</p>
                  <Button size="sm" variant="outline" onClick={() => void searchQuery.refetch()}>
                    <RefreshCw className="h-3.5 w-3.5" /> {t("common.retry")}
                  </Button>
                </div>
              ) : searchResults.length === 0 ? (
                <div className="p-6 text-center text-xs text-[var(--text-secondary)]">
                  {t("adminOps.bulkEnroll.emptySearch")}
                </div>
              ) : (
                searchResults.map((member) => (
                  <SearchResultRow
                    key={member.id}
                    member={member}
                    isSelected={selectedIds.has(member.id)}
                    onToggle={handleToggleMember}
                    selectedLabel={t("adminOps.bulkEnroll.selectedBadge")}
                    existingChitsLabel={t("adminOps.bulkEnroll.existingCountBadge", {
                      count: member.existingGroupEnrollmentCount,
                    })}
                  />
                ))
              )}
            </div>

            {searchQuery.hasNextPage && (
              <div className="p-2.5 border-t border-[var(--border-soft)] bg-[var(--surface)] text-center">
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full"
                  disabled={searchQuery.isFetchingNextPage}
                  onClick={() => void searchQuery.fetchNextPage()}
                >
                  {searchQuery.isFetchingNextPage ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> {t("common.loading")}
                    </>
                  ) : (
                    t("adminOps.bulkEnroll.loadMore")
                  )}
                </Button>
              </div>
            )}
          </section>

          {/* Section B — Selected Members */}
          <section className="lg:col-span-7 flex flex-col rounded-2xl border border-[var(--border-soft)] bg-[var(--surface)] overflow-hidden">
            <div className="p-3.5 border-b border-[var(--border-soft)] flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)] flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-[#166534]" />
                {t("adminOps.bulkEnroll.sectionSelected", { count: selections.length })}
              </h4>
              <span className="text-[11px] text-[var(--text-secondary)]">
                {t("adminOps.bulkEnroll.batchLimitsHint", {
                  maxMembers: BULK_ENROLLMENT_LIMITS.maxMembersPerSubmission,
                  maxChits: BULK_ENROLLMENT_LIMITS.maxTotalEnrollmentsPerSubmission,
                })}
              </span>
            </div>

            {selections.length === 0 ? (
              <div className="p-8 text-center text-xs text-[var(--text-secondary)] flex-1 flex flex-col items-center justify-center">
                <p>{t("adminOps.bulkEnroll.noMembersSelected")}</p>
              </div>
            ) : (
              <>
                {/* Desktop table */}
                <div className="hidden sm:block max-h-80 overflow-y-auto overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="sticky top-0 bg-[var(--bg-canvas)] border-b border-[var(--border-soft)] text-[11px] text-[var(--text-secondary)]">
                      <tr>
                        <th className="px-3 py-2">{t("common.member")}</th>
                        <th className="px-2.5 py-2 text-center">{t("adminOps.bulkEnroll.colExisting")}</th>
                        <th className="px-2.5 py-2">{t("adminOps.bulkEnroll.colNewChits")}</th>
                        <th className="px-2.5 py-2">{t("adminOps.bulkEnroll.colJoinMonth")}</th>
                        <th className="px-2.5 py-2 text-center">{t("adminOps.bulkEnroll.colTotalAfter")}</th>
                        <th className="px-2.5 py-2 text-right">{t("adminOps.groupDetail.action")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selections.map((row) => (
                        <SelectedMemberRow
                          key={row.memberId}
                          row={row}
                          maxMonth={group.durationMonths}
                          maxChits={BULK_ENROLLMENT_LIMITS.maxChitsPerMember}
                          onUpdateCount={handleUpdateCount}
                          onUpdateMonth={handleUpdateMonth}
                          onRemove={handleRemoveMember}
                          t={t}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile cards */}
                <div className="sm:hidden max-h-80 overflow-y-auto p-3 space-y-2.5">
                  {selections.map((row) => (
                    <SelectedMemberMobileCard
                      key={row.memberId}
                      row={row}
                      maxMonth={group.durationMonths}
                      maxChits={BULK_ENROLLMENT_LIMITS.maxChitsPerMember}
                      onUpdateCount={handleUpdateCount}
                      onUpdateMonth={handleUpdateMonth}
                      onRemove={handleRemoveMember}
                      t={t}
                    />
                  ))}
                </div>
              </>
            )}
          </section>
        </div>

        {/* Section C — Review & Confirm */}
        <section className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
              {t("adminOps.bulkEnroll.sectionReview")}
            </h4>
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              {group.name} ({group.groupCode})
            </span>
          </div>

          <div className="grid gap-3 grid-cols-2 sm:grid-cols-4 text-xs">
            <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] p-2.5">
              <span className="block text-[11px] text-[var(--text-secondary)]">
                {t("adminOps.bulkEnroll.distinctMembers")}
              </span>
              <strong className="text-base tabular-nums">{selections.length}</strong>
            </div>
            <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] p-2.5">
              <span className="block text-[11px] text-[var(--text-secondary)]">
                {t("adminOps.bulkEnroll.totalNewChits")}
              </span>
              <strong className="text-base tabular-nums text-[#166534]">
                {summary.totalNewChits}
              </strong>
            </div>
            <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] p-2.5">
              <span className="block text-[11px] text-[var(--text-secondary)]">
                {t("adminOps.bulkEnroll.existingSelectedChits")}
              </span>
              <strong className="text-base tabular-nums">{summary.totalExistingChits}</strong>
            </div>
            <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] p-2.5">
              <span className="block text-[11px] text-[var(--text-secondary)]">
                {t("adminOps.bulkEnroll.monthlyBaseAdded")}
              </span>
              <strong className="text-base tabular-nums">
                {formatPaiseToINR(summary.monthlyBaseContributionPaise)}
              </strong>
            </div>
          </div>

          {summary.lateJoinersCount > 0 && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-[#D97706]" />
              <div className="space-y-1">
                <p className="font-semibold">
                  {t("adminOps.bulkEnroll.lateJoinerWarningTitle", {
                    count: summary.lateJoinersCount,
                  })}
                </p>
                <p>{t("adminOps.bulkEnroll.lateJoinerWarningDesc")}</p>
                {group.status === "ACTIVE" && summary.lateJoinerPreviousObligationsCount > 0 && (
                  <p className="font-medium tabular-nums">
                    {t("adminOps.bulkEnroll.lateJoinerTotals", {
                      count: summary.lateJoinerPreviousObligationsCount,
                      prevAmount: formatPaiseToINR(summary.lateJoinerPreviousObligationsPaise),
                      joinAmount: formatPaiseToINR(summary.lateJoinerJoiningMonthPaise),
                    })}
                  </p>
                )}
              </div>
            </div>
          )}

          {((!summary.valid && selections.length > 0) || submitError) && (
            <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50/80 dark:bg-red-950/30 p-3 text-xs text-[#DC2626] dark:text-red-300 space-y-1">
              {submitError && <p className="font-medium">{submitError}</p>}
              {!summary.valid &&
                selections.length > 0 &&
                summary.errors.map((err) => <p key={err}>• {err}</p>)}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button variant="outline" onClick={handleClose} disabled={bulkEnrollMutation.isPending}>
              {t("common.cancel")}
            </Button>
            <Button
              disabled={bulkEnrollMutation.isPending || !summary.valid || selections.length === 0}
              onClick={() => bulkEnrollMutation.mutate()}
            >
              {bulkEnrollMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t("adminOps.bulkEnroll.submitting")}
                </>
              ) : (
                t("adminOps.bulkEnroll.confirmButton", { count: summary.totalNewChits })
              )}
            </Button>
          </div>
        </section>
      </div>
    </Modal>
  );
}
