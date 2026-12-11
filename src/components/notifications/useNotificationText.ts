"use client";

import { useCallback } from "react";
import { useAppPreferences } from "@/i18n/I18nContext";
import type { AppNotification } from "@/services/notifications.service";

/** Localized title/message for a stored notification, falling back to the stored English text. */
export function useNotificationText() {
  const { t, hasKey } = useAppPreferences();
  return useCallback(
    (n: AppNotification): { title: string; message: string } => {
      const params = n.translationParams ?? {};
      const titleKey = `${n.translationKey}.title`;
      const messageKey = `${n.translationKey}.message`;
      return {
        title: hasKey(titleKey) ? t(titleKey, params) : n.title,
        message: hasKey(messageKey) ? t(messageKey, params) : n.message,
      };
    },
    [t, hasKey]
  );
}

/** Only relative in-app routes are followed (never external URLs). */
export function safeActionUrl(url: string | null | undefined): string | null {
  if (!url || !url.startsWith("/") || url.startsWith("//")) return null;
  return url;
}
