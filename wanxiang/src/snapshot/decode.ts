import { BOTS } from '../data/bots'
import {
  ITEM_KINDS,
  TEAM_STATES,
  type ItemKind,
  type SnapshotItem,
  type SnapshotTeam,
  type StatusSnapshot,
  type TeamState,
} from './types'

const BOT_IDS = new Set(BOTS.map((bot) => bot.id))
const MAX_TEAMS = 60
const MAX_ITEMS = 200
const MAX_TEXT = 280

export class SnapshotDecodeError extends Error {
  constructor(message = '这份快照打不开') {
    super(message)
    this.name = 'SnapshotDecodeError'
  }
}

function asText(value: unknown, max = MAX_TEXT): string {
  if (typeof value !== 'string') return ''
  return value.replace(/\s+/g, ' ').trim().slice(0, max)
}

function asBotId(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const id = value.trim()
  return BOT_IDS.has(id) ? id : null
}

function asTeamState(value: unknown): TeamState | null {
  return typeof value === 'string' && (TEAM_STATES as readonly string[]).includes(value) ? (value as TeamState) : null
}

function asItemKind(value: unknown): ItemKind | null {
  return typeof value === 'string' && (ITEM_KINDS as readonly string[]).includes(value) ? (value as ItemKind) : null
}

function decodeBase64Url(input: string): Uint8Array {
  const trimmed = input.trim()
  if (!trimmed || /[^A-Za-z0-9\-_]/.test(trimmed)) {
    throw new SnapshotDecodeError()
  }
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

async function inflateRaw(bytes: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream !== 'function') {
    throw new SnapshotDecodeError('这台手机暂时解不开快照，请换系统自带的 Safari 再试')
  }
  try {
    const copy = new Uint8Array(bytes.byteLength)
    copy.set(bytes)
    const stream = new Blob([copy]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
    const buffer = await new Response(stream).arrayBuffer()
    return new Uint8Array(buffer)
  } catch {
    throw new SnapshotDecodeError()
  }
}

function parseTeam(raw: unknown): SnapshotTeam | null {
  if (!raw || typeof raw !== 'object') return null
  const row = raw as Record<string, unknown>
  const bot = asBotId(row.bot)
  const state = asTeamState(row.state)
  if (!bot || !state) return null
  return {
    bot,
    name: asText(row.name, 40) || bot,
    state,
    summary: asText(row.summary),
    seen: asText(row.seen, 16),
  }
}

function asLate(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.max(0, Math.min(999, Math.trunc(value)))
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) return Math.max(0, Math.min(999, Number(value.trim())))
  return 0
}

function parseItem(raw: unknown): SnapshotItem | null {
  if (!raw || typeof raw !== 'object') return null
  const row = raw as Record<string, unknown>
  const bot = asBotId(row.bot)
  const kind = asItemKind(row.kind)
  const n = typeof row.n === 'number' && Number.isFinite(row.n) ? Math.trunc(row.n) : Number.NaN
  if (!bot || !kind || !Number.isInteger(n) || n < 1 || n > 9999) return null
  return {
    n,
    bot,
    kind,
    title: asText(row.title, 80) || `事项 ${n}`,
    detail: asText(row.detail),
    due: asText(row.due, 16),
    reply: asText(row.reply, 160),
    owner: asText(row.owner, 40),
    next: asText(row.next, 80),
    late: asLate(row.late),
  }
}

export function parseSnapshot(raw: unknown): StatusSnapshot {
  if (!raw || typeof raw !== 'object') throw new SnapshotDecodeError()
  const data = raw as Record<string, unknown>
  if (data.v !== 1) throw new SnapshotDecodeError()
  const at = asText(data.at, 32)
  if (!at) throw new SnapshotDecodeError()
  const teams = Array.isArray(data.teams) ? data.teams.slice(0, MAX_TEAMS).map(parseTeam).filter((row): row is SnapshotTeam => row !== null) : []
  const items = Array.isArray(data.items) ? data.items.slice(0, MAX_ITEMS).map(parseItem).filter((row): row is SnapshotItem => row !== null) : []
  items.sort((a, b) => a.n - b.n)
  return { v: 1, at, teams, items }
}

export async function decodeSnapshotPayload(payload: string): Promise<StatusSnapshot> {
  const compressed = decodeBase64Url(payload)
  if (compressed.byteLength === 0 || compressed.byteLength > 80_000) throw new SnapshotDecodeError()
  const inflated = await inflateRaw(compressed)
  if (inflated.byteLength === 0 || inflated.byteLength > 200_000) throw new SnapshotDecodeError()
  let parsed: unknown
  try {
    parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(inflated))
  } catch {
    throw new SnapshotDecodeError()
  }
  return parseSnapshot(parsed)
}

export function readFragmentPayload(hash = window.location.hash): string | null {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash
  if (!raw.startsWith('s=')) return null
  const payload = raw.slice(2)
  return payload.length > 0 ? payload : ''
}

export function replyText(item: SnapshotItem): string {
  const body = item.reply || item.title
  return `${item.n} ${body}`.trim()
}
