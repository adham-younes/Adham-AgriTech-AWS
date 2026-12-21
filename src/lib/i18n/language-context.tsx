"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react"
import ar from "./locales/ar.json"
import en from "./locales/en.json"

const dictionaries = { ar, en } as const

export type SupportedLanguage = keyof typeof dictionaries

type TranslateOptions = {
  fallback?: string
  values?: Record<string, string | number>
}

interface LanguageContextValue {
  language: SupportedLanguage
  direction: "ltr" | "rtl"
  toggleLanguage: () => void
  setLanguage: (lang: SupportedLanguage) => void
  t: (key: string, options?: TranslateOptions) => string
  ready: boolean
}

const LanguageContext = createContext<LanguageContextValue | null>(null)

const STORAGE_KEY = "adham-agritech-language"

function getNestedValue(dictionary: Record<string, any>, key: string) {
  return key.split(".").reduce((acc: any, part: string) => {
    if (acc && typeof acc === "object" && part in acc) {
      return acc[part]
    }
    return undefined
  }, dictionary as any) as string | undefined
}

function interpolate(template: string, values?: Record<string, string | number>) {
  if (!values) return template
  return template.replace(/\{(\w+)\}/g, (match, token) => {
    const replacement = values[token]
    return replacement !== undefined ? String(replacement) : match
  })
}

function translate(language: SupportedLanguage, key: string, options?: TranslateOptions) {
  const result = getNestedValue(dictionaries[language], key)
  if (typeof result === "string" && result) return interpolate(result, options?.values)
  const english = getNestedValue(dictionaries.en, key)
  if (typeof english === "string" && english) return interpolate(english, options?.values)
  return options?.fallback ? interpolate(options.fallback, options.values) : key
}

function serverTranslation(key: string, options?: TranslateOptions) {
  return translate("ar", key, options)
}

// React hydrates streamed boundaries independently of the parent language effect.
const subscribeToHydration = () => () => {}
const clientSnapshot = () => true
const serverSnapshot = () => false

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<SupportedLanguage>("ar")
  const [ready, setReady] = useState(false)

  const updateDocumentLanguage = useCallback((lang: SupportedLanguage) => {
    if (typeof document === "undefined") return
    document.documentElement.lang = lang
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr"
    document.body?.setAttribute("dir", document.documentElement.dir)
  }, [])

  const setLanguage = useCallback(
    (lang: SupportedLanguage) => {
      setLanguageState(lang)
      if (typeof window !== "undefined") {
        try { localStorage.setItem(STORAGE_KEY, lang) } catch {}
        // Persist to cookie so server components can render correct language
        try {
          document.cookie = `${STORAGE_KEY}=${lang}; path=/; max-age=31536000`
        } catch {}
      }
      updateDocumentLanguage(lang)
    },
    [updateDocumentLanguage],
  )

  const toggleLanguage = useCallback(() => {
    setLanguage(language === "ar" ? "en" : "ar")
  }, [language, setLanguage])

  useEffect(() => {
    let stored: string | null = null
    try { stored = localStorage.getItem(STORAGE_KEY) } catch {}
    if (stored !== "ar" && stored !== "en") {
      try {
        stored = document.cookie.match(/(?:^|; *)adham-agritech-language=(ar|en)(?:;|$)/)?.[1] ?? null
      } catch {}
    }
    const lang = stored === "ar" || stored === "en"
      ? stored
      : navigator.language.toLowerCase().startsWith("en") ? "en" : "ar"
    setLanguageState(lang)
    updateDocumentLanguage(lang)
    try { document.cookie = `${STORAGE_KEY}=${lang}; path=/; max-age=31536000` } catch {}
    setReady(true)
  }, [updateDocumentLanguage])

  const value = useMemo<LanguageContextValue>(() => ({
    language,
    direction: language === "ar" ? "rtl" : "ltr",
    toggleLanguage,
    setLanguage,
    t: (key, options) => translate(language, key, options),
    ready,
  }), [language, toggleLanguage, setLanguage, ready])

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function useLanguageContext() {
  const context = useContext(LanguageContext)
  const hydrated = useSyncExternalStore(subscribeToHydration, clientSnapshot, serverSnapshot)
  if (!context) {
    throw new Error("useLanguageContext must be used within a LanguageProvider")
  }
  return hydrated ? context : {
    ...context, language: "ar" as const, direction: "rtl" as const, ready: false, t: serverTranslation,
  }
}

