"use client";

import React, { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Megaphone } from "lucide-react";
import { MemberShell } from "@/components/layouts/MemberShell";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/CommonUi";
import { useAnnouncementText } from "@/components/announcements/AnnouncementForm";
import { Button, Card, CardContent, Modal } from "@/components/ui/primitives";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useAppPreferences } from "@/i18n/I18nContext";
import { formatDateTimeIST } from "@/lib/format";
import { announcementsService } from "@/services/announcements.service";

const PAGE_SIZE = 10;

function AnnouncementDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = useAppPreferences();
  const text = useAnnouncementText();
  // Backend returns 404 unless the announcement is published and addressed to this member.
  const query = useQuery({
    queryKey: queryKeys.announcements.detail(id),
    queryFn: () => announcementsService.getById(id),
  });
  const content = query.data ? text(query.data) : null;
  return (
    <Modal open onClose={onClose} title={content?.title ?? t("announcements.title")} maxWidth="max-w-2xl">
      {query.isLoading ? (
        <LoadingState rows={3} />
      ) : query.isError ? (
        <ErrorState title={t("announcements.errorTitle")} error={query.error} />
      ) : content && query.data ? (
        <div className="space-y-2 text-xs">
          <p className="text-[10px] text-[var(--text-secondary)]">
            {t("announcements.publishedOn", { date: formatDateTimeIST(query.data.publishedAt) })}
          </p>
          <p className="whitespace-pre-wrap break-words text-sm text-[var(--text-primary)]">{content.message}</p>
        </div>
      ) : null}
    </Modal>
  );
}

function MemberAnnouncementsContent() {
  const { t } = useAppPreferences();
  const text = useAnnouncementText();
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectedId = searchParams.get("id");
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: queryKeys.announcements.mine({ page }),
    queryFn: () => announcementsService.listMine({ page, limit: PAGE_SIZE }),
  });

  const items = query.data?.data ?? [];
  const totalPages = Math.max(1, query.data?.meta?.totalPages ?? 1);

  return (
    <div className="space-y-4">
      <p className="text-xs text-[var(--text-secondary)]">{t("announcements.noDeliveryNote")}</p>
      {query.isError ? (
        <ErrorState title={t("announcements.errorTitle")} error={query.error} onRetry={() => void query.refetch()} />
      ) : query.isLoading ? (
        <LoadingState rows={3} />
      ) : items.length === 0 ? (
        <EmptyState
          title={t("announcements.emptyMemberTitle")}
          description={t("announcements.emptyMemberDescription")}
          icon={Megaphone}
        />
      ) : (
        <div className="space-y-2.5">
          {items.map((a) => {
            const content = text(a);
            return (
              <Card key={a.id}>
                <CardContent className="p-4 text-xs">
                  <p className="text-sm font-semibold text-[var(--text-primary)]">{content.title}</p>
                  <p className="mt-0.5 text-[10px] text-[var(--text-secondary)]">
                    {t("announcements.publishedOn", { date: formatDateTimeIST(a.publishedAt) })}
                  </p>
                  <p className="mt-2 whitespace-pre-wrap break-words text-[var(--text-primary)] line-clamp-3">
                    {content.message}
                  </p>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="mt-2"
                    onClick={() => router.push(`/member/announcements?id=${a.id}`)}
                  >
                    {t("announcements.readMore")}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
          <span>{t("common.pageOf", { page, total: totalPages })}</span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              {t("common.prev")}
            </Button>
            <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
              {t("common.next")}
            </Button>
          </div>
        </div>
      )}

      {selectedId && /^[a-f0-9]{24}$/i.test(selectedId) && (
        <AnnouncementDetail id={selectedId} onClose={() => router.push("/member/announcements")} />
      )}
    </div>
  );
}

export default function MemberAnnouncementsPage() {
  const { t } = useAppPreferences();
  return (
    <MemberShell title={t("nav.announcements")}>
      <Suspense fallback={<LoadingState rows={3} />}>
        <MemberAnnouncementsContent />
      </Suspense>
    </MemberShell>
  );
}
