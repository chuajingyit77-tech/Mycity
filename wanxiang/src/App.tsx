import { useEffect, useMemo, useRef, useState } from 'react'
import { CommandCenter } from './command/CommandCenter'
import { BOTS, EGG_PROPOSALS, REALM_LABEL, type RealmId } from './data/bots'
import { decodeSnapshotPayload, readFragmentPayload, SnapshotDecodeError } from './snapshot/decode'
import { decryptSnapshotWithKey, readFragmentKey } from './snapshot/decrypt'
import { clearStoredPayload, loadStoredKey, loadStoredPayload, saveStoredKey, saveStoredPayload } from './snapshot/storage'
import { STATE_LABEL, STATE_RANK, type SnapshotItem, type StatusSnapshot, type TeamState } from './snapshot/types'
import type { BotRuntime, CameraPresetId, CommandView, LightingId, LogEntry } from './world/types'
import { WanxiangWorld } from './world/WanxiangWorld'
import './index.css'

const CAMERA_PRESETS: Array<{ id: CameraPresetId; label: string }> = [
  { id: 'panorama', label: '全景' },
  { id: 'palace', label: '千相宫' },
  { id: 'academy', label: '星辉学院' },
  { id: 'rose', label: '玫瑰窗特写' },
  { id: 'sanctuary', label: '深海水晶宫' },
  { id: 'ark', label: '星环方舟' },
  { id: 'bridge', label: '方舟舰桥特写' },
  { id: 'kunlun', label: '昆仑山海' },
  { id: 'spirit', label: '仙灵特写' },
  { id: 'steam', label: '蒸汽心城' },
  { id: 'detail', label: '贴脸看细节' },
  { id: 'citadel', label: '军贸要塞' },
  { id: 'airport', label: 'HDJ 空港' },
  { id: 'observatory', label: '资本观星台' },
  { id: 'tour', label: '电影环游' },
]

const LIGHTS: Array<{ id: LightingId; label: string }> = [
  { id: 'aurora', label: '极光盛典' },
  { id: 'star', label: '星夜' },
  { id: 'dusk', label: '暮色' },
  { id: 'dawn', label: '晨光' },
]

const REALM_FILTERS: Array<RealmId | 'all'> = ['all', 'palace', 'academy', 'sanctuary', 'kunlun', 'steam', 'ark', 'citadel', 'airport', 'observatory']
const BOT_REALM = new Map(BOTS.map((bot) => [bot.id, bot.realm]))

