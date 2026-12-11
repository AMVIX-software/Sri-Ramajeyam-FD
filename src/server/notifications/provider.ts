export interface AuthenticationOtpPayload {
  mobile: string;
  otpCode: string;
  locale: "en" | "ta";
}

export interface PaymentReminderPayload {
  mobile: string;
  memberName: string;
  groupName: string;
  dueDateLabel: string;
  locale: "en" | "ta";
}

export interface PaymentConfirmationPayload {
  mobile: string;
  receiptNumber: string;
  amountFormatted: string;
  locale: "en" | "ta";
}

export interface NotificationResult {
  delivered: boolean;
  provider: "disabled" | "mock" | "meta";
  messageId?: string;
  reason?: string;
}

export interface NotificationProvider {
  sendAuthenticationOtp(payload: AuthenticationOtpPayload): Promise<NotificationResult>;
  sendPaymentReminder(payload: PaymentReminderPayload): Promise<NotificationResult>;
  sendPaymentConfirmation(payload: PaymentConfirmationPayload): Promise<NotificationResult>;
}

/**
 * Production default while Meta WABA error 131031 remains unresolved.
 */
export class DisabledNotificationProvider implements NotificationProvider {
  async sendAuthenticationOtp(): Promise<NotificationResult> {
    return {
      delivered: false,
      provider: "disabled",
      reason: "WHATSAPP_ENABLED=false (WhatsApp integration disabled)",
    };
  }
  async sendPaymentReminder(): Promise<NotificationResult> {
    return {
      delivered: false,
      provider: "disabled",
      reason: "WHATSAPP_ENABLED=false (WhatsApp integration disabled)",
    };
  }
  async sendPaymentConfirmation(): Promise<NotificationResult> {
    return {
      delivered: false,
      provider: "disabled",
      reason: "WHATSAPP_ENABLED=false (WhatsApp integration disabled)",
    };
  }
}

export class MockNotificationProvider implements NotificationProvider {
  async sendAuthenticationOtp(payload: AuthenticationOtpPayload): Promise<NotificationResult> {
    return {
      delivered: true,
      provider: "mock",
      messageId: `mock-otp-${payload.mobile.slice(-4)}-${Date.now()}`,
    };
  }
  async sendPaymentReminder(payload: PaymentReminderPayload): Promise<NotificationResult> {
    return {
      delivered: true,
      provider: "mock",
      messageId: `mock-rem-${payload.mobile.slice(-4)}-${Date.now()}`,
    };
  }
  async sendPaymentConfirmation(payload: PaymentConfirmationPayload): Promise<NotificationResult> {
    return {
      delivered: true,
      provider: "mock",
      messageId: `mock-conf-${payload.receiptNumber}`,
    };
  }
}

export class MetaWhatsAppProvider implements NotificationProvider {
  async sendAuthenticationOtp(): Promise<NotificationResult> {
    throw new Error("MetaWhatsAppProvider is locked until Phase 8 explicit owner approval.");
  }
  async sendPaymentReminder(): Promise<NotificationResult> {
    throw new Error("MetaWhatsAppProvider is locked until Phase 8 explicit owner approval.");
  }
  async sendPaymentConfirmation(): Promise<NotificationResult> {
    throw new Error("MetaWhatsAppProvider is locked until Phase 8 explicit owner approval.");
  }
}

export function getNotificationProvider(): NotificationProvider {
  const mode = process.env.WHATSAPP_PROVIDER ?? "disabled";
  const enabled = process.env.WHATSAPP_ENABLED === "true";
  if (!enabled || mode === "disabled") {
    return new DisabledNotificationProvider();
  }
  if (mode === "mock" && process.env.NODE_ENV !== "production") {
    return new MockNotificationProvider();
  }
  if (mode === "meta") {
    return new MetaWhatsAppProvider();
  }
  return new DisabledNotificationProvider();
}

/**
 * Generates a manual non-sensitive WhatsApp share link requiring explicit admin click.
 * Never includes private financial amounts, balances, or member IDs in query parameters.
 */
export function buildManualNonSensitiveReminderUrl(groupName: string, dueDateLabel: string): string {
  const text = `Sri Ramajeyam Reminder: Monthly contribution cycle for ${groupName} is due on ${dueDateLabel}. Please check your member portal for details.`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
