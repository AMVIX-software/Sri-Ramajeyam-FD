"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import en from "@/messages/en.json";
import ta from "@/messages/ta.json";
import type { Locale, ThemeMode } from "@/types/domain";

type Dictionary = typeof en;
export type TranslationParams = Record<string, string | number | null | undefined>;

const dictionaries: Record<Locale, Dictionary> = { en, ta };

interface AppContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
  /** Translate a dotted key; `{name}` placeholders are replaced from params. Missing keys return the key. */
  t: (path: string, params?: TranslationParams) => string;
  /** True when the key exists in the active dictionary. */
  hasKey: (path: string) => boolean;
  dict: Dictionary;
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
}

const AppPreferencesContext = createContext<AppContextValue | null>(null);

function resolveKey(obj: Record<string, unknown>, path: string): string {
  const parts = path.split(".");
  let current: unknown = obj;
  for (const part of parts) {
    if (current && typeof current === "object" && part in current) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return path;
    }
  }
  return typeof current === "string" ? current : path;
}

function interpolate(text: string, params?: TranslationParams): string {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, key: string) => {
    const value = params[key];
    return value === null || value === undefined ? match : String(value);
  });
}

export function AppPreferencesProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [locale, setLocaleState] = useState<Locale>("en");
  const [theme, setThemeState] = useState<ThemeMode>("light");

  useEffect(() => {
    const savedLocale = window.localStorage.getItem("sr_locale");
    if (savedLocale === "en" || savedLocale === "ta") {
      setLocaleState(savedLocale);
    }
    const savedTheme = window.localStorage.getItem("sr_theme");
    if (savedTheme === "light" || savedTheme === "dark") {
      setThemeState(savedTheme);
      document.documentElement.classList.toggle("dark", savedTheme === "dark");
    }
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    window.localStorage.setItem("sr_locale", next);
    document.documentElement.lang = next === "ta" ? "ta" : "en";
  }, []);

  const toggleLocale = useCallback(() => {
    setLocale(locale === "en" ? "ta" : "en");
  }, [locale, setLocale]);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
    window.localStorage.setItem("sr_theme", next);
    document.documentElement.classList.toggle("dark", next === "dark");
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === "light" ? "dark" : "light");
  }, [theme, setTheme]);

  const t = useCallback(
    (path: string, params?: TranslationParams) =>
      interpolate(
        resolveKey(dictionaries[locale] as unknown as Record<string, unknown>, path),
        params
      ),
    [locale]
  );

  const hasKey = useCallback(
    (path: string) =>
      resolveKey(dictionaries[locale] as unknown as Record<string, unknown>, path) !== path,
    [locale]
  );

  return (
    <AppPreferencesContext.Provider
      value={{
        locale,
        setLocale,
        toggleLocale,
        t,
        hasKey,
        dict: dictionaries[locale],
        theme,
        setTheme,
        toggleTheme,
      }}
    >
      {children}
    </AppPreferencesContext.Provider>
  );
}

export function useAppPreferences(): AppContextValue {
  const ctx = useContext(AppPreferencesContext);
  if (!ctx) {
    throw new Error("useAppPreferences must be used within AppPreferencesProvider");
  }
  return ctx;
}
