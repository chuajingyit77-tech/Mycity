import type { SnapshotItem, StatusSnapshot } from './types'

export function parseMalaysiaAt(at: string): number | null {
  const match = at.trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/)
  if (!match) return null
  const stamp = Date.parse(`${match[1]}-${match[2]}-${match[3]}T${match[4] ?? '00'}:${match[5] ?? '00'}:${match[6] ?? '00'}+08:00`)
  return Number.isFinite(stamp) ? stamp : null
}

export function isSnapshotStale(at: string, now = Date.now()): boolean {
  const stamp = parseMalaysiaAt(at)
  if (stamp === null) return false
  return now - stamp > 24 * 60 * 60 * 1000
}

function dueStamp(due: string, at: string): number | null {
  const text = due.trim()
  if (!text) return null
  const full = text.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (full) {
    const stamp = Date.parse(`${full[1]}-${full[2]}-${full[3]}T23:59:00+08:00`)
    return Number.isFinite(stamp) ? stamp : null
  }
  const short = text.match(/^(\d{1,2})-(\d{1,2})$/)
  const base = parseMalaysiaAt(at)
  if (!short || base === null) return null
  const year = new Date(base).getUTCFullYear()
  const month = short[1].padStart(2, '0')
  const day = short[2].padStart(2, '0')
  let stamp = Date.parse(`${year}-${month}-${day}T23:59:00+08:00`)
  if (!Number.isFinite(stamp)) return null
  if (stamp < base - 180 * 24 * 60 * 60 * 1000) {
    stamp = Date.parse(`${year + 1}-${month}-${day}T23:59:00+08:00`)
  }
  return Number.isFinite(stamp) ? stamp : null
}

export function sortItemsForBoard(items: SnapshotItem[], at: string): SnapshotItem[] {
  return items.slice().sort((a, b) => {
    const aLate = a.late > 0 ? 1 : 0
    const bLate = b.late > 0 ? 1 : 0
    if (aLate !== bLate) return bLate - aLate
    if (a.late !== b.late) return b.late - a.late
    const aDue = dueStamp(a.due, at)
    const bDue = dueStamp(b.due, at)
    if (aDue !== null && bDue !== null && aDue !== bDue) return aDue - bDue
    if (aDue !== null && bDue === null) return -1
    if (aDue === null && bDue !== null) return 1
    return a.n - b.n
  })
}

export function overdueCount(snapshot: StatusSnapshot): number {
  return snapshot.items.filter((item) => item.late > 0).length
}

export function decisionsMessage(items: SnapshotItem[]): string {
  const lines = items
    .slice()
    .sort((a, b) => a.n - b.n)
    .map((item) => `${item.n} ${item.reply || item.title}`.trim())
  return ['已拍板，请按下面处理：', ...lines].join('\n')
}
