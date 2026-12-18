import {
  toast as toastify,
  type Id,
  type ToastOptions,
  type ToastPromiseParams,
  type UpdateOptions,
} from "react-toastify";
import { getErrorMessage } from "@/services/api-client";

const HTML_TAG_PATTERN = /<\/?[a-z][\s\S]*>/i;
const DOCTYPE_PATTERN = /<!doctype/i;

/**
 * Strips untrusted HTML/markup so raw backend/proxy HTML pages are never displayed in toasts.
 */
export function sanitizeToastMessage(raw: string, fallback = "Operation failed."): string {
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  if (DOCTYPE_PATTERN.test(trimmed) || HTML_TAG_PATTERN.test(trimmed)) {
    const stripped = trimmed
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!stripped || stripped.length > 240 || /<!doctype/i.test(stripped)) {
      return fallback;
    }
    return stripped;
  }
  return trimmed;
}

/**
 * Generates a deterministic toastId for error deduplication so identical API failures
 * do not stack multiple duplicate error notifications simultaneously.
 */
export function buildErrorToastId(message: string): string {
  const normalized = message.trim().toLowerCase().slice(0, 120);
  let hash = 0;
  for (let i = 0; i < normalized.length; i += 1) {
    hash = (hash * 31 + normalized.charCodeAt(i)) | 0;
  }
  return `sr-err-${Math.abs(hash)}`;
}

export const appToast = {
  success(message: string, options?: ToastOptions): Id {
    return toastify.success(sanitizeToastMessage(message, "Completed."), {
      autoClose: 3800,
      ...options,
    });
  },

  error(message: string, options?: ToastOptions): Id {
    const safeMessage = sanitizeToastMessage(message, "Operation failed.");
    const toastId = options?.toastId ?? buildErrorToastId(safeMessage);
    if (toastify.isActive(toastId)) {
      return toastId;
    }
    return toastify.error(safeMessage, {
      autoClose: 5000,
      toastId,
      ...options,
    });
  },

  warning(message: string, options?: ToastOptions): Id {
    return toastify.warning(sanitizeToastMessage(message, "Warning."), {
      autoClose: 4500,
      ...options,
    });
  },

  info(message: string, options?: ToastOptions): Id {
    return toastify.info(sanitizeToastMessage(message, "Information."), {
      autoClose: 3800,
      ...options,
    });
  },

  loading(message: string, options?: ToastOptions): Id {
    return toastify.loading(sanitizeToastMessage(message, "Processing..."), options);
  },

  update<TData = unknown>(id: Id, options: UpdateOptions<TData>): void {
    toastify.update(id, options);
  },

  dismiss(id?: Id): void {
    toastify.dismiss(id);
  },

  promise<TData = unknown, TError = unknown, TPending = unknown>(
    promise: Promise<TData> | (() => Promise<TData>),
    messages: ToastPromiseParams<TData, TError, TPending>,
    options?: ToastOptions<TData>,
  ): Promise<TData> {
    return toastify.promise(promise, messages, options);
  },

  apiError(error: unknown, fallback = "Unable to process request.", options?: ToastOptions): Id {
    const message = getErrorMessage(error, fallback);
    return appToast.error(message, options);
  },
};

export const toast = {
  success: appToast.success,
  error: appToast.error,
  warning: appToast.warning,
  info: appToast.info,
  loading: appToast.loading,
  promise: appToast.promise,
  dismiss: appToast.dismiss,
  update: appToast.update,
  apiError: appToast.apiError,
};
