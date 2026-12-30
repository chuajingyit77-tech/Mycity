export type TeamState = 'decide' | 'blocked' | 'active' | 'idle'
export type ItemKind = 'decide' | 'blocked' | 'active' | 'done'

export interface SnapshotTeam {
  bot: string
  name: string
  state: TeamState
  summary: string
  seen: string
}

export interface SnapshotItem {
  n: number
  bot: string
  kind: ItemKind
  title: string
  detail: string
  due: string
  reply: string
  owner: string
  next: string
  late: number
}

export interface StatusSnapshot {
  v: 1
  at: string
  teams: SnapshotTeam[]
  items: SnapshotItem[]
}

export const TEAM_STATES: readonly TeamState[] = ['decide', 'blocked', 'active', 'idle']
export const ITEM_KINDS: readonly ItemKind[] = ['decide', 'blocked', 'active', 'done']

export const STATE_LABEL: Record<TeamState | ItemKind, string> = {
  decide: '等你拍板',
  blocked: '卡住了',
  active: '进行中',
  idle: '先看着',
  done: '刚完成',
}

export const STATE_RANK: Record<TeamState | ItemKind, number> = {
  decide: 0,
  blocked: 1,
  active: 2,
  idle: 3,
  done: 4,
}
