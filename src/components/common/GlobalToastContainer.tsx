"use client";

import React from "react";
import { ToastContainer, Slide } from "react-toastify";
import { useAppPreferences } from "@/i18n/I18nContext";

/**
 * Single global React-Toastify container mounted once at the App Router root provider.
 * Tracks Sri Ramajeyam light/dark theme and provides accessible, deduplicated notifications.
 */
export function GlobalToastContainer() {
  const { theme } = useAppPreferences();

  return (
    <ToastContainer
      position="top-right"
      autoClose={4000}
      hideProgressBar={false}
      newestOnTop
      closeOnClick
      rtl={false}
      pauseOnFocusLoss
      draggable={false}
      pauseOnHover
      closeButton
      transition={Slide}
      theme={theme === "dark" ? "dark" : "light"}
      limit={4}
      aria-label="Notifications"
      toastClassName="sr-toast"
    />
  );
}
