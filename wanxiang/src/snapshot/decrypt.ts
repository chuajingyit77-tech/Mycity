import { parseSnapshot, SnapshotDecodeError } from './decode'
import type { StatusSnapshot } from './types'

function decodeBase64Url(input: string): Uint8Array {
  const trimmed = input.trim()
  if (!trimmed || /[^A-Za-z0-9\-_]/.test(trimmed)) throw new SnapshotDecodeError()
  const padded = trimmed.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((trimmed.length + 3) % 4)
  let binary: string
  try {
    binary = atob(padded)
  } catch {
    throw new SnapshotDecodeError()
  }
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

function asBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  return copy.buffer
}

export function readFragmentKey(hash = window.location.hash): string | null {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash
  if (!raw.startsWith('k=')) return null
  const key = raw.slice(2)
  return key.length > 0 ? key : ''
}

export function isSnapshotKey(key: string): boolean {
  return /^[A-Za-z0-9\-_]{22}$/.test(key)
}

async function fetchEncryptedSnapshot(): Promise<unknown> {
  let response: Response
  try {
    response = await fetch('./snapshot.enc.json', { cache: 'no-store' })
  } catch {
    throw new SnapshotDecodeError('这份快照暂时取不到，请让 Grok Bot 再发一次。')
  }
  if (!response.ok) throw new SnapshotDecodeError('这份快照暂时取不到，请让 Grok Bot 再发一次。')
  try {
    return await response.json()
  } catch {
    throw new SnapshotDecodeError()
  }
}

export async function decryptSnapshotWithKey(keyText: string): Promise<StatusSnapshot> {
  if (!isSnapshotKey(keyText)) throw new SnapshotDecodeError()
  if (!crypto?.subtle) throw new SnapshotDecodeError('这台手机暂时解不开快照，请换系统自带的 Safari 再试')

  const envelope = await fetchEncryptedSnapshot()
  if (!envelope || typeof envelope !== 'object') throw new SnapshotDecodeError()
  const row = envelope as Record<string, unknown>
  if (row.v !== 1 || typeof row.iv !== 'string' || typeof row.ct !== 'string') throw new SnapshotDecodeError()

  const keyBytes = decodeBase64Url(keyText)
  const iv = decodeBase64Url(row.iv)
  const ct = decodeBase64Url(row.ct)
  if (keyBytes.byteLength !== 16 || iv.byteLength !== 12 || ct.byteLength < 17) throw new SnapshotDecodeError()

  try {
    const cryptoKey = await crypto.subtle.importKey('raw', asBuffer(keyBytes), 'AES-GCM', false, ['decrypt'])
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: asBuffer(iv) }, cryptoKey, asBuffer(ct))
    const parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(plain))
    return parseSnapshot(parsed)
  } catch (err) {
    if (err instanceof SnapshotDecodeError) throw err
    throw new SnapshotDecodeError()
  }
}
