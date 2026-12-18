"use client";

import React, { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "react-toastify/dist/ReactToastify.css";
import { AppPreferencesProvider } from "@/i18n/I18nContext";
import { GlobalToastContainer } from "@/components/common/GlobalToastContainer";
import { AuthProvider } from "@/providers/auth-provider";
import { RealtimeProvider } from "@/providers/realtime-provider";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 20 * 1000,
            refetchOnWindowFocus: false,
            retry: (failureCount, error) => {
              const maybeStatus = (error as { statusCode?: number } | null)?.statusCode;
              if (maybeStatus === 401 || maybeStatus === 403 || maybeStatus === 404) {
                return false;
              }
              return failureCount < 1;
            },
          },
          mutations: {
            retry: false,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <AppPreferencesProvider>
        <AuthProvider>
          <RealtimeProvider>
            {children}
            <GlobalToastContainer />
          </RealtimeProvider>
        </AuthProvider>
      </AppPreferencesProvider>
    </QueryClientProvider>
  );
}
