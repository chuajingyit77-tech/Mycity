import { useEffect, useMemo, useState } from 'react'
import { BOTS, REALM_LABEL } from '../data/bots'
import { copyPlainText } from './copyReply'
import { replyText } from '../snapshot/decode'
import { clearDecisions, loadDecisions, saveDecisions } from '../snapshot/decisions'
import { decisionsMessage, isSnapshotStale, overdueCount, sortItemsForBoard } from '../snapshot/schedule'
import { type ItemKind, type SnapshotItem, type StatusSnapshot, type TeamState } from '../snapshot/types'

const BOT_NAME = new Map(BOTS.map((bot) => [bot.id, bot.name]))
const BOT_REALM = new Map(BOTS.map((bot) => [bot.id, bot.realm]))

const SECTIONS: Array<{ kind: ItemKind; title: string }> = [
  { kind: 'decide', title: '等你拍板' },
  { kind: 'blocked', title: '卡住了' },
  { kind: 'active', title: '进行中' },
  { kind: 'done', title: '刚完成' },
]

interface CommandCenterProps {
  snapshot: StatusSnapshot | null
  error: string | null
  loadingSnapshot: boolean
  worldReady: boolean
  worldProgress: number
  worldLabel: string
  worldError: string | null
  open: boolean
  focusBotId: string | null
  focusRealmLabel: string | null
  onOpenChange: (open: boolean) => void
  onFlyItem: (item: SnapshotItem) => void
  onClear: () => void
  onClearFocus: () => void
  onDismissError: () => void
}

function teamLine(snapshot: StatusSnapshot, botId: string): { name: string; state: TeamState | null; summary: string } {
  const team = snapshot.teams.find((row) => row.bot === botId)
  return {
    name: team?.name || BOT_NAME.get(botId) || botId,
    state: team?.state ?? null,
    summary: team?.summary ?? '',
  }
}

function countKind(snapshot: StatusSnapshot, kind: ItemKind) {
  return snapshot.items.filter((item) => item.kind === kind).length
}

