"use client"

import { createBrowserDbClient } from "@/lib/db/browser"

/** Compatibility wrapper for components that used to import createBrowserClient. */
export function createBrowserClient(_url?: string, _key?: string) {
  return createBrowserDbClient()
}