function commandViewFromSnapshot(snapshot: StatusSnapshot): CommandView {
  const bots = BOTS.map((bot) => {
    const team = snapshot.teams.find((row) => row.bot === bot.id)
    const count = snapshot.items.filter((item) => item.bot === bot.id).length
    if (!team && count === 0) return { botId: bot.id, label: '', quiet: true }
    const state = team?.state
    const label = [state ? STATE_LABEL[state] : '', count > 0 ? `${count} 件` : ''].filter(Boolean).join(' · ')
    return { botId: bot.id, label: label || '有事项', quiet: false }
  })

  const realms = REALM_FILTERS.filter((id): id is RealmId => id !== 'all').flatMap((realm) => {
    const realmBots = BOTS.filter((bot) => bot.realm === realm).map((bot) => bot.id)
    const teams = snapshot.teams.filter((team) => realmBots.includes(team.bot))
    const items = snapshot.items.filter((item) => realmBots.includes(item.bot))
    if (teams.length === 0 && items.length === 0) return []
    const states: Array<TeamState | SnapshotItem['kind']> = [...teams.map((team) => team.state), ...items.map((item) => item.kind)]
    const state = states.slice().sort((a, b) => STATE_RANK[a] - STATE_RANK[b])[0] ?? 'idle'
    return [{ realm, label: STATE_LABEL[state], state, count: items.length }]
  })

  return { bots, realms }
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const labelRef = useRef<HTMLDivElement>(null)
  const worldRef = useRef<WanxiangWorld | null>(null)
  const pendingFly = useRef<string | null>(null)

  const [progress, setProgress] = useState(0)
  const [loadingLabel, setLoadingLabel] = useState('正在唤醒万象世界')
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lighting, setLighting] = useState<LightingId>('aurora')
  const [preset, setPreset] = useState<CameraPresetId>('panorama')
  const [labels, setLabels] = useState(true)
  const [follow, setFollow] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const [tab, setTab] = useState<'live' | 'egg' | 'bots'>('live')
  const [bots, setBots] = useState<BotRuntime[]>([])
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [eggRealm, setEggRealm] = useState('千相宫')
  const [eggTask, setEggTask] = useState('准备巡检')
  const [realmFilter, setRealmFilter] = useState<RealmId | 'all'>('all')

  const [snapshot, setSnapshot] = useState<StatusSnapshot | null>(null)
  const [snapshotError, setSnapshotError] = useState<string | null>(null)
  const [snapshotLoading, setSnapshotLoading] = useState(() => Boolean(readFragmentPayload() || readFragmentKey() || loadStoredPayload() || loadStoredKey()))
  const [commandOpen, setCommandOpen] = useState(true)
  const [focusBotId, setFocusBotId] = useState<string | null>(null)
  const [focusRealm, setFocusRealm] = useState<RealmId | null>(null)

  const commandMode = Boolean(snapshot || snapshotError || snapshotLoading)

  useEffect(() => {
    let cancelled = false

    const failSnapshot = (err: unknown) => {
      setSnapshot(null)
      setSnapshotError(err instanceof SnapshotDecodeError ? err.message : '这份链接打不开，请让 Grok Bot 再发一次。')
      setCommandOpen(true)
    }

    const applyPayload = async (payload: string | null, fromHash: boolean) => {
      if (payload === null) {
        if (!fromHash) {
          setSnapshot(null)
          setSnapshotError(null)
          setSnapshotLoading(false)
        }
        return
      }
      if (payload === '') {
        failSnapshot(new SnapshotDecodeError())
        setSnapshotLoading(false)
        return
      }
      setSnapshotLoading(true)
      try {
        const next = await decodeSnapshotPayload(payload)
        if (cancelled) return
        setSnapshot(next)
        setSnapshotError(null)
        setCommandOpen(true)
        if (fromHash) saveStoredPayload(payload)
      } catch (err) {
        if (cancelled) return
        failSnapshot(err)
      } finally {
        if (!cancelled) setSnapshotLoading(false)
      }
    }

    const applyKey = async (key: string | null) => {
      if (key === null) return
      if (key === '') {
        failSnapshot(new SnapshotDecodeError())
        setSnapshotLoading(false)
        return
      }
      setSnapshotLoading(true)
      try {
        const next = await decryptSnapshotWithKey(key)
        if (cancelled) return
        setSnapshot(next)
        setSnapshotError(null)
        setCommandOpen(true)
        saveStoredKey(key)
      } catch (err) {
        if (cancelled) return
        failSnapshot(err)
      } finally {
        if (!cancelled) setSnapshotLoading(false)
      }
    }

    const boot = async () => {
      const hashKey = readFragmentKey()
      if (hashKey !== null) {
        await applyKey(hashKey)
        return
      }
      const fromHash = readFragmentPayload()
      if (fromHash !== null) {
        await applyPayload(fromHash, true)
        return
      }
      const storedKey = loadStoredKey()
      if (storedKey) {
        await applyKey(storedKey)
        return
      }
      await applyPayload(loadStoredPayload(), false)
    }

    void boot()

    const onHash = () => {
      const hashKey = readFragmentKey()
      if (hashKey !== null) {
        void applyKey(hashKey)
        return
      }
      const fromHash = readFragmentPayload()
      if (fromHash !== null) void applyPayload(fromHash, true)
    }
    window.addEventListener('hashchange', onHash)
    return () => {
      cancelled = true
      window.removeEventListener('hashchange', onHash)
    }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    const labelsEl = labelRef.current
    if (!canvas || !labelsEl) return

    const world = new WanxiangWorld(canvas, labelsEl, {
      onProgress: (value, label) => {
        setProgress(value)
        setLoadingLabel(label)
      },
      onReady: () => {
        setProgress(1)
        setReady(true)
        const pending = pendingFly.current
        if (pending) {
          pendingFly.current = null
          world.selectBot(pending)
          setCommandOpen(false)
        }
      },
      onError: (message) => setError(message),
      onBots: (next) => setBots(next),
      onLog: (entry) => setLogs((prev) => [entry, ...prev].slice(0, 80)),
      onSelectBot: (id) => {
        setSelectedId(id)
        setFocusBotId(id)
        setFocusRealm(null)
        if (id) {
          setDrawer(true)
          setCommandOpen(true)
        }
      },
      onSelectRealm: (realm) => {
        setFocusRealm(realm)
        setFocusBotId(null)
        if (realm) setCommandOpen(true)
      },
      onEggbot: (realm, task) => {
        setEggRealm(realm)
        setEggTask(task)
      },
    })
    worldRef.current = world
    void world.start()
    return () => {
      world.dispose()
      worldRef.current = null
    }
  }, [])

  useEffect(() => {
    const world = worldRef.current
    if (!world) return
    world.setCommandView(snapshot ? commandViewFromSnapshot(snapshot) : null)
  }, [snapshot, ready])

  const selected = useMemo(() => bots.find((bot) => bot.id === selectedId) ?? null, [bots, selectedId])
  const visibleBots = useMemo(
    () => (realmFilter === 'all' ? bots : bots.filter((bot) => bot.realm === realmFilter || bot.visiting === realmFilter)),
    [bots, realmFilter],
  )

  const flyToItem = (item: SnapshotItem) => {
    setFocusBotId(item.bot)
    setFocusRealm(BOT_REALM.get(item.bot) ?? null)
    setCommandOpen(false)
    const world = worldRef.current
    if (!ready || !world) {
      pendingFly.current = item.bot
      return
    }
    world.selectBot(item.bot)
    setCommandOpen(false)
  }

  const clearSnapshot = () => {
    clearStoredPayload()
    setSnapshot(null)
    setSnapshotError(null)
    setSnapshotLoading(false)
    setFocusBotId(null)
    setFocusRealm(null)
    setCommandOpen(false)
    worldRef.current?.setCommandView(null)
    if (readFragmentPayload() !== null || readFragmentKey() !== null) {
      history.replaceState(null, '', `${location.pathname}${location.search}`)
    }
  }

  return (
    <div className={`app-shell${commandMode ? ' command-mode' : ''}${commandMode && commandOpen ? ' command-open' : ''}`}>
      <canvas ref={canvasRef} className="world-canvas" />
      <div ref={labelRef} className="label-layer" />

      <header className="top-hud">
        <div className="brand">
          <p>Boss JY AI</p>
          <h1>万象世界</h1>
        </div>
        <div className="light-row">
          {LIGHTS.map((item) => (
            <button
              key={item.id}
              className={lighting === item.id ? 'chip active' : 'chip'}
              onClick={() => {
                setLighting(item.id)
                worldRef.current?.setLighting(item.id)
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      <div className="preset-row">
        {CAMERA_PRESETS.map((item) => (
          <button
            key={item.id}
            className={preset === item.id ? 'chip active' : 'chip'}
            onClick={() => {
              setPreset(item.id)
              setFollow(false)
              worldRef.current?.flyToPreset(item.id)
            }}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="side-actions">
        <button
          className="chip"
          onClick={() => {
            const next = !labels
            setLabels(next)
            worldRef.current?.setLabelsVisible(next)
          }}
        >
          {labels ? '隐藏名牌' : '显示名牌'}
        </button>
        {!commandMode && (
          <button
            className={follow ? 'chip active' : 'chip'}
            onClick={() => {
              const next = !follow
              setFollow(next)
              worldRef.current?.setFollowEggbot(next)
            }}
          >
            {follow ? '停止追踪' : '追踪 dr eggbot'}
          </button>
        )}
      </div>

      <p className="zoom-hint">单指旋转 · 双指缩放 · 双击建筑对焦</p>

      {selected && !commandMode && (
        <aside className="bot-sheet sim-sheet">
          <button className="sheet-close" onClick={() => setSelectedId(null)}>
            关闭
          </button>
          <p className="eyebrow">{selected.realmLabel}</p>
          <h2>{selected.name}</h2>
          <p>{selected.role}</p>
          <dl>
            <div>
              <dt>当前状态</dt>
              <dd>{selected.phase}</dd>
            </div>
            <div>
              <dt>所在境</dt>
              <dd>{REALM_LABEL[selected.visiting]}</dd>
            </div>
            <div>
              <dt>自主任务</dt>
              <dd>{selected.task}</dd>
            </div>
            <div>
              <dt>跨殿路线</dt>
              <dd>{selected.route}</dd>
            </div>
          </dl>
        </aside>
      )}

      {!commandMode && (
        <section className={drawer ? 'drawer open' : 'drawer'}>
          <button className="drawer-handle" onClick={() => setDrawer((open) => !open)}>
            {drawer ? '收起动态' : '万象动态'}
          </button>
          {drawer && (
            <div className="drawer-body">
              <div className="tab-row">
                <button className={tab === 'live' ? 'chip active' : 'chip'} onClick={() => setTab('live')}>
                  实时动态
                </button>
                <button className={tab === 'egg' ? 'chip active' : 'chip'} onClick={() => setTab('egg')}>
                  dr eggbot 建议
                </button>
                <button className={tab === 'bots' ? 'chip active' : 'chip'} onClick={() => setTab('bots')}>
                  30 位 Bot（点选直飞）
                </button>
              </div>

              {tab === 'live' && (
                <div className="panel-scroll">
                  <p className="egg-line">
                    dr eggbot 正在 {eggRealm} · {eggTask}
                  </p>
                  {logs.map((log) => (
                    <p key={log.id} className="log-line">
                      <span>{log.time}</span>
                      {log.text}
                    </p>
                  ))}
                </div>
              )}

              {tab === 'egg' && (
                <div className="panel-scroll">
                  {EGG_PROPOSALS.map((item) => (
                    <article key={item.title} className="proposal">
                      <h3>{item.title}</h3>
                      <p className="eyebrow">{item.realm}</p>
                      <p>{item.gap}</p>
                      <p>{item.proposal}</p>
                    </article>
                  ))}
                </div>
              )}

              {tab === 'bots' && (
                <div className="panel-scroll">
                  <div className="filter-row">
                    {REALM_FILTERS.map((id) => (
                      <button
                        key={id}
                        className={realmFilter === id ? 'chip active' : 'chip'}
                        onClick={() => setRealmFilter(id)}
                      >
                        {id === 'all' ? '全部' : REALM_LABEL[id]}
                      </button>
                    ))}
                  </div>
                  {visibleBots.map((bot) => (
                    <button
                      key={bot.id}
                      className="bot-row"
                      onClick={() => {
                        worldRef.current?.selectBot(bot.id)
                      }}
                    >
                      <strong>{bot.name}</strong>
                      <span>
                        {REALM_LABEL[bot.visiting]} · {bot.phase}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              <footer className="drawer-foot">
                Bot 巡游与动态日志为按岗位编排的自主模拟，已预留实时数据接入。六座原模均按原始高精度网格加载，可近距离查看屋瓦、窗棂、玫瑰窗、穹顶金肋、珊瑚、沉船、方舟金环与星门，昆仑建木、浮岛、桃林和五灵，以及蒸汽心城的发条心脏、钟楼与飞艇港。
              </footer>
            </div>
          )}
        </section>
      )}

      {commandMode && (
        <CommandCenter
          snapshot={snapshot}
          error={snapshotError}
          loadingSnapshot={snapshotLoading}
          worldReady={ready}
          worldProgress={progress}
          worldLabel={loadingLabel}
          worldError={error}
          open={commandOpen}
          focusBotId={focusBotId}
          focusRealmLabel={focusRealm ? REALM_LABEL[focusRealm] : null}
          onOpenChange={setCommandOpen}
          onFlyItem={flyToItem}
          onClear={clearSnapshot}
          onClearFocus={() => {
            setFocusBotId(null)
            setFocusRealm(null)
          }}
          onDismissError={clearSnapshot}
        />
      )}

      {!commandMode && !ready && !error && (
        <div className="loading-mask">
          <div className="loading-card">
            <p>Boss JY AI 万象世界</p>
            <h2>{loadingLabel}</h2>
            <div className="bar">
              <i style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
            <span>{Math.round(progress * 100)}%</span>
          </div>
        </div>
      )}

      {!commandMode && error && (
        <div className="loading-mask">
          <div className="loading-card">
            <h2>世界未能展开</h2>
            <p>{error}</p>
          </div>
        </div>
      )}
    </div>
  )
}
