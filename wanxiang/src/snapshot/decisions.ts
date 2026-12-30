const STORAGE_KEY = 'wanxiang.decisions.v1'

interface StoredDecisions {
  stamp: string
  ids: number[]
}

export function loadDecisions(stamp: string): number[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as StoredDecisions
    if (!parsed || parsed.stamp !== stamp || !Array.isArray(parsed.ids)) return []
    return parsed.ids.filter((id) => Number.isInteger(id) && id > 0)
  } catch {
    return []
  }
}

export function saveDecisions(stamp: string, ids: number[]) {
  try {
    const payload: StoredDecisions = { stamp, ids: [...new Set(ids)].sort((a, b) => a - b) }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
  } catch {
    // Local marks are optional; viewing still works without storage.
  }
}

export function clearDecisions() {
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignore storage failures.
  }
}
