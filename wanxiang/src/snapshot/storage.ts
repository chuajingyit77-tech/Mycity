const PAYLOAD_KEY = 'wanxiang.snapshot.v1'
const SHORT_KEY = 'wanxiang.snapshot.k1'

export function loadStoredPayload(): string | null {
  try {
    const value = window.localStorage.getItem(PAYLOAD_KEY)
    return value && value.length > 0 ? value : null
  } catch {
    return null
  }
}

export function saveStoredPayload(payload: string) {
  try {
    window.localStorage.setItem(PAYLOAD_KEY, payload)
    window.localStorage.removeItem(SHORT_KEY)
  } catch {
    // Private mode or quota issues should not break viewing.
  }
}

export function loadStoredKey(): string | null {
  try {
    const value = window.localStorage.getItem(SHORT_KEY)
    return value && value.length > 0 ? value : null
  } catch {
    return null
  }
}

export function saveStoredKey(key: string) {
  try {
    window.localStorage.setItem(SHORT_KEY, key)
    window.localStorage.removeItem(PAYLOAD_KEY)
  } catch {
    // Private mode or quota issues should not break viewing.
  }
}

export function clearStoredPayload() {
  try {
    window.localStorage.removeItem(PAYLOAD_KEY)
    window.localStorage.removeItem(SHORT_KEY)
  } catch {
    // Ignore storage failures; the in-memory view can still be cleared.
  }
}