export function CommandCenter({
  snapshot,
  error,
  loadingSnapshot,
  worldReady,
  worldProgress,
  worldLabel,
  worldError,
  open,
  focusBotId,
  focusRealmLabel,
  onOpenChange,
  onFlyItem,
  onClear,
  onClearFocus,
  onDismissError,
}: CommandCenterProps) {
  const [helpOpen, setHelpOpen] = useState(false)
  const [copied, setCopied] = useState<number | 'all' | null>(null)
  const [fallback, setFallback] = useState<string | null>(null)
  const [marked, setMarked] = useState<number[]>([])

  useEffect(() => {
    if (!snapshot) {
      setMarked([])
      return
    }
    setMarked(loadDecisions(snapshot.at))
  }, [snapshot])

  const focusedItems = useMemo(() => {
    if (!snapshot) return []
    if (focusBotId) return snapshot.items.filter((item) => item.bot === focusBotId)
    if (focusRealmLabel) {
      return snapshot.items.filter((item) => REALM_LABEL[BOT_REALM.get(item.bot) ?? 'palace'] === focusRealmLabel)
    }
    return []
  }, [snapshot, focusBotId, focusRealmLabel])

  const markedItems = useMemo(() => {
    if (!snapshot) return []
    return snapshot.items.filter((item) => marked.includes(item.n))
  }, [snapshot, marked])

  const persistMarks = (next: number[]) => {
    setMarked(next)
    if (snapshot) saveDecisions(snapshot.at, next)
  }

  const toggleMark = (item: SnapshotItem) => {
    persistMarks(marked.includes(item.n) ? marked.filter((id) => id !== item.n) : [...marked, item.n])
  }

  const copyText = async (text: string, key: number | 'all') => {
    const ok = await copyPlainText(text)
    if (ok) {
      setCopied(key)
      setFallback(null)
      window.setTimeout(() => setCopied((current) => (current === key ? null : current)), 1800)
      return
    }
    setCopied(null)
    setFallback(text)
  }

  const visibleItems = (kind: ItemKind) => {
    if (!snapshot) return []
    const rows = snapshot.items.filter((item) => item.kind === kind)
    const scoped = !focusBotId && !focusRealmLabel ? rows : rows.filter((item) => focusedItems.some((focused) => focused.n === item.n))
    return sortItemsForBoard(scoped, snapshot.at)
  }

  if (!open) {
    return (
      <div className="command-dock">
        <button className="command-summary" onClick={() => onOpenChange(true)}>
          <span className="command-summary-kicker">今天的事</span>
          {snapshot ? (
            <span className="command-summary-counts">
              <b className="is-decide">拍板 {countKind(snapshot, 'decide')}</b>
              <b className="is-blocked">卡住 {countKind(snapshot, 'blocked')}</b>
              <b className="is-late">逾期 {overdueCount(snapshot)}</b>
              <b className="is-done">完成 {countKind(snapshot, 'done')}</b>
            </span>
          ) : (
            <span className="command-summary-counts">点开查看</span>
          )}
        </button>
      </div>
    )
  }

  return (
    <section className="command-panel" aria-label="今天的事">
      <button className="command-handle" onClick={() => snapshot && onOpenChange(false)} aria-label="收起，去看城里">
        <i />
      </button>

      <header className="command-head">
        <div>
          <p className="command-kicker">Boss JY · 万象世界</p>
          <h1>今天的事</h1>
        </div>
        <div className="command-head-actions">
          <button className="command-text-btn" onClick={() => setHelpOpen((value) => !value)}>
            怎么用
          </button>
          {snapshot && (
            <button className="command-text-btn is-gold" onClick={() => onOpenChange(false)}>
              看城里
            </button>
          )}
        </div>
      </header>

      {helpOpen && (
        <ol className="command-help">
          <li>打开 Grok Bot 发来的链接看今天的事</li>
          <li>点事项飞过去看</li>
          <li>复制回复发给 Grok Bot 处理</li>
        </ol>
      )}

      {loadingSnapshot && <p className="command-note">正在打开这份快照…</p>}

      {error && (
        <div className="command-error">
          <p>{error}</p>
          <button className="command-text-btn is-gold" onClick={onDismissError}>
            回到原来的万象世界
          </button>
        </div>
      )}

      {snapshot && (
        <>
          <p className="command-stamp">这是 {snapshot.at} 的快照，马来西亚时间，不是实时。</p>
          {isSnapshotStale(snapshot.at) && (
            <p className="command-stale">这份快照已经超过一天了，方便的话请让 Grok Bot 再发一份新的。</p>
          )}

          <div className="command-scoreboard">
            <div className="is-decide">
              <strong>{countKind(snapshot, 'decide')}</strong>
              <span>待拍板</span>
            </div>
            <div className="is-blocked">
              <strong>{countKind(snapshot, 'blocked')}</strong>
              <span>卡住</span>
            </div>
            <div className="is-late">
              <strong>{overdueCount(snapshot)}</strong>
              <span>已逾期</span>
            </div>
            <div className="is-done">
              <strong>{countKind(snapshot, 'done')}</strong>
              <span>已完成</span>
            </div>
          </div>

          {(focusBotId || focusRealmLabel) && (
            <div className="command-focus">
              <p>
                {focusBotId
                  ? `${teamLine(snapshot, focusBotId).name} 这边的事`
                  : `${focusRealmLabel} 这边的事`}
              </p>
              {focusedItems.length === 0 && <p className="command-quiet">这边暂时没有要你看的事项。</p>}
              <button className="command-text-btn" onClick={onClearFocus}>
                看全部
              </button>
            </div>
          )}

          {SECTIONS.map((section) => {
            const rows = visibleItems(section.kind)
            if ((focusBotId || focusRealmLabel) && rows.length === 0) return null
            return (
              <section key={section.kind} className={`command-section kind-${section.kind}`}>
                <h2>
                  <span>{section.title}</span>
                  <em>{rows.length}</em>
                </h2>
                {rows.length === 0 && <p className="command-quiet">这一栏现在是空的。</p>}
                {rows.map((item) => {
                  const team = teamLine(snapshot, item.bot)
                  const realm = BOT_REALM.get(item.bot)
                  const owner = item.owner || team.name
                  const decided = marked.includes(item.n)
                  return (
                    <article key={item.n} className={`command-item kind-${item.kind}${item.late > 0 ? ' is-late' : ''}${decided ? ' is-marked' : ''}`}>
                      <button className="command-item-main" onClick={() => onFlyItem(item)}>
                        <span className="command-num">{item.n}</span>
                        <span className="command-item-body">
                          <strong>{item.title}</strong>
                          <span>
                            {owner}
                            {realm ? ` · ${REALM_LABEL[realm]}` : ''}
                            {item.due ? ` · ${item.due} 前` : ''}
                          </span>
                          {item.late > 0 && <b className="command-late-tag">逾期 {item.late} 天</b>}
                          {item.next && <em>下一步：{item.next}</em>}
                          {item.detail && <em>{item.detail}</em>}
                        </span>
                      </button>
                      <div className="command-item-actions">
                        {item.kind !== 'done' && (
                          <button className={decided ? 'command-mark is-on' : 'command-mark'} onClick={() => toggleMark(item)}>
                            {decided ? '已记下' : '记下'}
                          </button>
                        )}
                        <button className="command-copy" onClick={() => void copyText(replyText(item), item.n)}>
                          {copied === item.n ? '已复制' : '复制回复'}
                        </button>
                      </div>
                    </article>
                  )
                })}
              </section>
            )
          })}

          <div className="command-batch">
            <p>这里记下只是准备要发的话。发给 Grok Bot 之后，事情才会往前走。</p>
            <button
              className="command-copy-all"
              disabled={markedItems.length === 0}
              onClick={() => void copyText(decisionsMessage(markedItems), 'all')}
            >
              {copied === 'all' ? '已复制全部决定' : `复制全部决定${markedItems.length ? ` · ${markedItems.length}` : ''}`}
            </button>
          </div>

          {fallback && (
            <div className="command-fallback">
              <p>复制没有成功，请长按下面这段，再发给 Grok Bot：</p>
              <textarea readOnly value={fallback} rows={5} />
            </div>
          )}

          <footer className="command-foot">
            <button
              className="command-clear"
              onClick={() => {
                clearDecisions()
                onClear()
              }}
            >
              清掉这份快照
            </button>
          </footer>
        </>
      )}

      {!worldReady && !worldError && (
        <p className="command-world">
          城里还在展开 · {worldLabel} {Math.round(worldProgress * 100)}%
        </p>
      )}
      {worldError && <p className="command-world">城里暂时没展开：{worldError}</p>}
    </section>
  )
}
