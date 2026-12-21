type View = { selectedId?: string | null; fitRequest: number; hasFields: boolean }

export function footprintView(previous: View | null, current: View, hasUserCamera: boolean) {
  if (!current.hasFields) return 'keep'
  if (previous && (previous.fitRequest !== current.fitRequest ||
      (previous.hasFields && previous.selectedId !== current.selectedId))) return 'requested'
  return hasUserCamera || previous?.hasFields ? 'keep' : 'initial'
}
