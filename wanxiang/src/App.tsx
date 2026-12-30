import { useEffect, useMemo, useRef, useState } from 'react'
import { EGG_PROPOSALS, REALM_LABEL, type RealmId } from './data/bots'
import type { BotRuntime, CameraPresetId, LightingId, LogEntry } from './world/types'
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
  { id: 'rune', label: '极光铁炉' },
  { id: 'runeclose', label: '符文环特写' },
  { id: 'moonport', label: '广寒月港' },
  { id: 'moonclose', label: '月宫特写' },
  { id: 'solar', label: '太阳历城' },
  { id: 'solarclose', label: '历法盘特写' },
  { id: 'tour', label: '电影环游' },
]

const LIGHTS: Array<{ id: LightingId; label: string }> = [
  { id: 'aurora', label: '极光盛典' },
  { id: 'star', label: '星夜' },
  { id: 'dusk', label: '暮色' },
  { id: 'dawn', label: '晨光' },
]

const REALM_FILTERS: Array<RealmId | 'all'> = ['all', 'palace', 'academy', 'sanctuary', 'kunlun', 'steam', 'ark', 'rune', 'moonport', 'solar']

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const labelRef = useRef<HTMLDivElement>(null)
  const worldRef = useRef<WanxiangWorld | null>(null)

  const [progress, setProgress] = useState(0)
  const [loadingLabel, setLoadingLabel] = useState('正在唤醒万象世界')
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lighting, setLighting] = useState<LightingId>('aurora')
  const [preset, setPreset] = useState<CameraPresetId>('panorama')
  const [labels, setLabels] = useState(() => !window.matchMedia('(max-width: 820px)').matches)
  const [follow, setFollow] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const [tab, setTab] = useState<'live' | 'egg' | 'bots'>('live')
  const [bots, setBots] = useState<BotRuntime[]>([])
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [eggRealm, setEggRealm] = useState('千相宫')
  const [eggTask, setEggTask] = useState('准备巡检')
  const [realmFilter, setRealmFilter] = useState<RealmId | 'all'>('all')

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
        if (window.matchMedia('(max-width: 820px)').matches) world.setLabelsVisible(false)
      },
      onError: (message) => setError(message),
      onBots: (next) => setBots(next),
      onLog: (entry) => setLogs((prev) => [entry, ...prev].slice(0, 80)),
      onSelectBot: (id) => {
        setSelectedId(id)
        if (id) setDrawer(true)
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

  const selected = useMemo(() => bots.find((bot) => bot.id === selectedId) ?? null, [bots, selectedId])
  const visibleBots = useMemo(
    () => (realmFilter === 'all' ? bots : bots.filter((bot) => bot.realm === realmFilter || bot.visiting === realmFilter)),
    [bots, realmFilter],
  )

  return (
    <div className="app-shell">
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
      </div>

      <p className="zoom-hint">单指旋转 · 双指缩放 · 双击建筑对焦</p>

      {selected && (
        <aside className="bot-sheet">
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
              Bot 巡游与动态日志为按岗位编排的自主模拟，已预留实时数据接入。九境原模均按原始高精度网格加载，可近距离查看屋瓦、窗棂、玫瑰窗、穹顶金肋、珊瑚、沉船、方舟金环与星门，昆仑建木、浮岛、桃林和五灵，蒸汽心城的发条心脏、钟楼与飞艇港，以及极光铁炉的符文环与世界树、广寒月港的广寒宫与地月环、太阳历城的金字塔与历法石盘。
            </footer>
          </div>
        )}
      </section>

      {!ready && !error && (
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

      {error && (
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
