"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button, Input, Label, Modal, Select, Textarea } from "@/components/ui/primitives";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useAppPreferences } from "@/i18n/I18nContext";
import {
  announcementsService,
  type Announcement,
  type AnnouncementAudienceType,
  type AnnouncementPayload,
} from "@/services/announcements.service";

export function AnnouncementFormModal({
  open,
  initial,
  saving,
  onClose,
  onSubmit,
}: {
  open: boolean;
  initial: Announcement | null;
  saving: boolean;
  onClose: () => void;
  onSubmit: (payload: AnnouncementPayload) => void;
}) {
  const { t } = useAppPreferences();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [titleTa, setTitleTa] = useState(initial?.titleTa ?? "");
  const [message, setMessage] = useState(initial?.message ?? "");
  const [messageTa, setMessageTa] = useState(initial?.messageTa ?? "");
  const [audienceType, setAudienceType] = useState<AnnouncementAudienceType>(
    initial?.audienceType ?? "ALL_MEMBERS"
  );
  const [groupIds, setGroupIds] = useState<string[]>(initial?.targetGroups.map((g) => g.id) ?? []);
  const [error, setError] = useState<string | null>(null);

  const groupsQuery = useQuery({
    queryKey: queryKeys.announcements.targetGroups,
    queryFn: () => announcementsService.targetGroups(),
    enabled: open && audienceType === "SELECTED_GROUPS",
  });

  const toggleGroup = (id: string) =>
    setGroupIds((prev) => (prev.includes(id) ? prev.filter((g) => g !== id) : [...prev, id]));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (audienceType === "SELECTED_GROUPS" && groupIds.length === 0) {
      setError(t("announcements.selectAtLeastOneGroup"));
      return;
    }
    setError(null);
    onSubmit({
      title: title.trim(),
      titleTa: titleTa.trim() || null,
      message: message.trim(),
      messageTa: messageTa.trim() || null,
      audienceType,
      targetGroupIds: audienceType === "SELECTED_GROUPS" ? groupIds : [],
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? t("announcements.editAnnouncement") : t("announcements.newAnnouncement")}
      description={t("announcements.plainTextNote")}
      maxWidth="max-w-2xl"
    >
      <form className="space-y-4 text-xs" onSubmit={submit}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="ann-title" required>
              {t("announcements.titleEn")}
            </Label>
            <Input id="ann-title" value={title} onChange={(e) => setTitle(e.target.value)} minLength={3} maxLength={150} required />
          </div>
          <div>
            <Label htmlFor="ann-title-ta">{t("announcements.titleTa")}</Label>
            <Input id="ann-title-ta" value={titleTa} onChange={(e) => setTitleTa(e.target.value)} maxLength={150} lang="ta" />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="ann-message" required>
              {t("announcements.messageEn")}
            </Label>
            <Textarea id="ann-message" rows={5} value={message} onChange={(e) => setMessage(e.target.value)} minLength={3} maxLength={4000} required />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="ann-message-ta">{t("announcements.messageTa")}</Label>
            <Textarea id="ann-message-ta" rows={5} value={messageTa} onChange={(e) => setMessageTa(e.target.value)} maxLength={4000} lang="ta" />
          </div>
          <div>
            <Label htmlFor="ann-audience">{t("announcements.audience")}</Label>
            <Select
              id="ann-audience"
              value={audienceType}
              onChange={(e) => setAudienceType(e.target.value as AnnouncementAudienceType)}
            >
              <option value="ALL_MEMBERS">{t("announcements.audienceALL_MEMBERS")}</option>
              <option value="SELECTED_GROUPS">{t("announcements.audienceSELECTED_GROUPS")}</option>
            </Select>
          </div>
        </div>

        {audienceType === "SELECTED_GROUPS" && (
          <fieldset className="rounded-xl border border-[var(--border-soft)] p-3">
            <legend className="px-1 font-medium text-[var(--text-secondary)]">{t("announcements.selectGroups")}</legend>
            {groupsQuery.isLoading ? (
              <p className="text-[var(--text-secondary)]">{t("common.loading")}</p>
            ) : (groupsQuery.data ?? []).length === 0 ? (
              <p className="text-[var(--text-secondary)]">{t("announcements.noGroups")}</p>
            ) : (
              <div className="grid max-h-48 gap-1.5 overflow-y-auto sm:grid-cols-2">
                {(groupsQuery.data ?? []).map((g) => (
                  <label key={g.id} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-[#166534]"
                      checked={groupIds.includes(g.id)}
                      onChange={() => toggleGroup(g.id)}
                    />
                    <span>
                      {g.name}{" "}
                      <span className="text-[var(--text-secondary)]">({t(`announcements.groupKind${g.kind}`)})</span>
                    </span>
                  </label>
                ))}
              </div>
            )}
          </fieldset>
        )}

        {error && <p className="text-red-700 dark:text-red-300">{error}</p>}

        <div className="flex items-center justify-end gap-2 border-t border-[var(--border-soft)] pt-3">
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? t("common.saving") : t("announcements.saveDraft")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** Locale-aware plain-text rendering (React escapes content; never rendered as HTML). */
export function useAnnouncementText() {
  const { locale } = useAppPreferences();
  return (a: Announcement) => ({
    title: locale === "ta" && a.titleTa ? a.titleTa : a.title,
    message: locale === "ta" && a.messageTa ? a.messageTa : a.message,
  });
}
