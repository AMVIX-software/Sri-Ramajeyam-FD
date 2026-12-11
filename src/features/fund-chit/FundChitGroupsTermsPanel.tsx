"use client";

import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Calendar, CheckCircle2, Plus, RefreshCw } from "lucide-react";
import { ConfirmDialog, ErrorState, LoadingState } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Modal,
  Select,
} from "@/components/ui/primitives";
import { fundChitService } from "@/services/fund-chit.service";
import { reportsService } from "@/services/reports.service";
import { getErrorMessage } from "@/services/api-client";
import { queryKeys } from "@/hooks/queries/query-keys";
import {
  formatBpsToPercent,
  formatDateDDMMYYYY,
  formatPaiseToINR,
  getTodayIstDate,
  rupeesToPaise,
  triggerBlobDownload,
} from "@/lib/format";
import type {
  CollectionSchedule,
  SafeFundChitCycle,
  SafeFundChitGroup,
  SafeFundChitTerm,
} from "@/types/backend";

export function FundChitGroupsTermsPanel({
  groups,
  selectedGroupId,
  onSelectGroup,
  selectedTermId,
  onSelectTerm,
}: {
  groups: SafeFundChitGroup[];
  selectedGroupId: string;
  onSelectGroup: (id: string) => void;
  selectedTermId: string;
  onSelectTerm: (id: string) => void;
}) {
  const queryClient = useQueryClient();

  const [newGroupOpen, setNewGroupOpen] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [groupCode, setGroupCode] = useState("");
  const [groupDesc, setGroupDesc] = useState("");

  const [newTermOpen, setNewTermOpen] = useState(false);
  const [renewModeTerm, setRenewModeTerm] = useState<SafeFundChitTerm | null>(null);
  const [schedule, setSchedule] = useState<CollectionSchedule>("AMAVASAI");
  const [durationCycles, setDurationCycles] = useState("25");
  const [startDate, setStartDate] = useState(getTodayIstDate());
  const [monthlyDay, setMonthlyDay] = useState("5");
  const [interestBps, setInterestBps] = useState("100");
  const [penaltyRupees, setPenaltyRupees] = useState("200");

  const [correctCycle, setCorrectCycle] = useState<SafeFundChitCycle | null>(null);
  const [correctDate, setCorrectDate] = useState("");
  const [correctReason, setCorrectReason] = useState("");

  const [confirmAction, setConfirmAction] = useState<{
    mode: "activate" | "mature" | "close";
    term: SafeFundChitTerm;
  } | null>(null);

  const termsQuery = useQuery({
    queryKey: queryKeys.fundChit.terms(selectedGroupId),
    queryFn: () => fundChitService.listTerms(selectedGroupId, { limit: 50 }),
    enabled: Boolean(selectedGroupId),
  });

  const calendarQuery = useQuery({
    queryKey: queryKeys.fundChit.calendar(selectedTermId),
    queryFn: () => fundChitService.getCalendar(selectedTermId),
    enabled: Boolean(selectedTermId),
  });

  const fundBalanceQuery = useQuery({
    queryKey: queryKeys.fundChit.termFundBalance(selectedTermId),
    queryFn: () => fundChitService.getTermFundBalance(selectedTermId),
    enabled: Boolean(selectedTermId),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["fund-chit"] });
    void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
  };

  const createGroupMut = useMutation({
    mutationFn: () =>
      fundChitService.createGroup({
        groupName: groupName.trim(),
        groupCode: groupCode.trim() || undefined,
        description: groupDesc.trim() || undefined,
      }),
    onSuccess: (created) => {
      toast.success(`Fund Chit group ${created.groupCode} created.`);
      setNewGroupOpen(false);
      setGroupName("");
      setGroupCode("");
      setGroupDesc("");
      onSelectGroup(created.id);
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const saveTermMut = useMutation({
    mutationFn: () => {
      const penaltyPaise = rupeesToPaise(penaltyRupees) ?? 20000;
      const payload = {
        collectionSchedule: schedule,
        durationCycles: Number(durationCycles) || 25,
        startDate,
        monthlyCollectionDay: schedule === "MONTHLY" ? Number(monthlyDay) || 5 : undefined,
        savingsInterestRateBps: Number(interestBps) || 100,
        penaltyAmountPaise: penaltyPaise,
      };
      if (renewModeTerm) {
        return fundChitService.renewTerm(renewModeTerm.id, {
          ...payload,
          renewalNotes: `Renewed from Term #${renewModeTerm.termNumber}`,
        });
      }
      return fundChitService.createTerm(selectedGroupId, payload);
    },
    onSuccess: (term) => {
      toast.success(`Term ${term.termCode} saved.`);
      setNewTermOpen(false);
      setRenewModeTerm(null);
      onSelectTerm(term.id);
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const generateCalMut = useMutation({
    mutationFn: (termId: string) => fundChitService.generateCalendar(termId),
    onSuccess: (cycles) => {
      toast.success(`Generated ${cycles.length} IST collection cycle dates.`);
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const correctCycleMut = useMutation({
    mutationFn: () => {
      if (!correctCycle) throw new Error("No cycle selected");
      return fundChitService.correctCycleDate(correctCycle.id, {
        newCollectionDate: correctDate,
        reason: correctReason.trim(),
        confirmPostedImpact: true,
      });
    },
    onSuccess: () => {
      toast.success("Cycle collection date updated with audit trail.");
      setCorrectCycle(null);
      setCorrectReason("");
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const lifecycleMut = useMutation({
    mutationFn: () => {
      if (!confirmAction) throw new Error("No action");
      if (confirmAction.mode === "activate") {
        return fundChitService.activateTerm(confirmAction.term.id);
      }
      if (confirmAction.mode === "mature") {
        return fundChitService.matureTerm(confirmAction.term.id, "Term completed cycles");
      }
      return fundChitService.closeTerm(confirmAction.term.id, "Financial closure verified");
    },
    onSuccess: (t) => {
      toast.success(`Term ${t.termCode} status is now ${t.status}.`);
      setConfirmAction(null);
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const exportTermStatement = async () => {
    if (!selectedTermId) return;
    try {
      const file = await reportsService.exportStatement("terms", "pdf", selectedTermId);
      triggerBlobDownload(file.blob, file.filename);
      toast.success("Term statement PDF downloaded.");
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const terms = termsQuery.data?.data ?? [];
  const activeTerm = terms.find((x) => x.id === selectedTermId) ?? terms[0] ?? null;
  const cycles = calendarQuery.data ?? [];
  const fb = fundBalanceQuery.data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Select
            value={selectedGroupId}
            onChange={(e) => onSelectGroup(e.target.value)}
            className="w-64"
            aria-label="Select Fund Chit group"
          >
            {groups.length === 0 && <option value="">No Fund Chit groups yet</option>}
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.groupCode} — {g.groupName}
              </option>
            ))}
          </Select>

          <Select
            value={activeTerm?.id ?? ""}
            onChange={(e) => onSelectTerm(e.target.value)}
            className="w-64"
            aria-label="Select Fund Chit term"
          >
            {terms.length === 0 && <option value="">No terms yet</option>}
            {terms.map((term) => (
              <option key={term.id} value={term.id}>
                {term.termCode} • T{term.termNumber} ({term.collectionSchedule} • {term.status})
              </option>
            ))}
          </Select>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => setNewGroupOpen(true)}>
            <Plus className="h-4 w-4" /> New Permanent Group
          </Button>
          {selectedGroupId && (
            <Button
              size="sm"
              onClick={() => {
                setRenewModeTerm(null);
                setNewTermOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> Create Term
            </Button>
          )}
        </div>
      </div>

      {activeTerm && (
        <>
          <Card>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-sm text-[#166534]">
                      {activeTerm.termCode}
                    </span>
                    <StatusBadge status={activeTerm.collectionSchedule} />
                    <StatusBadge status={activeTerm.status} />
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] mt-1">
                    Cycles: <strong>{activeTerm.durationCycles}</strong> • Start{" "}
                    {formatDateDDMMYYYY(activeTerm.startDate)} • Savings Rate{" "}
                    {formatBpsToPercent(activeTerm.savingsInterestRateBps)}/cycle • Penalty{" "}
                    {formatPaiseToINR(activeTerm.penaltyAmountPaise)} (+
                    {activeTerm.normalPaymentWindowDays}d / +{activeTerm.extendedPaymentWindowDays}d windows)
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {!activeTerm.calendarGenerated && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={generateCalMut.isPending}
                      onClick={() => generateCalMut.mutate(activeTerm.id)}
                    >
                      <Calendar className="h-3.5 w-3.5" /> Generate Calendar
                    </Button>
                  )}
                  {activeTerm.status === "DRAFT" && (
                    <Button
                      size="sm"
                      onClick={() => setConfirmAction({ mode: "activate", term: activeTerm })}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Activate Term
                    </Button>
                  )}
                  {activeTerm.status === "ACTIVE" && (
                    <Button
                      size="sm"
                      variant="gold"
                      onClick={() => setConfirmAction({ mode: "mature", term: activeTerm })}
                    >
                      Mark Matured
                    </Button>
                  )}
                  {(activeTerm.status === "MATURED" || activeTerm.status === "SETTLEMENT_IN_PROGRESS") && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setRenewModeTerm(activeTerm);
                        setSchedule(activeTerm.collectionSchedule);
                        setDurationCycles(String(activeTerm.durationCycles));
                        setNewTermOpen(true);
                      }}
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Renew to Next Term
                    </Button>
                  )}
                  {activeTerm.status === "SETTLEMENT_IN_PROGRESS" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setConfirmAction({ mode: "close", term: activeTerm })}
                    >
                      Financially Close Term
                    </Button>
                  )}
                  <Button size="sm" variant="outline" onClick={() => void exportTermStatement()}>
                    Statement PDF
                  </Button>
                </div>
              </div>

              {fb && (
                <div className="grid gap-3 sm:grid-cols-4 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-3 text-xs">
                  <div>
                    <span className="text-[var(--text-secondary)] block">Actual Term Cash</span>
                    <strong className="text-sm text-[#166534] tabular-nums">
                      {formatPaiseToINR(fb.actualTermCashBalancePaise)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[var(--text-secondary)] block">Term Available Funds</span>
                    <strong className="text-sm tabular-nums">
                      {formatPaiseToINR(fb.effectiveAvailableFundsPaise)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[var(--text-secondary)] block">Term Cash Inflows</span>
                    <strong className="text-sm tabular-nums">
                      {formatPaiseToINR(fb.termCashInflowsPaise)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[var(--text-secondary)] block">Term Cash Outflows</span>
                    <strong className="text-sm tabular-nums">
                      {formatPaiseToINR(fb.termCashOutflowsPaise)}
                    </strong>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Calendar Table */}
          <Card>
            <CardHeader>
              <CardTitle>
                Collection Calendar ({cycles.length} cycles — {activeTerm.collectionSchedule})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto max-h-80 overflow-y-auto">
              {calendarQuery.isLoading ? (
                <LoadingState rows={3} />
              ) : calendarQuery.isError ? (
                <ErrorState error={calendarQuery.error} />
              ) : cycles.length === 0 ? (
                <div className="p-5 text-xs text-[var(--text-secondary)]">
                  Click <strong>Generate Calendar</strong> above to compute astronomical IST Amavasai/Pournami or monthly collection dates.
                </div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-[var(--surface)] border-b border-[var(--border-soft)] text-[var(--text-secondary)]">
                    <tr>
                      <th className="px-4 py-2">Cycle</th>
                      <th className="px-4 py-2">Collection Date (IST)</th>
                      <th className="px-4 py-2">Normal Due (+5d)</th>
                      <th className="px-4 py-2">Extended (+10d)</th>
                      <th className="px-4 py-2">Source</th>
                      <th className="px-4 py-2 text-right">Correction</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-soft)]">
                    {cycles.map((c) => (
                      <tr key={c.id}>
                        <td className="px-4 py-2 font-semibold">Cycle {c.cycleNumber}</td>
                        <td className="px-4 py-2 tabular-nums">
                          {formatDateDDMMYYYY(c.collectionDate)}
                          {c.isManuallyAdjusted && (
                            <span className="ml-1.5 text-[10px] text-[#D97706]">(Corrected)</span>
                          )}
                        </td>
                        <td className="px-4 py-2 tabular-nums">{formatDateDDMMYYYY(c.normalDueDate)}</td>
                        <td className="px-4 py-2 tabular-nums">
                          {formatDateDDMMYYYY(c.noPaymentExtendedDueDate)}
                        </td>
                        <td className="px-4 py-2 text-[11px] text-[var(--text-secondary)]">
                          {c.calendarSource}
                        </td>
                        <td className="px-4 py-2 text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setCorrectCycle(c);
                              setCorrectDate(c.collectionDate);
                              setCorrectReason("");
                            }}
                          >
                            Correct Date
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* New Permanent Group Modal */}
      <Modal
        open={newGroupOpen}
        onClose={() => setNewGroupOpen(false)}
        title="Create Permanent Fund Chit Group"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createGroupMut.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <Label htmlFor="fc-gname" required>
              Group Name
            </Label>
            <Input
              id="fc-gname"
              required
              placeholder="e.g. Sri Ramajeyam Amavasai & Fund Chit"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="fc-gcode">Group Code (Optional)</Label>
            <Input
              id="fc-gcode"
              placeholder="Auto-generated if empty"
              value={groupCode}
              onChange={(e) => setGroupCode(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="fc-gdesc">Description</Label>
            <Input id="fc-gdesc" value={groupDesc} onChange={(e) => setGroupDesc(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button variant="outline" onClick={() => setNewGroupOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createGroupMut.isPending}>
              Create Permanent Group
            </Button>
          </div>
        </form>
      </Modal>

      {/* Create / Renew Term Modal */}
      <Modal
        open={newTermOpen}
        onClose={() => {
          setNewTermOpen(false);
          setRenewModeTerm(null);
        }}
        title={
          renewModeTerm
            ? `Renew Term #${renewModeTerm.termNumber} to New Term`
            : "Create Fund Chit Term"
        }
        description="Amavasai, Pournami, and Monthly are collection schedules under the single Fund Chit product. Previous term records remain completely isolated."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveTermMut.mutate();
          }}
          className="space-y-3"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="t-sched" required>
                Collection Schedule
              </Label>
              <Select
                id="t-sched"
                value={schedule}
                onChange={(e) => setSchedule(e.target.value as CollectionSchedule)}
              >
                <option value="AMAVASAI">AMAVASAI (Astronomical New Moon IST)</option>
                <option value="POURNAMI">POURNAMI (Astronomical Full Moon IST)</option>
                <option value="MONTHLY">MONTHLY (Calendar Day)</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="t-dur" required>
                Duration Cycles
              </Label>
              <Input
                id="t-dur"
                type="number"
                required
                min={1}
                max={120}
                value={durationCycles}
                onChange={(e) => setDurationCycles(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="t-start" required>
                Start Date (IST)
              </Label>
              <Input
                id="t-start"
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            {schedule === "MONTHLY" && (
              <div>
                <Label htmlFor="t-mday">Monthly Collection Day (1–31)</Label>
                <Input
                  id="t-mday"
                  type="number"
                  min={1}
                  max={31}
                  value={monthlyDay}
                  onChange={(e) => setMonthlyDay(e.target.value)}
                />
              </div>
            )}
            <div>
              <Label htmlFor="t-bps" required>
                Savings Interest (bps/cycle — 100 = 1%)
              </Label>
              <Input
                id="t-bps"
                type="number"
                min={0}
                value={interestBps}
                onChange={(e) => setInterestBps(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="t-pen" required>
                Recurring Fixed Penalty (₹)
              </Label>
              <Input
                id="t-pen"
                type="number"
                min={0}
                value={penaltyRupees}
                onChange={(e) => setPenaltyRupees(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button
              variant="outline"
              onClick={() => {
                setNewTermOpen(false);
                setRenewModeTerm(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saveTermMut.isPending}>
              {renewModeTerm ? "Create Renewal Term" : "Create Term"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Correct Cycle Date Modal */}
      <Modal
        open={Boolean(correctCycle)}
        onClose={() => setCorrectCycle(null)}
        title={`Audited Date Correction — Cycle ${correctCycle?.cycleNumber ?? ""}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            correctCycleMut.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <Label htmlFor="cc-date" required>
              New Collection Date
            </Label>
            <Input
              id="cc-date"
              type="date"
              required
              value={correctDate}
              onChange={(e) => setCorrectDate(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="cc-reason" required>
              Mandatory Audit Reason
            </Label>
            <Input
              id="cc-reason"
              required
              minLength={3}
              value={correctReason}
              onChange={(e) => setCorrectReason(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button variant="outline" onClick={() => setCorrectCycle(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={correctCycleMut.isPending}>
              Save Audited Correction
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        onConfirm={() => lifecycleMut.mutate()}
        title={
          confirmAction?.mode === "activate"
            ? "Activate Fund Chit Term"
            : confirmAction?.mode === "mature"
              ? "Mark Fund Chit Term Matured"
              : "Financially Close Fund Chit Term"
        }
        description="This transitions the Fund Chit term lifecycle status."
        confirmLabel="Confirm Transition"
        loading={lifecycleMut.isPending}
      />
    </div>
  );
}
