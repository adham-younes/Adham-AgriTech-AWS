"use client"

import { createContext, useContext, useEffect, useState, type Dispatch, type ReactNode, type SetStateAction } from "react"
import { usePathname, useSearchParams } from "next/navigation"

type Selection = { path: string; id: string | null }
const SelectedField = createContext<Selection | null>(null)
const UpdateField = createContext<Dispatch<SetStateAction<Selection | null>> | null>(null)

export function FieldNavigationProvider({ children }: { children: ReactNode }) {
  const [selection, setSelection] = useState<Selection | null>(null)
  return <UpdateField.Provider value={setSelection}><SelectedField.Provider value={selection}>{children}</SelectedField.Provider></UpdateField.Provider>
}

// A form or map can change its field without navigating away from the page.
export function usePageField(id: string | null | undefined) {
  const path = usePathname() ?? ""
  const update = useContext(UpdateField)
  useEffect(() => {
    if (!update || id === undefined) return
    const selection = { path, id: id || null }
    update(selection)
    return () => update(previous => previous === selection ? null : previous)
  }, [id, path, update])
}

export function useNavigationField() {
  const path = usePathname() ?? ""
  const query = useSearchParams()
  const selection = useContext(SelectedField)
  const fieldRoute = path.match(/^\/dashboard\/(?:fields|crop-monitoring)\/([0-9a-f-]{36})(?:\/boundary)?$/i)
  if (fieldRoute) return fieldRoute[1]
  if (selection?.path === path) return selection.id
  return query?.get("field_id") || null
}
