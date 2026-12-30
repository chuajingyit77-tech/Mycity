const STORAGE_KEY = 'wanxiang.snapshot.v1'

export function loadStoredPayload(): string | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY)
    return value && value.length > 0 ? value : null
  } catch {
    return null
  }
}

export function saveStoredPayload(payload: string) {
  try {
    window.localStorage.setItem(STORAGE_KEY, payload)
  } catch {
    // Private mode or quota issues should not break viewing.
  }
}

export function clearStoredPayload() {
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignore storage failures; the in-memory view can still be cleared.
  }
}
