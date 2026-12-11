"use client";

import React, { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, Download, Edit3, Lock, Plus, Users, XCircle } from "lucide-react";
import { AdminShell } from "@/components/layouts/AdminShell";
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
import { enrollmentsService, groupsService } from "@/services/groups.service";
import { membersService } from "@/services/members.service";
import { obligationsService } from "@/services/collections.service";
import { reportsService } from "@/services/reports.service";
import { getErrorMessage } from "@/services/api-client";
import { queryKeys } from "@/hooks/queries/query-keys";
import { formatDateDDMMYYYY, formatPaiseToINR, rupeesToPaise, triggerBlobDownload } from "@/lib/format";
import type { LateEnrollmentCalculationResult } from "@/types/backend";

export default function AdminGroupDetailsPage() {
  const params = useParams<{ id: string }>();
  const groupId = params.id;
  const queryClient = useQueryClient();

  const [activateConfirmOpen, setActivateConfirmOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editInitialPayout, setEditInitialPayout] = useState("");
  const [editBaseContrib, setEditBaseContrib] = useState("");
  const [editMonthlyInterest, setEditMonthlyInterest] = useState("");
  const [editDuration, setEditDuration] = useState("25");
  const [editStartMonth, setEditStartMonth] = useState("");
  const [editDueDay, setEditDueDay] = useState("5");

  const [enrollOpen, setEnrollOpen] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState("");
  const [joiningMonthNumber, setJoiningMonthNumber] = useState("1");
  const [latePreview, setLatePreview] = useState<LateEnrollmentCalculationResult | null>(null);

  const groupQuery = useQuery({
    queryKey: queryKeys.groups.detail(groupId),
    queryFn: () => groupsService.getById(groupId),
  });

  const fundBalanceQuery = useQuery({
    queryKey: queryKeys.groups.fundBalance(groupId),
    queryFn: () => groupsService.getFundBalance(groupId),
  });

  const enrollmentsQuery = useQuery({
    queryKey: queryKeys.groups.enrollments(groupId),
    queryFn: () => groupsService.listEnrollments(groupId),
  });

  const reservationsQuery = useQuery({
    queryKey: queryKeys.groups.fundReservations(groupId, "ACTIVE"),
    queryFn: () => groupsService.getFundReservations(groupId, "ACTIVE"),
  });

  const membersQuery = useQuery({
    queryKey: queryKeys.members.list({ limit: 100, status: "ACTIVE" }),
    queryFn: () => membersService.list({ limit: 100, status: "ACTIVE" }),
    enabled: enrollOpen,
  });

  const invalidateAllGroup = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.groups.detail(groupId) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.groups.enrollments(groupId) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.groups.fundBalance(groupId) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.groups.fundReservations(groupId, "ACTIVE") });
    void queryClient.invalidateQueries({ queryKey: queryKeys.groups.all });
  };

  const activateMutation = useMutation({
    mutationFn: () => groupsService.activate(groupId),
    onSuccess: () => {
      toast.success("Group activated. Financial rules are now locked; late/multiple enrollments remain permitted.");
      setActivateConfirmOpen(false);
      invalidateAllGroup();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const updateDraftMutation = useMutation({
    mutationFn: () => {
      const initialPayoutPaise = rupeesToPaise(editInitialPayout);
      const baseContributionPaise = rupeesToPaise(editBaseContrib);
      const monthlyInterestPaise = rupeesToPaise(editMonthlyInterest);
      if (
        initialPayoutPaise === null ||
        baseContributionPaise === null ||
        monthlyInterestPaise === null
      ) {
        throw new Error("Enter valid positive rupee values.");
      }
      return groupsService.update(groupId, {
        name: editName.trim(),
        description: editDesc.trim() || undefined,
        initialPayoutPaise,
        baseContributionPaise,
        monthlyInterestPaise,
        durationMonths: Number(editDuration),
        startMonth: editStartMonth,
        dueDay: Number(editDueDay),
      });
    },
    onSuccess: () => {
      toast.success("Draft group rules updated.");
      setEditOpen(false);
      invalidateAllGroup();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const previewLateMutation = useMutation({
    mutationFn: () =>
      enrollmentsService.previewLateJoining({
        groupId,
        joiningMonthNumber: Math.max(1, Number(joiningMonthNumber) || 1),
      }),
    onSuccess: (res) => setLatePreview(res),
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const createEnrollmentMutation = useMutation({
    mutationFn: () => {
      if (!selectedMemberId) throw new Error("Select a member first.");
      return enrollmentsService.create({
        memberId: selectedMemberId,
        groupId,
        joiningMonthNumber: Math.max(1, Number(joiningMonthNumber) || 1),
      });
    },
    onSuccess: (created) => {
      toast.success(`Enrollment ${created.enrollmentCode} created.`);
      setEnrollOpen(false);
      setLatePreview(null);
      invalidateAllGroup();
      void queryClient.invalidateQueries({ queryKey: queryKeys.obligations.all });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const cancelEnrollmentMutation = useMutation({
    mutationFn: (enrollmentId: string) => enrollmentsService.cancel(enrollmentId),
    onSuccess: () => {
      toast.success("Enrollment cancelled.");
      invalidateAllGroup();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const generateObligationsMutation = useMutation({
    mutationFn: () => obligationsService.generate({ groupId }),
    onSuccess: (res) => {
      toast.success(`Obligations checked: ${res.createdCount} created, ${res.skippedExistingCount} existing.`);
      void queryClient.invalidateQueries({ queryKey: queryKeys.obligations.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.collections.all });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const exportGroupStatement = async (format: "pdf" | "xlsx" | "csv") => {
    try {
      const file = await reportsService.exportStatement("groups", format, groupId);
      triggerBlobDownload(file.blob, file.filename);
      toast.success(`Group statement (${format.toUpperCase()}) downloaded.`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (groupQuery.isLoading) {
    return (
      <AdminShell title="Group Details">
        <LoadingState rows={6} />
      </AdminShell>
    );
  }

  if (groupQuery.isError || !groupQuery.data) {
    return (
      <AdminShell title="Group Details">
        <ErrorState error={groupQuery.error ?? new Error("Group not found")} onRetry={() => void groupQuery.refetch()} />
      </AdminShell>
    );
  }

  const group = groupQuery.data;
  const fb = fundBalanceQuery.data;
  const enrollments = enrollmentsQuery.data ?? [];
  const reservations = reservationsQuery.data ?? [];

  const openEditModal = () => {
    setEditName(group.name);
    setEditDesc(group.description ?? "");
    setEditInitialPayout(String((group.initialPayoutPaise ?? 0) / 100));
    setEditBaseContrib(String((group.baseContributionPaise ?? 0) / 100));
    setEditMonthlyInterest(String((group.monthlyInterestPaise ?? 0) / 100));
    setEditDuration(String(group.durationMonths));
    setEditStartMonth(group.startMonth);
    setEditDueDay(String(group.dueDay));
    setEditOpen(true);
  };

  return (
    <AdminShell
      title={`${group.name} (${group.groupCode})`}
      breadcrumbs={[
        { label: "Dashboard", href: "/admin/dashboard" },
        { label: "Groups", href: "/admin/groups" },
        { label: group.groupCode },
      ]}
    >
      <div className="space-y-5">
        {/* Top Action Card */}
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={group.type} />
                <StatusBadge status={group.status} />
                <span className="text-xs text-[var(--text-secondary)]">
                  Term: {group.startMonth} → {group.endMonth} ({group.durationMonths} months) • Due Day{" "}
                  {group.dueDay}
                </span>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                Distinct Members: <strong>{group.distinctMemberCount}</strong> • Total Enrollments:{" "}
                <strong>{group.totalEnrollments}</strong> (Unlimited per group)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {group.status === "DRAFT" ? (
                <>
                  <Button size="sm" variant="outline" onClick={openEditModal}>
                    <Edit3 className="h-3.5 w-3.5" /> Edit Draft Rules
                  </Button>
                  <Button size="sm" onClick={() => setActivateConfirmOpen(true)}>
                    <CheckCircle2 className="h-3.5 w-3.5" /> Activate Group
                  </Button>
                </>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-secondary)]">
                  <Lock className="h-3.5 w-3.5" /> Financial configuration locked after activation
                </span>
              )}
              <Button
                size="sm"
                variant="outline"
                disabled={generateObligationsMutation.isPending}
                onClick={() => generateObligationsMutation.mutate()}
              >
                Generate Due Obligations
              </Button>
              <Button size="sm" variant="outline" onClick={() => void exportGroupStatement("pdf")}>
                <Download className="h-3.5 w-3.5" /> Group Statement PDF
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Financial & Cash Position Cards */}
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent>
              <span className="text-xs text-[var(--text-secondary)] block">Actual Group Cash</span>
              <span className="text-xl font-bold tabular-nums text-[#166534]">
                {formatPaiseToINR(fb?.actualCashBalancePaise ?? 0)}
              </span>
            </CardContent>
          </Card>
          <Card>
            <CardContent>
              <span className="text-xs text-[var(--text-secondary)] block">
                Reserved ({reservations.length}) / Available Cash
              </span>
              <span className="text-xl font-bold tabular-nums">
                {formatPaiseToINR(fb?.reservedFundsPaise ?? 0)} /{" "}
                <span className="text-[#166534]">{formatPaiseToINR(fb?.availableFundsPaise ?? 0)}</span>
              </span>
            </CardContent>
          </Card>
          <Card>
            <CardContent>
              <span className="text-xs text-[var(--text-secondary)] block">
                Contributions Collected
              </span>
              <span className="text-xl font-bold tabular-nums">
                {formatPaiseToINR(fb?.totalCollectionsPaise ?? 0)}
              </span>
            </CardContent>
          </Card>
          <Card>
            <CardContent>
              <span className="text-xs text-[var(--text-secondary)] block">
                Outstanding Member Dues
              </span>
              <span className="text-xl font-bold tabular-nums text-[#D97706]">
                {formatPaiseToINR(fb?.outstandingMemberInstallmentsPaise ?? 0)}
              </span>
            </CardContent>
          </Card>
        </div>

        {/* Enrollments Table */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#166534]" />
              <span>Enrollments ({enrollments.length})</span>
            </CardTitle>
            <Button
              size="sm"
              disabled={group.status !== "DRAFT" && group.status !== "ACTIVE"}
              onClick={() => {
                setLatePreview(null);
                setEnrollOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> Enroll Member / Add Slot
            </Button>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            {enrollments.length === 0 ? (
              <div className="p-6 text-xs text-[var(--text-secondary)]">
                No members enrolled yet. Multiple enrollments per member and late-joining chits are supported.
              </div>
            ) : (
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-soft)] text-[var(--text-secondary)]">
                    <th className="px-5 py-3">Enrollment Code</th>
                    <th className="px-4 py-3">Member</th>
                    <th className="px-4 py-3">Joining Month</th>
                    <th className="px-4 py-3">Payout Status</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-soft)]">
                  {enrollments.map((enr) => (
                    <tr key={enr.enrollmentId}>
                      <td className="px-5 py-3 font-mono text-xs font-semibold">
                        {enr.enrollmentCode} (Slot #{enr.enrollmentNumber})
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/admin/members/${enr.member.id}`}
                          className="font-semibold text-[#166534] hover:underline"
                        >
                          {enr.member.name}
                        </Link>
                        <span className="block text-[11px] text-[var(--text-secondary)]">
                          {enr.member.memberCode} • {enr.member.phoneNumber}
                        </span>
                      </td>
                      <td className="px-4 py-3 tabular-nums">Month {enr.joiningMonthNumber}</td>
                      <td className="px-4 py-3 text-xs">
                        {enr.confirmedPayoutMonth
                          ? `Disbursed Month ${enr.confirmedPayoutMonth}`
                          : "Not Received"}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={enr.status} />
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        {enr.status === "ACTIVE" && !enr.confirmedPayoutMonth && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={cancelEnrollmentMutation.isPending}
                            onClick={() => cancelEnrollmentMutation.mutate(enr.enrollmentId)}
                          >
                            <XCircle className="h-3.5 w-3.5" /> Cancel
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>

        {/* Payout Schedule */}
        {group.payoutSchedule && group.payoutSchedule.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>
                Monthly Payout Schedule (First {formatPaiseToINR(group.firstMonthPayoutPaise)} → Final{" "}
                {formatPaiseToINR(group.finalMonthPayoutPaise)})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto max-h-96 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-[var(--surface)] border-b border-[var(--border-soft)] text-[var(--text-secondary)]">
                  <tr>
                    <th className="px-4 py-2.5">Month</th>
                    <th className="px-4 py-2.5">Due Date</th>
                    <th className="px-4 py-2.5">Base Contribution</th>
                    <th className="px-4 py-2.5 text-right">Applicable Payout</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-soft)]">
                  {group.payoutSchedule.map((row) => (
                    <tr key={row.monthNumber}>
                      <td className="px-4 py-2 font-medium">
                        M{row.monthNumber} ({row.monthLabel})
                      </td>
                      <td className="px-4 py-2 tabular-nums">{formatDateDDMMYYYY(row.dueDate)}</td>
                      <td className="px-4 py-2 tabular-nums">
                        {formatPaiseToINR(row.baseContributionPaise)}
                      </td>
                      <td className="px-4 py-2 text-right font-semibold tabular-nums text-[#166534]">
                        {formatPaiseToINR(row.payoutAmountPaise)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Activate Confirmation */}
      <ConfirmDialog
        open={activateConfirmOpen}
        onClose={() => setActivateConfirmOpen(false)}
        onConfirm={() => activateMutation.mutate()}
        title="Activate Regular Chit Group"
        description="Once activated, financial configuration parameters become immutable. Existing and late-joining member enrollments remain supported."
        details={[
          { label: "Group", value: `${group.groupCode} — ${group.name}` },
          { label: "Duration", value: `${group.durationMonths} months` },
          { label: "Current Enrollments", value: `${group.totalEnrollments} chits` },
        ]}
        confirmLabel="Activate Group"
        loading={activateMutation.isPending}
      />

      {/* Edit Draft Modal */}
      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit Draft Group Rules">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateDraftMutation.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <Label htmlFor="eg-name" required>
              Group Name
            </Label>
            <Input id="eg-name" value={editName} onChange={(e) => setEditName(e.target.value)} required />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <Label htmlFor="eg-payout" required>
                Initial Payout (₹)
              </Label>
              <Input
                id="eg-payout"
                type="number"
                value={editInitialPayout}
                onChange={(e) => setEditInitialPayout(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="eg-base" required>
                Base Contrib (₹)
              </Label>
              <Input
                id="eg-base"
                type="number"
                value={editBaseContrib}
                onChange={(e) => setEditBaseContrib(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="eg-inc" required>
                Increment (₹)
              </Label>
              <Input
                id="eg-inc"
                type="number"
                value={editMonthlyInterest}
                onChange={(e) => setEditMonthlyInterest(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="eg-dur" required>
                Duration (Months)
              </Label>
              <Input
                id="eg-dur"
                type="number"
                value={editDuration}
                onChange={(e) => setEditDuration(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="eg-start" required>
                Start (YYYY-MM)
              </Label>
              <Input
                id="eg-start"
                value={editStartMonth}
                onChange={(e) => setEditStartMonth(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="eg-due" required>
                Due Day
              </Label>
              <Input
                id="eg-due"
                type="number"
                min={1}
                max={28}
                value={editDueDay}
                onChange={(e) => setEditDueDay(e.target.value)}
                required
              />
            </div>
          </div>
          <div>
            <Label htmlFor="eg-desc">Description</Label>
            <Input id="eg-desc" value={editDesc} onChange={(e) => setEditDesc(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button variant="outline" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateDraftMutation.isPending}>
              {updateDraftMutation.isPending ? "Saving..." : "Save Draft Changes"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Enroll Member / Late-Joining Modal */}
      <Modal
        open={enrollOpen}
        onClose={() => setEnrollOpen(false)}
        title="Enroll Member / Add Additional Chit"
        description="Members may hold multiple chits in the same group. Late-joining members automatically receive previous applicable installment obligations."
      >
        <div className="space-y-4">
          <div>
            <Label htmlFor="enr-member" required>
              Select Member
            </Label>
            <Select
              id="enr-member"
              value={selectedMemberId}
              onChange={(e) => setSelectedMemberId(e.target.value)}
            >
              <option value="">-- Choose active member --</option>
              {(membersQuery.data?.data ?? []).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.memberCode})
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="enr-month" required>
              Joining Group Month Number (1 to {group.durationMonths})
            </Label>
            <Input
              id="enr-month"
              type="number"
              min={1}
              max={group.durationMonths}
              value={joiningMonthNumber}
              onChange={(e) => {
                setJoiningMonthNumber(e.target.value);
                setLatePreview(null);
              }}
            />
          </div>

          {Number(joiningMonthNumber) > 1 && (
            <div className="space-y-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={previewLateMutation.isPending}
                onClick={() => previewLateMutation.mutate()}
              >
                Preview Late-Joining Catch-up Dues
              </Button>
              {latePreview && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs space-y-1">
                  <p>
                    Previous Months Due ({latePreview.previousInstallmentCount} installments):{" "}
                    <strong>{formatPaiseToINR(latePreview.previousMonthDuesPaise)}</strong>
                  </p>
                  <p>
                    Joining Month Due:{" "}
                    <strong>{formatPaiseToINR(latePreview.currentMonthDuePaise)}</strong>
                  </p>
                  <p>
                    Total Payable Immediately:{" "}
                    <strong>{formatPaiseToINR(latePreview.totalJoiningMonthPayablePaise)}</strong>
                  </p>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button variant="outline" onClick={() => setEnrollOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={createEnrollmentMutation.isPending || !selectedMemberId}
              onClick={() => createEnrollmentMutation.mutate()}
            >
              {createEnrollmentMutation.isPending ? "Enrolling..." : "Confirm Enrollment"}
            </Button>
          </div>
        </div>
      </Modal>
    </AdminShell>
  );
}
