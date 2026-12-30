import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js'
import { BOTS, REALM_LABEL, type BotDef, type BotPhase, type RealmId } from '../data/bots'
import { createBrassBeam, createBridge, createSpiritBeam, createWarpBeam } from './architecture'
import { createAtmosphere, type AtmosphereHandles } from './atmosphere'
import type { BotRuntime, CameraPose, CameraPresetId, LightingId, LogEntry, WorldEvents } from './types'

const FOOTPRINT = 43
const REALM_POS: Record<RealmId, THREE.Vector3> = {
  palace: new THREE.Vector3(0, 0, 0),
  academy: new THREE.Vector3(0, 0, -96),
  rune: new THREE.Vector3(-132, 0, 6),
  moonport: new THREE.Vector3(136, 0, -10),
  solar: new THREE.Vector3(-4, 0, 176),
  sanctuary: new THREE.Vector3(88, 0, 62),
  ark: new THREE.Vector3(8, 0, -6),
  kunlun: new THREE.Vector3(-138, 0, -112),
  steam: new THREE.Vector3(-132, 0, 128),
}

const REALM_RADIUS: Record<RealmId, number> = {
  palace: 22,
  academy: 22,
  rune: 28,
  moonport: 26,
  solar: 27,
  sanctuary: 23,
  ark: 28,
  kunlun: 11.2,
  steam: 34,
}

const REALM_COLOR: Record<RealmId, string> = {
  palace: '#f0c36a',
  academy: '#8eb7ff',
  rune: '#d7c08a',
  moonport: '#c9d7ea',
  solar: '#e2c27a',
  sanctuary: '#7af0e0',
  ark: '#9ad7ff',
  kunlun: '#7dffc4',
  steam: '#ffb347',
}

const REALM_SPAN: Record<'rune' | 'moonport' | 'solar', number> = {
  rune: 62,
  moonport: 58,
  solar: 60,
}

const REALM_CORE_EXCLUDE: Record<'rune' | 'moonport' | 'solar', string[]> = {
  rune: ['MountainRing', 'FjordWater'],
  moonport: ['HaloRing_0', 'HaloRing_1'],
  solar: ['RainforestCanopy'],
}

const REALM_HIDE: Record<'rune' | 'moonport' | 'solar', string[]> = {
  rune: ['FjordWater', 'MountainRing'],
  moonport: [],
  solar: [],
}

const ARK_PATROL = new Set(['hdj-ceo', 'uav', 'trade-ceo', 'system-builder', 'dr-eggbot'])
const KUNLUN_PATROL = new Set(['ideas', 'komodo', 'dr-eggbot', 'grok-bot'])
const STEAM_PATROL = new Set(['prospek-pm', 'prospek-design', 'hdj-product', 'workflow-kpi', 'system-builder', 'dr-eggbot'])
const TRAIL_SEGMENTS = 42
const TRAIL_STEP = 0.24
const ARK_ORBIT_Y = 62
const ARK_RING_DIAMETER = 40
const KUNLUN_CORE_SPAN = 54
const KUNLUN_BASE_Y = 12
const STEAM_CITY_SPAN = 76

interface LoadedModel {
  root: THREE.Group
  box: THREE.Box3
  scale: number
  triangles: number
}

interface BotActor {
  def: BotDef
  group: THREE.Group
  label: CSS2DObject
  badge: HTMLDivElement
  trail: THREE.Mesh
  comets: THREE.Mesh[]
  trailPoints: THREE.Vector3[]
  ring: THREE.Mesh
  orbitRing: THREE.Mesh
  aura: THREE.Mesh
  anchor: THREE.Vector3
  flareCool: number
  lastGate: number
  phase: BotPhase
  timer: number
  visiting: RealmId
  destination: RealmId
  path: THREE.Vector3[]
  pathIndex: number
  task: string
  route: string
}

interface Flight {
  fromPos: THREE.Vector3
  fromTarget: THREE.Vector3
  toPos: THREE.Vector3
  toTarget: THREE.Vector3
  startedAt: number
  duration: number
}

const LIGHTING: Record<
  LightingId,
  {
    top: string
    horizon: string
    auroraA: string
    auroraB: string
    aurora: number
    stars: number
    fog: string
    fogDensity: number
    sun: string
    sunIntensity: number
    hemiSky: string
    hemiGround: string
    hemiIntensity: number
    exposure: number
    bloom: number
    palaceLight: number
    sanctuaryLight: number
  }
> = {
  aurora: {
    top: '#07101c',
    horizon: '#163044',
    auroraA: '#3dffc8',
    auroraB: '#7a6cff',
    aurora: 1,
    stars: 1,
    fog: '#102030',
    fogDensity: 0.00072,
    sun: '#ffd7a1',
    sunIntensity: 1.28,
    hemiSky: '#9ec4ff',
    hemiGround: '#1a140c',
    hemiIntensity: 0.62,
    exposure: 0.84,
    bloom: 0.045,
    palaceLight: 6.2,
    sanctuaryLight: 6.4,
  },
  star: {
    top: '#03060d',
    horizon: '#0b1724',
    auroraA: '#4d7dff',
    auroraB: '#6a4dff',
    aurora: 0.45,
    stars: 1.35,
    fog: '#070d16',
    fogDensity: 0.0008,
    sun: '#b9c7ff',
    sunIntensity: 0.85,
    hemiSky: '#6d82b8',
    hemiGround: '#05070c',
    hemiIntensity: 0.42,
    exposure: 0.8,
    bloom: 0.05,
    palaceLight: 5.6,
    sanctuaryLight: 6.2,
  },
  dusk: {
    top: '#1a1024',
    horizon: '#c46a4a',
    auroraA: '#ff8a62',
    auroraB: '#c46cff',
    aurora: 0.55,
    stars: 0.55,
    fog: '#3a2430',
    fogDensity: 0.00075,
    sun: '#ffb07a',
    sunIntensity: 1.7,
    hemiSky: '#ffc2a1',
    hemiGround: '#2a1810',
    hemiIntensity: 0.7,
    exposure: 0.88,
    bloom: 0.04,
    palaceLight: 7.2,
    sanctuaryLight: 5.6,
  },
  dawn: {
    top: '#8eb7d8',
    horizon: '#f0d2b0',
    auroraA: '#ffe6b0',
    auroraB: '#b9e7ff',
    aurora: 0.18,
    stars: 0.12,
    fog: '#d5e2ea',
    fogDensity: 0.00062,
    sun: '#fff1d2',
    sunIntensity: 1.55,
    hemiSky: '#e7f3ff',
    hemiGround: '#cbb89a',
    hemiIntensity: 0.78,
    exposure: 0.9,
    bloom: 0.03,
    palaceLight: 5.2,
    sanctuaryLight: 5.8,
  },
}

function countTriangles(root: THREE.Object3D): number {
  let total = 0
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (!mesh.isMesh || !mesh.geometry) return
    const geo = mesh.geometry
    if (geo.index) total += geo.index.count / 3
    else if (geo.attributes.position) total += geo.attributes.position.count / 3
  })
  return Math.round(total)
}

function polishMaterials(root: THREE.Object3D, envMapIntensity = 1.12) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (!mesh.isMesh) return
    mesh.castShadow = true
    mesh.receiveShadow = true
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    materials.forEach((material) => {
      const std = material as THREE.MeshStandardMaterial
      if (!std || !std.isMeshStandardMaterial) return
      std.envMapIntensity = envMapIntensity
      if (std.transparent || std.opacity < 0.99) {
        std.transparent = true
        std.depthWrite = false
      }
      std.needsUpdate = true
    })
  })
}

function boundsExcludingAny(root: THREE.Object3D, excludeNames: string[]) {
  const box = new THREE.Box3()
  root.updateMatrixWorld(true)
  root.traverse((obj) => {
    let current: THREE.Object3D | null = obj
    while (current) {
      if (excludeNames.includes(current.name)) return
      current = current.parent
    }
    const mesh = obj as THREE.Mesh
    if (!mesh.isMesh || !mesh.geometry) return
    mesh.geometry.computeBoundingBox()
    if (!mesh.geometry.boundingBox) return
    box.union(mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld))
  })
  return box
}

function placeUploadedRealm(root: THREE.Group, key: 'rune' | 'moonport' | 'solar') {
  REALM_HIDE[key].forEach((name) => {
    const node = root.getObjectByName(name)
    if (node) node.visible = false
  })
  const core = boundsExcludingAny(root, REALM_CORE_EXCLUDE[key])
  const size = core.getSize(new THREE.Vector3())
  const scale = REALM_SPAN[key] / Math.max(size.x, size.z, 1)
  root.scale.setScalar(scale)
  root.updateMatrixWorld(true)
  const scaled = boundsExcludingAny(root, REALM_CORE_EXCLUDE[key])
  const center = scaled.getCenter(new THREE.Vector3())
  const pos = REALM_POS[key]
  root.position.x += pos.x - center.x
  root.position.z += pos.z - center.z
  root.position.y += -scaled.min.y
  root.updateMatrixWorld(true)
  return {
    box: new THREE.Box3().setFromObject(root),
    core: boundsExcludingAny(root, REALM_CORE_EXCLUDE[key]),
    scale,
  }
}

function boundsExcluding(root: THREE.Object3D, excludeName: string, prefix = false) {
  const box = new THREE.Box3()
  root.updateMatrixWorld(true)
  root.traverse((obj) => {
    let current: THREE.Object3D | null = obj
    while (current) {
      if (prefix ? current.name.startsWith(excludeName) : current.name === excludeName) return
      current = current.parent
    }
    const mesh = obj as THREE.Mesh
    if (!mesh.isMesh || !mesh.geometry) return
    mesh.geometry.computeBoundingBox()
    if (!mesh.geometry.boundingBox) return
    const worldBox = mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld)
    box.union(worldBox)
  })
  return box
}

function placeArk(root: THREE.Group) {
  const shipBox = boundsExcluding(root, 'AsteroidBelt')
  const ring = root.getObjectByName('RingHabitat')
  const ringSize = ring ? new THREE.Box3().setFromObject(ring).getSize(new THREE.Vector3()) : shipBox.getSize(new THREE.Vector3())
  const scale = ARK_RING_DIAMETER / Math.max(ringSize.x, ringSize.z)
  root.scale.setScalar(scale)
  root.updateMatrixWorld(true)
  const scaled = boundsExcluding(root, 'AsteroidBelt')
  const center = scaled.getCenter(new THREE.Vector3())
  root.position.x += REALM_POS.ark.x - center.x
  root.position.z += REALM_POS.ark.z - center.z
  root.position.y += ARK_ORBIT_Y - scaled.min.y
  root.updateMatrixWorld(true)
  return {
    box: new THREE.Box3().setFromObject(root),
    shipBox: boundsExcluding(root, 'AsteroidBelt'),
    scale,
  }
}

function placeKunlun(root: THREE.Group) {
  const core = boundsExcluding(root, 'SmallSkyRock', true)
  const size = core.getSize(new THREE.Vector3())
  const scale = KUNLUN_CORE_SPAN / Math.max(size.x, size.z)
  root.scale.setScalar(scale)
  root.updateMatrixWorld(true)
  const scaled = boundsExcluding(root, 'SmallSkyRock', true)
  const center = scaled.getCenter(new THREE.Vector3())
  root.position.x += REALM_POS.kunlun.x - center.x
  root.position.z += REALM_POS.kunlun.z - center.z
  root.position.y += KUNLUN_BASE_Y - scaled.min.y
  root.updateMatrixWorld(true)
  const island = root.getObjectByName('Island_center')
  const islandTop = island ? new THREE.Box3().setFromObject(island).max.y : KUNLUN_BASE_Y + 12
  return {
    box: new THREE.Box3().setFromObject(root),
    core: boundsExcluding(root, 'SmallSkyRock', true),
    scale,
    standY: islandTop + 0.42,
  }
}

function placeSteam(root: THREE.Group) {
  const city = root.getObjectByName('OuterVictorianCity')
  const basis = city ? new THREE.Box3().setFromObject(city) : new THREE.Box3().setFromObject(root)
  const size = basis.getSize(new THREE.Vector3())
  const scale = STEAM_CITY_SPAN / Math.max(size.x, size.z)
  root.scale.setScalar(scale)
  root.updateMatrixWorld(true)
  const scaled = new THREE.Box3().setFromObject(root)
  const cityBox = city ? new THREE.Box3().setFromObject(city) : scaled
  const cityCenter = cityBox.getCenter(new THREE.Vector3())
  root.position.x += REALM_POS.steam.x - cityCenter.x
  root.position.z += REALM_POS.steam.z - cityCenter.z
  root.position.y += -scaled.min.y
  root.updateMatrixWorld(true)
  const platform = root.getObjectByName('CityPlatform')
  const standY = platform ? new THREE.Box3().setFromObject(platform).max.y + 0.34 : 1.45
  return {
    box: new THREE.Box3().setFromObject(root),
    scale,
    standY,
  }
}

function placeModel(root: THREE.Group, x: number, z: number, sink: number): { box: THREE.Box3; scale: number } {
  root.updateMatrixWorld(true)
  let box = new THREE.Box3().setFromObject(root)
  const size = box.getSize(new THREE.Vector3())
  const scale = FOOTPRINT / Math.max(size.x, size.z)
  root.scale.setScalar(scale)
  root.updateMatrixWorld(true)
  box = new THREE.Box3().setFromObject(root)
  const center = box.getCenter(new THREE.Vector3())
  root.position.x += x - center.x
  root.position.z += z - center.z
  root.position.y += -box.min.y - sink
  root.updateMatrixWorld(true)
  box = new THREE.Box3().setFromObject(root)
  return { box, scale }
}

function easeInOut(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

function formatTime(date: Date) {
  return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

export class WanxiangWorld {
  private canvas: HTMLCanvasElement
  private events: WorldEvents
  private renderer: THREE.WebGLRenderer
  private labelRenderer: CSS2DRenderer
  private scene = new THREE.Scene()
  private camera: THREE.PerspectiveCamera
  private controls: OrbitControls
  private composer: EffectComposer
  private bloom: UnrealBloomPass
  private clock = new THREE.Clock()
  private atmosphere: AtmosphereHandles
  private disposed = false
  private frame = 0
  private mobile: boolean
  private hemi: THREE.HemisphereLight
  private sun: THREE.DirectionalLight
  private palaceLight: THREE.PointLight
  private sanctuaryLight: THREE.PointLight
  private arkLight: THREE.PointLight
  private kunlunLight: THREE.PointLight
  private steamLight: THREE.PointLight
  private models = new Map<string, LoadedModel>()
  private standY: Record<RealmId, number> = {
    palace: 1.6,
    academy: 1.8,
    rune: 1.45,
    moonport: 1.35,
    solar: 1.4,
    sanctuary: 1.2,
    ark: 52,
    kunlun: 24,
    steam: 1.5,
  }
  private arkGate = new THREE.Vector3(-16, 54, -2)
  private detailIndex = 0
  private detailPoses: CameraPose[] = []
  private bridges = new Map<string, THREE.CatmullRomCurve3>()
  private portalGates: THREE.Vector3[] = []
  private pulses: Array<{ group: THREE.Group; age: number; life: number }> = []
  private bots: BotActor[] = []
  private labelsVisible = true
  private selectedId: string | null = null
  private followEggbot = false
  private flight: Flight | null = null
  private tour = false
  private tourIndex = 0
  private tourHold = 0
  private presets = new Map<CameraPresetId, CameraPose>()
  private runeRings: Array<{ node: THREE.Object3D; axis: THREE.Vector3; baseQuat: THREE.Quaternion; dir: number }> = []
  private haloRings: Array<{ node: THREE.Object3D; baseQuat: THREE.Quaternion; dir: number }> = []
  private moonRover: THREE.Object3D | null = null
  private moonDish: { node: THREE.Object3D; baseQuat: THREE.Quaternion } | null = null
  private calendarWheel: { node: THREE.Object3D; baseQuat: THREE.Quaternion } | null = null
  private runeLight: THREE.PointLight
  private moonLight: THREE.PointLight
  private solarLight: THREE.PointLight
  private eggRing: THREE.Mesh | null = null
  private logId = 0
  private pointerDown = { x: 0, y: 0, t: 0 }
  private lastTap = 0
  private raycaster = new THREE.Raycaster()
  private pointer = new THREE.Vector2()
  private ready = false
  private lastBotEmit = 0
  private resizeObserver: ResizeObserver

  constructor(canvas: HTMLCanvasElement, labelRoot: HTMLElement, events: WorldEvents) {
    this.canvas = canvas
    this.events = events
    this.mobile = window.matchMedia('(max-width: 820px)').matches

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !this.mobile,
      alpha: false,
      powerPreference: this.mobile ? 'default' : 'high-performance',
    })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.mobile ? 1.6 : 2))
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 0.8
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap

    this.camera = new THREE.PerspectiveCamera(this.mobile ? 62 : 46, 1, 0.08, 4800)
    this.camera.position.set(118, 72, 128)

    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.06
    this.controls.minDistance = 0.8
    this.controls.maxDistance = 1280
    this.controls.maxPolarAngle = Math.PI * 0.495
    this.controls.screenSpacePanning = true
    this.controls.touches.ONE = THREE.TOUCH.ROTATE
    this.controls.touches.TWO = THREE.TOUCH.DOLLY_PAN
    this.controls.target.set(16, 3, 12)

    this.labelRenderer = new CSS2DRenderer()
    this.labelRenderer.domElement.style.position = 'absolute'
    this.labelRenderer.domElement.style.inset = '0'
    this.labelRenderer.domElement.style.pointerEvents = 'none'
    labelRoot.appendChild(this.labelRenderer.domElement)

    const pmrem = new THREE.PMREMGenerator(this.renderer)
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    this.scene.environment = env
    pmrem.dispose()

    this.scene.fog = new THREE.FogExp2('#102030', 0.00072)
    this.scene.background = new THREE.Color('#07101c')

    this.hemi = new THREE.HemisphereLight('#9ec4ff', '#1a140c', 0.72)
    this.scene.add(this.hemi)
    this.sun = new THREE.DirectionalLight('#ffd7a1', 1.55)
    this.sun.position.set(48, 72, 36)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(this.mobile ? 1024 : 2048, this.mobile ? 1024 : 2048)
    this.sun.shadow.intensity = this.mobile ? 0.72 : 1
    this.sun.shadow.camera.near = 4
    this.sun.shadow.camera.far = 980
    this.sun.shadow.camera.left = -420
    this.sun.shadow.camera.right = 420
    this.sun.shadow.camera.top = 420
    this.sun.shadow.camera.bottom = -420
    this.sun.shadow.bias = -0.00025
    this.scene.add(this.sun)

    this.palaceLight = new THREE.PointLight('#ffbf6a', 4.8, 40, 1.9)
    this.palaceLight.position.set(0, 10, 4)
    this.scene.add(this.palaceLight)
    this.sanctuaryLight = new THREE.PointLight('#5fe7ff', 8, 42, 1.5)
    this.sanctuaryLight.position.set(REALM_POS.sanctuary.x, 8, REALM_POS.sanctuary.z)
    this.scene.add(this.sanctuaryLight)
    this.arkLight = new THREE.PointLight('#cfe8ff', 7, 70, 1.45)
    this.arkLight.position.set(REALM_POS.ark.x, ARK_ORBIT_Y + 18, REALM_POS.ark.z)
    this.scene.add(this.arkLight)
    this.kunlunLight = new THREE.PointLight('#9dffd4', 11, 62, 1.45)
    this.kunlunLight.position.set(REALM_POS.kunlun.x, 36, REALM_POS.kunlun.z)
    this.scene.add(this.kunlunLight)
    this.steamLight = new THREE.PointLight('#ffb15a', 16, 78, 1.4)
    this.steamLight.position.set(REALM_POS.steam.x, 16, REALM_POS.steam.z)
    this.scene.add(this.steamLight)
    this.runeLight = new THREE.PointLight('#f0c48a', 7.5, 70, 1.55)
    this.runeLight.position.set(REALM_POS.rune.x, 16, REALM_POS.rune.z)
    this.scene.add(this.runeLight)
    this.moonLight = new THREE.PointLight('#d5e4f6', 6.8, 68, 1.6)
    this.moonLight.position.set(REALM_POS.moonport.x, 18, REALM_POS.moonport.z)
    this.scene.add(this.moonLight)
    this.solarLight = new THREE.PointLight('#ffe2a8', 7.2, 72, 1.55)
    this.solarLight.position.set(REALM_POS.solar.x, 20, REALM_POS.solar.z)
    this.scene.add(this.solarLight)

    this.atmosphere = createAtmosphere(this.scene, this.mobile)

    this.composer = new EffectComposer(this.renderer)
    this.composer.addPass(new RenderPass(this.scene, this.camera))
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), this.mobile ? 0.028 : 0.045, 0.16, 0.88)
    this.composer.addPass(this.bloom)
    this.composer.addPass(new OutputPass())

    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(canvas.parentElement ?? canvas)
    this.resize()

    canvas.addEventListener('pointerdown', this.onPointerDown)
    canvas.addEventListener('pointerup', this.onPointerUp)
    canvas.addEventListener('dblclick', this.onDoubleClick)

    window.__WANXIANG__ = {
      ready: false,
      palaceLoaded: false,
      academyLoaded: false,
      sanctuaryLoaded: false,
      arkLoaded: false,
      kunlunLoaded: false,
      steamLoaded: false,
      runeLoaded: false,
      moonportLoaded: false,
      solarLoaded: false,
      palaceTriangles: 0,
      academyTriangles: 0,
      sanctuaryTriangles: 0,
      arkTriangles: 0,
      kunlunTriangles: 0,
      steamTriangles: 0,
      runeTriangles: 0,
      moonportTriangles: 0,
      solarTriangles: 0,
      minDistance: this.controls.minDistance,
      maxDistance: this.controls.maxDistance,
      cameraNear: this.camera.near,
      cameraFar: this.camera.far,
      cameraDistance: this.camera.position.distanceTo(this.controls.target),
      focusTarget: [this.controls.target.x, this.controls.target.y, this.controls.target.z],
      errors: [],
    }
  }

  async start() {
    try {
      this.events.onProgress(0.04, '正在展开星海水面')
      await this.loadModels()
      if (this.disposed) return
      this.buildRealms()
      this.buildBridges()
      this.spawnBots()
      this.buildPresets()
      this.applyLighting('aurora')
      this.snapToPreset('panorama')
      this.ready = true
      if (window.__WANXIANG__) window.__WANXIANG__.ready = true
      ;(window as Window & { __WANXIANG_SNAP__?: (id: CameraPresetId, detailIndex?: number) => void }).__WANXIANG_SNAP__ = (id, detailIndex) => {
        this.snapToPreset(id, detailIndex)
      }
      this.events.onReady()
      this.pushLog('万象世界已点亮：九境原模接通，极光铁炉在西，广寒月港在东，太阳历城坐镇南方。')
      this.loop()
    } catch (error) {
      const message = error instanceof Error ? error.message : '模型加载失败'
      window.__WANXIANG__?.errors.push(message)
      this.events.onError(message)
    }
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.frame)
    this.resizeObserver.disconnect()
    this.canvas.removeEventListener('pointerdown', this.onPointerDown)
    this.canvas.removeEventListener('pointerup', this.onPointerUp)
    this.canvas.removeEventListener('dblclick', this.onDoubleClick)
    this.controls.dispose()
    this.composer.dispose()
    this.renderer.dispose()
    this.labelRenderer.domElement.remove()
    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh
      if (mesh.geometry) mesh.geometry.dispose()
    })
  }

  setLighting(id: LightingId) {
    this.applyLighting(id)
  }

  snapToPreset(id: CameraPresetId, detailIndex = 0) {
    const pose = id === 'detail' ? this.detailPoses[detailIndex] ?? this.detailPoses[0] : this.presets.get(id === 'tour' ? 'panorama' : id)
    if (!pose) return
    this.tour = false
    this.flight = null
    this.camera.position.set(...pose.position)
    this.controls.target.set(...pose.target)
    this.controls.update()
  }

  flyToPreset(id: CameraPresetId) {
    if (id === 'detail') {
      this.tour = false
      this.followEggbot = false
      if (this.detailPoses.length === 0) return
      const pose = this.detailPoses[this.detailIndex % this.detailPoses.length]
      this.detailIndex += 1
      this.flyTo(pose)
      return
    }
    if (id === 'tour') {
      this.tour = true
      this.tourIndex = 0
      this.tourHold = 0
      this.followEggbot = false
      this.startTourLeg()
      return
    }
    this.tour = false
    const pose = this.presets.get(id)
    if (!pose) return
    this.followEggbot = false
    this.flyTo(pose)
  }

  setLabelsVisible(visible: boolean) {
    this.labelsVisible = visible
    this.bots.forEach((bot) => {
      bot.badge.style.display = visible ? 'flex' : 'none'
    })
  }

  selectBot(id: string | null) {
    this.selectedId = id
    this.events.onSelectBot(id)
    if (!id) return
    const bot = this.bots.find((item) => item.def.id === id)
    if (!bot) return
    this.tour = false
    this.followEggbot = id === 'dr-eggbot' ? this.followEggbot : false
    const pos = bot.group.position
    this.flyTo({
      position: [pos.x + 6.5, pos.y + 4.2, pos.z + 7.5],
      target: [pos.x, pos.y + 0.8, pos.z],
    })
  }

  setFollowEggbot(follow: boolean) {
    this.followEggbot = follow
    this.tour = false
    if (follow) this.selectedId = 'dr-eggbot'
  }

  getBotRuntime(): BotRuntime[] {
    return this.bots.map((bot) => this.toRuntime(bot))
  }

  private async loadModels() {
    const loader = new GLTFLoader()
    const jobs: Array<{ key: string; url: string; label: string }> = [
      { key: 'palace', url: './assets/qianxiang-palace.glb', label: '千相宫' },
      { key: 'academy', url: './assets/astral-academy.glb', label: '星辉学院' },
      { key: 'sanctuary', url: './assets/deepsea-sanctuary.glb', label: '深海水晶宫' },
      { key: 'ark', url: './assets/starship-ark.glb', label: '星环方舟' },
      { key: 'kunlun', url: './assets/kunlun-sanctuary.glb', label: '昆仑山海' },
      { key: 'steam', url: './assets/steam-heart-city.glb', label: '蒸汽机械心城' },
      { key: 'rune', url: './assets/rune-sanctuary.glb', label: '极光铁炉' },
      { key: 'moonport', url: './assets/moonport.glb', label: '广寒月港' },
      { key: 'solar', url: './assets/solar-city.glb', label: '玛雅太阳历城' },
    ]
    let done = 0
    this.events.onProgress(0.06, '正在并行载入九境原模')
    const loaded = await Promise.all(
      jobs.map(async (job) => {
        const gltf = await loader.loadAsync(job.url)
        done += 1
        this.events.onProgress(0.08 + done * 0.085, `${job.label}已下载 ${done}/9`)
        return { job, gltf }
      }),
    )
    if (this.disposed) return

    for (const { job, gltf } of loaded) {
      const root = gltf.scene
      root.name = job.key
      polishMaterials(
        root,
        job.key === 'ark' ? 0.42 : job.key === 'palace' ? 0.92 : job.key === 'rune' ? 0.96 : job.key === 'moonport' ? 0.88 : job.key === 'solar' ? 0.94 : job.key === 'kunlun' ? 1.02 : job.key === 'steam' ? 1.02 : 1.04,
      )
      if (job.key === 'academy') {
        root.traverse((obj) => {
          if (obj.name === 'SeasonAutumn' || obj.name === 'SeasonSpring' || obj.name === 'SeasonWinter') {
            obj.visible = false
          }
        })
      }
      let placed: { box: THREE.Box3; scale: number }
      if (job.key === 'ark') {
        const arkPlaced = placeArk(root)
        placed = { box: arkPlaced.box, scale: arkPlaced.scale }
        const ring = root.getObjectByName('RingHabitat')
        const gate = root.getObjectByName('StarGate')
        if (ring) {
          const ringBox = new THREE.Box3().setFromObject(ring)
          this.standY.ark = ringBox.min.y + 1.15
        } else {
          this.standY.ark = arkPlaced.shipBox.min.y + 8
        }
        if (gate) this.arkGate.copy(new THREE.Box3().setFromObject(gate).getCenter(new THREE.Vector3()))
      } else if (job.key === 'kunlun') {
        const kunlunPlaced = placeKunlun(root)
        placed = { box: kunlunPlaced.box, scale: kunlunPlaced.scale }
        this.standY.kunlun = kunlunPlaced.standY
        this.kunlunLight.position.set(REALM_POS.kunlun.x, kunlunPlaced.standY + 14, REALM_POS.kunlun.z)
      } else if (job.key === 'steam') {
        const steamPlaced = placeSteam(root)
        placed = { box: steamPlaced.box, scale: steamPlaced.scale }
        this.standY.steam = steamPlaced.standY
        this.steamLight.position.set(REALM_POS.steam.x, steamPlaced.standY + 14, REALM_POS.steam.z)
      } else if (job.key === 'rune' || job.key === 'moonport' || job.key === 'solar') {
        const realmPlaced = placeUploadedRealm(root, job.key)
        placed = { box: realmPlaced.box, scale: realmPlaced.scale }
        this.standY[job.key] = realmPlaced.core.min.y + 1.35
        if (job.key === 'rune') this.runeLight.position.set(REALM_POS.rune.x, this.standY.rune + 14, REALM_POS.rune.z)
        if (job.key === 'moonport') this.moonLight.position.set(REALM_POS.moonport.x, this.standY.moonport + 16, REALM_POS.moonport.z)
        if (job.key === 'solar') this.solarLight.position.set(REALM_POS.solar.x, this.standY.solar + 18, REALM_POS.solar.z)
        this.bindRealmMotion(job.key, root)
      } else {
        const sink = job.key === 'sanctuary' ? 1.55 : 0
        placed = placeModel(root, REALM_POS[job.key as RealmId].x, REALM_POS[job.key as RealmId].z, sink)
      }
      this.scene.add(root)
      const triangles = countTriangles(root)
      this.models.set(job.key, { root, box: placed.box, scale: placed.scale, triangles })
      this.events.onProgress(0.86, `${job.label}已按原网格接入`)
    }

    const palace = this.models.get('palace')
    const academy = this.models.get('academy')
    const sanctuary = this.models.get('sanctuary')
    const ark = this.models.get('ark')
    const kunlun = this.models.get('kunlun')
    const steam = this.models.get('steam')
    const rune = this.models.get('rune')
    const moonport = this.models.get('moonport')
    const solar = this.models.get('solar')
    if (!palace || !academy || !sanctuary || !ark || !kunlun || !steam || !rune || !moonport || !solar) {
      throw new Error('九境原模未能全部载入')
    }

    this.standY.palace = palace.box.min.y + 1.55
    this.standY.academy = academy.box.min.y + 1.7
    this.standY.sanctuary = sanctuary.box.min.y + (1.15 - -3.2) * sanctuary.scale + 0.2

    if (window.__WANXIANG__) {
      window.__WANXIANG__.palaceLoaded = true
      window.__WANXIANG__.academyLoaded = true
      window.__WANXIANG__.sanctuaryLoaded = true
      window.__WANXIANG__.arkLoaded = true
      window.__WANXIANG__.kunlunLoaded = true
      window.__WANXIANG__.steamLoaded = true
      window.__WANXIANG__.runeLoaded = true
      window.__WANXIANG__.moonportLoaded = true
      window.__WANXIANG__.solarLoaded = true
      window.__WANXIANG__.palaceTriangles = palace.triangles
      window.__WANXIANG__.academyTriangles = academy.triangles
      window.__WANXIANG__.sanctuaryTriangles = sanctuary.triangles
      window.__WANXIANG__.arkTriangles = ark.triangles
      window.__WANXIANG__.kunlunTriangles = kunlun.triangles
      window.__WANXIANG__.steamTriangles = steam.triangles
      window.__WANXIANG__.runeTriangles = rune.triangles
      window.__WANXIANG__.moonportTriangles = moonport.triangles
      window.__WANXIANG__.solarTriangles = solar.triangles
    }
  }

  private bindRealmMotion(key: 'rune' | 'moonport' | 'solar', root: THREE.Group) {
    if (key === 'rune') {
      for (const name of ['RuneRing_0', 'RuneRing_1']) {
        const node = root.getObjectByName(name)
        if (!node) continue
        const axis = node.userData.spinAxis === 'y' ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1)
        this.runeRings.push({
          node,
          axis,
          baseQuat: node.quaternion.clone(),
          dir: node.userData.spinAxis === 'y' ? -1 : 1,
        })
      }
    }
    if (key === 'moonport') {
      for (const name of ['HaloRing_0', 'HaloRing_1']) {
        const node = root.getObjectByName(name)
        if (!node) continue
        this.haloRings.push({ node, baseQuat: node.quaternion.clone(), dir: Number(node.userData.dir) || 1 })
      }
      this.moonRover = root.getObjectByName('MoonRover') ?? null
      root.traverse((node) => {
        if (node.userData.animRole === 'zhimengDish') this.moonDish = { node, baseQuat: node.quaternion.clone() }
      })
    }
    if (key === 'solar') {
      const wheel = root.getObjectByName('CalendarWheel')
      if (wheel) this.calendarWheel = { node: wheel, baseQuat: wheel.quaternion.clone() }
    }
  }

  private buildRealms() {
    this.events.onProgress(0.94, '正在架设星桥、晶桥、玉桥与黄铜桥')
  }

  private buildBridges() {
    const goldLinks: Array<[RealmId, RealmId, boolean]> = [
      ['palace', 'academy', true],
      ['palace', 'rune', false],
      ['palace', 'moonport', false],
      ['palace', 'solar', false],
    ]
    goldLinks.forEach(([a, b, ornate]) => this.addBridge(a, b, 'gold', ornate))
    this.addBridge('palace', 'sanctuary', 'crystal', false)
    this.addBridge('palace', 'kunlun', 'jade', true)
    this.addBridge('academy', 'kunlun', 'jade', false)
    this.addBridge('palace', 'steam', 'brass', true)
    const steamFromSanctuary = this.gatePoint('sanctuary', 'steam')
    const sanctuaryFromSteam = this.gatePoint('steam', 'sanctuary')
    const steamVia = new THREE.Vector3(-18, Math.max(steamFromSanctuary.y, sanctuaryFromSteam.y) + 6.2, 168)
    this.addBridge('sanctuary', 'steam', 'brass', false, steamVia)
    ;(['palace', 'moonport', 'rune'] as RealmId[]).forEach((realm) => this.addWarpBeam(realm))
    this.addSpiritBeam('kunlun', 'ark')
    this.addBrassBeam('steam', 'ark')
  }

  private addSpiritBeam(a: RealmId, b: RealmId) {
    const from = this.gatePoint(a, b)
    const to = this.gatePoint(b, a)
    if (a === 'kunlun') from.y += 34
    const beam = createSpiritBeam(from, to)
    this.scene.add(beam.group)
    this.bridges.set(this.bridgeKey(a, b), beam.curve)
    this.portalGates.push(from.clone(), beam.curve.getPoint(0.5), to.clone())
  }

  private addWarpBeam(realm: RealmId) {
    const from = this.gatePoint(realm, 'ark')
    const beam = createWarpBeam(from, this.arkGate.clone())
    this.scene.add(beam.group)
    this.bridges.set(this.bridgeKey(realm, 'ark'), beam.curve)
    this.portalGates.push(from.clone(), beam.curve.getPoint(0.5), this.arkGate.clone())
  }

  private addBrassBeam(a: RealmId, b: RealmId) {
    const from = this.gatePoint(a, b)
    const to = this.gatePoint(b, a)
    from.y += 10
    const beam = createBrassBeam(from, to)
    this.scene.add(beam.group)
    this.bridges.set(this.bridgeKey(a, b), beam.curve)
    this.portalGates.push(from.clone(), beam.curve.getPoint(0.5), to.clone())
  }

  private addBridge(a: RealmId, b: RealmId, style: 'gold' | 'crystal' | 'jade' | 'brass', ornate: boolean, via?: THREE.Vector3) {
    const from = this.gatePoint(a, b)
    const to = this.gatePoint(b, a)
    const bridge = createBridge(from, to, style, ornate, via)
    this.scene.add(bridge.group)
    this.bridges.set(this.bridgeKey(a, b), bridge.curve)
    this.portalGates.push(from.clone(), bridge.curve.getPoint(0.5), to.clone())
  }

  private gatePoint(from: RealmId, to: RealmId) {
    if (from === 'ark') return this.arkGate.clone()
    const origin = REALM_POS[from]
    const target = to === 'ark' ? this.arkGate : REALM_POS[to]
    const dir = target.clone().sub(origin)
    dir.y = 0
    if (dir.lengthSq() < 0.001) dir.set(0, 0, 1)
    dir.normalize()
    const y = this.standY[from] + 0.35
    return new THREE.Vector3(origin.x + dir.x * (REALM_RADIUS[from] - 1.2), y, origin.z + dir.z * (REALM_RADIUS[from] - 1.2))
  }

  private bridgeKey(a: RealmId, b: RealmId) {
    return [a, b].sort().join(':')
  }

  private spawnBots() {
    const slots = this.buildSlots()
    BOTS.forEach((def, index) => {
      const realmSlots = slots[def.realm]
      const slot = realmSlots[index % realmSlots.length]
      const group = new THREE.Group()
      group.position.copy(slot)

      const color = new THREE.Color(REALM_COLOR[def.realm])
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(def.id === 'dr-eggbot' ? 0.48 : 0.34, 20, 20),
        new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: 0.72,
          metalness: 0.35,
          roughness: 0.22,
        }),
      )
      core.position.y = 0.7
      group.add(core)

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.52, 0.035, 8, 24),
        new THREE.MeshStandardMaterial({ color: '#fff4d2', emissive: color, emissiveIntensity: 1.15 }),
      )
      ring.rotation.x = Math.PI / 2
      ring.position.y = 0.7
      group.add(ring)

      const orbitRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.82, 0.038, 8, 28),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      )
      orbitRing.position.y = 0.7
      orbitRing.visible = !this.mobile
      group.add(orbitRing)

      const aura = new THREE.Mesh(
        new THREE.SphereGeometry(0.62, 16, 16),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.12,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      )
      aura.position.y = 0.72
      aura.userData.noFocus = true
      aura.visible = !this.mobile
      group.add(aura)

      const hit = new THREE.Mesh(
        new THREE.SphereGeometry(1.15, 10, 10),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
      )
      hit.position.y = 0.8
      hit.userData.botId = def.id
      hit.userData.noFocus = true
      group.add(hit)

      const anchor = document.createElement('div')
      anchor.className = 'bot-anchor'
      const badge = document.createElement('div')
      badge.className = 'bot-badge'
      const nameEl = document.createElement('strong')
      nameEl.textContent = def.name
      const roleEl = document.createElement('span')
      roleEl.textContent = def.role
      badge.append(nameEl, roleEl)
      badge.addEventListener('click', (event) => {
        event.stopPropagation()
        this.selectBot(def.id)
      })
      anchor.appendChild(badge)
      const label = new CSS2DObject(anchor)
      label.position.set(0, 1.7, 0)
      group.add(label)

      const trail = this.makeRibbon(color)
      const comets = this.makeComets(color)
      this.scene.add(trail)
      this.scene.add(group)

      this.bots.push({
        def,
        group,
        label,
        badge,
        trail,
        comets,
        trailPoints: [slot.clone()],
        ring,
        orbitRing,
        aura,
        anchor: slot.clone(),
        flareCool: 0,
        lastGate: -1,
        phase: '驻殿值守',
        timer: KUNLUN_PATROL.has(def.id) || STEAM_PATROL.has(def.id) ? 0.8 : 1.2 + (index % 5) * 0.45,
        visiting: def.realm,
        destination: def.realm,
        path: [],
        pathIndex: 0,
        task: def.duty,
        route: `${REALM_LABEL[def.realm]}驻殿`,
      })
    })

    const egg = this.bots.find((bot) => bot.def.id === 'dr-eggbot')
    if (egg) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.1, 0.045, 8, 40),
        new THREE.MeshBasicMaterial({ color: '#ffd978', transparent: true, opacity: 0.85 }),
      )
      ring.rotation.x = Math.PI / 2
      ring.position.y = 0.15
      egg.group.add(ring)
      this.eggRing = ring
    }

    this.emitBots()
    this.events.onEggbot(REALM_LABEL.palace, '准备巡检九境与星环方舟')
  }

  private buildSlots(): Record<RealmId, THREE.Vector3[]> {
    const make = (realm: RealmId, count: number, radius: number) => {
      const list: THREE.Vector3[] = []
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + 0.4
        list.push(
          new THREE.Vector3(
            REALM_POS[realm].x + Math.cos(a) * radius,
            this.standY[realm],
            REALM_POS[realm].z + Math.sin(a) * radius,
          ),
        )
      }
      return list
    }
    return {
      palace: make('palace', 9, 12.5),
      academy: make('academy', 8, 13),
      rune: make('rune', 8, 14),
      moonport: make('moonport', 9, 13),
      solar: make('solar', 6, 12),
      sanctuary: make('sanctuary', 8, 12),
      ark: make('ark', 8, 9),
      kunlun: make('kunlun', 8, 6.4),
      steam: make('steam', 8, 9.2),
    }
  }

  private buildPresets() {
    const palace = this.models.get('palace')
    const academy = this.models.get('academy')
    const sanctuary = this.models.get('sanctuary')
    const ark = this.models.get('ark')
    const kunlun = this.models.get('kunlun')
    const steam = this.models.get('steam')
    const rune = this.models.get('rune')
    const moonport = this.models.get('moonport')
    const solar = this.models.get('solar')
    if (!palace || !academy || !sanctuary || !ark || !kunlun || !steam || !rune || !moonport || !solar) return

    const palaceCenter = palace.box.getCenter(new THREE.Vector3())
    const academyCenter = academy.box.getCenter(new THREE.Vector3())
    const sanctuaryCenter = sanctuary.box.getCenter(new THREE.Vector3())

    const roseLocal = new THREE.Vector3(0, 17.45, 9.4)
    const rose = academy.root.localToWorld(roseLocal.clone())
    const domeLocal = new THREE.Vector3(0, 18.5, 6)
    const dome = sanctuary.root.localToWorld(domeLocal.clone())
    const arkCenter = boundsExcluding(ark.root, 'AsteroidBelt').getCenter(new THREE.Vector3())
    const bridge = ark.root.localToWorld(new THREE.Vector3(0, 28.2, 20))
    const ring = ark.root.localToWorld(new THREE.Vector3(48, 24, -2))
    const gate = this.arkGate.clone()

    this.presets.set('panorama', this.mobile
      ? {
          position: [24, 318, 512],
          target: [-4, 8, 20],
        }
      : {
          position: [230, 250, 390],
          target: [-4, 10, 18],
        })
    this.presets.set('palace', {
      position: [palaceCenter.x + 11, palace.box.max.y + 7, palaceCenter.z + 16],
      target: [palaceCenter.x, palaceCenter.y + 1.5, palaceCenter.z + 1],
    })
    this.presets.set('academy', {
      position: [academyCenter.x + 10, academy.box.min.y + 11, academy.box.max.z + 18],
      target: [academyCenter.x, academy.box.min.y + 9, academyCenter.z + 2],
    })
    this.presets.set('rose', {
      position: [rose.x + 1.2, rose.y + 1.4, rose.z + 8.5],
      target: [rose.x, rose.y, rose.z],
    })
    const frameRealm = (model: LoadedModel, lift: number, reach: number): CameraPose => {
      const center = model.box.getCenter(new THREE.Vector3())
      return {
        position: [center.x + reach * 0.72, model.box.max.y + lift, center.z + reach],
        target: [center.x, center.y + 1.2, center.z],
      }
    }
    this.presets.set('rune', frameRealm(rune, this.mobile ? 16 : 12, this.mobile ? 34 : 28))
    this.presets.set('moonport', frameRealm(moonport, this.mobile ? 18 : 14, this.mobile ? 36 : 30))
    this.presets.set('solar', frameRealm(solar, this.mobile ? 16 : 12, this.mobile ? 34 : 28))
    const runeRing = rune.root.getObjectByName('RuneRing_0')
    const runeFocus = runeRing ? new THREE.Box3().setFromObject(runeRing).getCenter(new THREE.Vector3()) : rune.box.getCenter(new THREE.Vector3())
    this.presets.set('runeclose', {
      position: [runeFocus.x + 16, runeFocus.y + 8, runeFocus.z + 20],
      target: [runeFocus.x, runeFocus.y - 1, runeFocus.z],
    })
    const palaceMoon = moonport.root.getObjectByName('GuanghanPalace')
    const moonFocus = palaceMoon ? new THREE.Box3().setFromObject(palaceMoon).getCenter(new THREE.Vector3()) : moonport.box.getCenter(new THREE.Vector3())
    this.presets.set('moonclose', {
      position: [moonFocus.x + 9.5, moonFocus.y + 5.2, moonFocus.z + 12],
      target: [moonFocus.x, moonFocus.y + 0.4, moonFocus.z],
    })
    const calendar = solar.root.getObjectByName('CalendarWheel')
    const solarFocus = calendar ? new THREE.Box3().setFromObject(calendar).getCenter(new THREE.Vector3()) : solar.box.getCenter(new THREE.Vector3())
    this.presets.set('solarclose', {
      position: [solarFocus.x + 5.8, solarFocus.y + 2.6, solarFocus.z + 7.6],
      target: [solarFocus.x, solarFocus.y, solarFocus.z],
    })
    this.presets.set('sanctuary', {
      position: [sanctuaryCenter.x + 12, sanctuary.box.max.y + 8, sanctuaryCenter.z + 16],
      target: [sanctuaryCenter.x, sanctuaryCenter.y + 2, sanctuaryCenter.z],
    })
    this.presets.set('ark', {
      position: [arkCenter.x + 46, arkCenter.y + 22, arkCenter.z + 58],
      target: [arkCenter.x - 2, arkCenter.y - 1, arkCenter.z + 2],
    })
    this.presets.set('bridge', {
      position: [bridge.x + 5.2, bridge.y + 2.8, bridge.z + 8.4],
      target: [bridge.x, bridge.y - 0.4, bridge.z],
    })
    const kunlunCore = boundsExcluding(kunlun.root, 'SmallSkyRock', true)
    const kunlunCenter = kunlunCore.getCenter(new THREE.Vector3())
    this.presets.set('kunlun', {
      position: [kunlunCenter.x + 58, kunlunCore.max.y + 16, kunlunCenter.z + 66],
      target: [kunlunCenter.x, kunlunCenter.y + 1, kunlunCenter.z + 2],
    })
    this.presets.set('spirit', {
      position: [kunlunCenter.x + 34, this.standY.kunlun + 18, kunlunCenter.z + 38],
      target: [kunlunCenter.x + 1, this.standY.kunlun + 5, kunlunCenter.z + 2],
    })
    const steamCity = steam.root.getObjectByName('OuterVictorianCity')
    const steamBox = steamCity ? new THREE.Box3().setFromObject(steamCity) : steam.box
    const steamCenter = steamBox.getCenter(new THREE.Vector3())
    this.presets.set('steam', {
      position: [steamCenter.x + 52, steamBox.max.y + 18, steamCenter.z + 58],
      target: [steamCenter.x, this.standY.steam + 6, steamCenter.z],
    })
    const sanctuaryDetail: CameraPose = {
      position: [dome.x + 7.5, dome.y + 2.2, dome.z + 9.5],
      target: [dome.x, dome.y - 1.2, dome.z - 1],
    }
    this.presets.set('detail', sanctuaryDetail)
    const closeUp = (name: string, lift: number, reach: number): CameraPose | null => {
      const node = kunlun.root.getObjectByName(name)
      if (!node) return null
      const box = new THREE.Box3().setFromObject(node)
      const center = box.getCenter(new THREE.Vector3())
      const outward = center.clone().sub(kunlunCenter)
      outward.y = 0
      if (outward.lengthSq() < 0.01) outward.set(0.7, 0, 0.7)
      outward.normalize()
      return {
        position: [center.x + outward.x * reach, center.y + lift, center.z + outward.z * reach],
        target: [center.x, center.y, center.z],
      }
    }
    const kunlunDetails = [
      closeUp('JianmuCanopy', 4.5, 16),
      closeUp('PeachValleyFlora', 3.2, 9),
      closeUp('resident_hengyi', 2.4, 7.2),
      closeUp('resident_yanqing', 2.6, 7.4),
      closeUp('resident_jianwei', 2.2, 6.8),
      closeUp('resident_zhimeng', 2.4, 7),
      closeUp('resident_xuanshu', 2.4, 7.2),
      closeUp('StarAltar', 3.4, 8.5),
    ].filter((pose): pose is CameraPose => pose !== null)
    const steamClose = (name: string, lift: number, reach: number): CameraPose | null => {
      const node = steam.root.getObjectByName(name)
      if (!node) return null
      const box = new THREE.Box3().setFromObject(node)
      const center = box.getCenter(new THREE.Vector3())
      const outward = center.clone().sub(steamCenter)
      outward.y = 0
      if (outward.lengthSq() < 0.01) outward.set(0.65, 0, 0.75)
      outward.normalize()
      return {
        position: [center.x + outward.x * reach, center.y + lift, center.z + outward.z * reach],
        target: [center.x, center.y, center.z],
      }
    }
    const steamFaceClose = (name: string, faceName: string, lift: number, reach: number): CameraPose | null => {
      const node = steam.root.getObjectByName(name)
      const faceNode = steam.root.getObjectByName(faceName)
      if (!node || !faceNode) return steamClose(name, lift, reach)
      const box = new THREE.Box3().setFromObject(node)
      const center = box.getCenter(new THREE.Vector3())
      const face = new THREE.Box3().setFromObject(faceNode).getCenter(new THREE.Vector3())
      const outward = face.clone().sub(center)
      outward.y = 0
      if (outward.lengthSq() < 0.01) outward.copy(face.clone().sub(steamCenter)).setY(0)
      if (outward.lengthSq() < 0.01) outward.set(0.2, 0, 1)
      outward.normalize()
      const target = name === 'GrandClocktower' ? face : center.clone().lerp(face, 0.35)
      return {
        position: [target.x + outward.x * reach, target.y + lift, target.z + outward.z * reach],
        target: [target.x, target.y, target.z],
      }
    }
    const steamDetails = [
      steamClose('MechanicalHeart', 3.2, 9.5),
      steamFaceClose('GrandClocktower', 'ClockMinuteHand', 1.2, 9.5),
      steamFaceClose('AirshipPort', 'Airship_1', 6.5, 16),
    ].filter((pose): pose is CameraPose => pose !== null)
    this.detailPoses = [
      sanctuaryDetail,
      {
        position: [ring.x + 6.2, ring.y + 2.6, ring.z + 7.4],
        target: [ring.x, ring.y, ring.z],
      },
      {
        position: [bridge.x + 3.6, bridge.y + 2.1, bridge.z + 6.2],
        target: [bridge.x, bridge.y + 0.2, bridge.z],
      },
      {
        position: [gate.x - 18, gate.y + 5, gate.z + 20],
        target: [gate.x, gate.y, gate.z],
      },
      ...kunlunDetails,
      ...steamDetails,
    ]
  }

  private applyLighting(id: LightingId) {
    const preset = LIGHTING[id]
    this.atmosphere.skyUniforms.uTop.value.set(preset.top)
    this.atmosphere.skyUniforms.uHorizon.value.set(preset.horizon)
    this.atmosphere.skyUniforms.uAuroraA.value.set(preset.auroraA)
    this.atmosphere.skyUniforms.uAuroraB.value.set(preset.auroraB)
    this.atmosphere.skyUniforms.uAurora.value = preset.aurora
    this.atmosphere.skyUniforms.uStars.value = preset.stars
    this.scene.fog = new THREE.FogExp2(preset.fog, preset.fogDensity)
    this.scene.background = new THREE.Color(preset.top)
    this.sun.color.set(preset.sun)
    this.sun.intensity = preset.sunIntensity
    this.hemi.color.set(preset.hemiSky)
    this.hemi.groundColor.set(preset.hemiGround)
    this.hemi.intensity = preset.hemiIntensity
    this.renderer.toneMappingExposure = this.mobile ? preset.exposure * 0.9 : preset.exposure
    this.bloom.strength = this.mobile ? preset.bloom * 0.55 : preset.bloom
    this.palaceLight.intensity = preset.palaceLight
    this.sanctuaryLight.intensity = preset.sanctuaryLight
  }

  private flyTo(pose: CameraPose) {
    this.flight = {
      fromPos: this.camera.position.clone(),
      fromTarget: this.controls.target.clone(),
      toPos: new THREE.Vector3(...pose.position),
      toTarget: new THREE.Vector3(...pose.target),
      startedAt: performance.now(),
      duration: 1.15,
    }
  }

  private startTourLeg() {
    const order: CameraPresetId[] = ['panorama', 'palace', 'rose', 'academy', 'sanctuary', 'kunlun', 'spirit', 'steam', 'ark', 'bridge', 'detail', 'rune', 'runeclose', 'moonport', 'moonclose', 'solar', 'solarclose']
    const id = order[this.tourIndex % order.length]
    const pose = this.presets.get(id)
    if (pose) this.flyTo(pose)
  }

  private loop = () => {
    if (this.disposed) return
    this.frame = requestAnimationFrame(this.loop)
    const dt = Math.min(this.clock.getDelta(), 0.05)
    const time = this.clock.elapsedTime
    this.updateCamera(dt)
    this.controls.update()
    this.updateWorld(dt, time)
    this.atmosphere.update(time, this.camera)
    this.updateLabels()
    this.composer.render()
    this.labelRenderer.render(this.scene, this.camera)
    if (window.__WANXIANG__) {
      window.__WANXIANG__.cameraDistance = this.camera.position.distanceTo(this.controls.target)
      window.__WANXIANG__.minDistance = this.controls.minDistance
      window.__WANXIANG__.maxDistance = this.controls.maxDistance
      window.__WANXIANG__.cameraNear = this.camera.near
      window.__WANXIANG__.cameraFar = this.camera.far
      window.__WANXIANG__.focusTarget = [this.controls.target.x, this.controls.target.y, this.controls.target.z]
    }
  }

  private updateCamera(dt: number) {
    if (this.flight) {
      const t = easeInOut(Math.min(1, (performance.now() - this.flight.startedAt) / (this.flight.duration * 1000)))
      this.camera.position.lerpVectors(this.flight.fromPos, this.flight.toPos, t)
      this.controls.target.lerpVectors(this.flight.fromTarget, this.flight.toTarget, t)
      if (t >= 1) {
        this.flight = null
        if (this.tour) this.tourHold = 2.2
      }
      return
    }

    if (this.tour) {
      this.tourHold -= dt
      if (this.tourHold <= 0) {
        this.tourIndex += 1
        this.startTourLeg()
      }
    }

    if (this.followEggbot) {
      const egg = this.bots.find((bot) => bot.def.id === 'dr-eggbot')
      if (egg) {
        const p = egg.group.position
        this.controls.target.lerp(new THREE.Vector3(p.x, p.y + 0.8, p.z), 0.08)
        const desired = new THREE.Vector3(p.x + 7, p.y + 5, p.z + 8)
        this.camera.position.lerp(desired, 0.05)
      }
    }
  }

  private updateWorld(dt: number, time: number) {
    const palace = this.models.get('palace')
    const academy = this.models.get('academy')
    palace?.root.getObjectByName('CelestialOrrery')?.rotateY(dt * 0.25)
    academy?.root.getObjectByName('ArcaneAstrolabe')?.rotateY(dt * 0.35)
    this.animateSteam(dt, time)
    this.arkLight.position.set(REALM_POS.ark.x + 6, ARK_ORBIT_Y + 22, REALM_POS.ark.z + 10)
    this.animateUploadedRealms(time)
    if (this.eggRing) {
      const pulse = 1 + Math.sin(time * 3.2) * 0.12
      this.eggRing.scale.setScalar(pulse)
    }

    this.bots.forEach((bot, index) => {
      this.animateBotFx(bot, index, dt, time)
      this.updateBot(bot, dt, time, index)
    })
    this.updatePulses(dt)
    if (this.ready && time - this.lastBotEmit > 0.25) {
      this.lastBotEmit = time
      this.emitBots()
    }
  }

  private animateUploadedRealms(time: number) {
    const phase = (time % 24) / 24 * Math.PI * 2
    const spin = new THREE.Quaternion()
    this.runeRings.forEach((ring) => {
      spin.setFromAxisAngle(ring.axis, ring.dir * phase)
      ring.node.quaternion.copy(ring.baseQuat).multiply(spin)
    })
    this.haloRings.forEach((ring, index) => {
      spin.setFromAxisAngle(new THREE.Vector3(0, 0, 1), ring.dir * phase * (index === 0 ? 1 : 2))
      ring.node.quaternion.copy(ring.baseQuat).multiply(spin)
    })
    if (this.moonRover) this.moonRover.rotation.y = -phase
    if (this.moonDish) {
      spin.setFromAxisAngle(new THREE.Vector3(0, 0, 1), phase * 2)
      this.moonDish.node.quaternion.copy(this.moonDish.baseQuat).multiply(spin)
    }
    if (this.calendarWheel) {
      spin.setFromAxisAngle(new THREE.Vector3(0, 1, 0), phase)
      this.calendarWheel.node.quaternion.copy(this.calendarWheel.baseQuat).multiply(spin)
    }
  }

  private animateSteam(dt: number, time: number) {
    const steam = this.models.get('steam')
    if (!steam) return
    for (let i = 0; i < 6; i++) {
      const gear = steam.root.getObjectByName(`HeartGear_${i}`)
      if (gear) gear.rotateZ(dt * (i % 2 === 0 ? 0.85 : -1.05))
    }
    steam.root.getObjectByName('ClockHourHand')?.rotateZ(dt * 0.08)
    steam.root.getObjectByName('ClockMinuteHand')?.rotateZ(dt * 0.22)
    const pendulum = steam.root.getObjectByName('ClockPendulum')
    if (pendulum) pendulum.rotation.z = Math.sin(time * 1.7) * 0.28
    steam.root.getObjectByName('RingTrain')?.rotateY(dt * 0.18)
    ;['Airship_0', 'Airship_1'].forEach((name, index) => {
      const ship = steam.root.getObjectByName(name)
      if (!ship) return
      if (ship.userData.baseY === undefined) ship.userData.baseY = ship.position.y
      ship.position.y = (ship.userData.baseY as number) + Math.sin(time * 0.7 + index) * 1.4
      ship.rotation.y += dt * 0.05
    })
    for (let i = 0; i < 6; i++) {
      steam.root.getObjectByName(`GardenFlower_${i}`)?.rotateZ(dt * (i % 2 === 0 ? 0.35 : -0.28))
    }
  }

  private updateBot(bot: BotActor, dt: number, time: number, index: number) {
    if (bot.path.length === 0) {
      const orbit = time * 0.85 + index * 0.7
      bot.group.position.x = bot.anchor.x + Math.cos(orbit) * 1.55
      bot.group.position.z = bot.anchor.z + Math.sin(orbit) * 1.55
      bot.group.position.y = this.standY[bot.visiting] + Math.sin(time * 2.4 + index) * 0.16
      bot.group.rotation.y = -orbit
      this.pushTrail(bot)
      this.maybeFlareGate(bot, dt)
    }

    if (bot.path.length > 0) {
      const target = bot.path[bot.pathIndex]
      const pos = bot.group.position
      const delta = target.clone().sub(pos)
      const dist = delta.length()
      const speed = bot.def.id === 'dr-eggbot' ? 11 : 8.5
      if (dist < 0.45) {
        bot.pathIndex += 1
        if (bot.pathIndex >= bot.path.length) {
          bot.path = []
          bot.pathIndex = 0
          bot.visiting = bot.destination
          bot.anchor.copy(bot.group.position)
          this.spawnPulse(bot.group.position, new THREE.Color(REALM_COLOR[bot.visiting]), 'arrive')
          if (bot.phase === '跨桥巡检') {
            bot.phase = '跨殿协作'
            bot.timer = 3.2
            bot.task = `在${REALM_LABEL[bot.visiting]}跨殿协作：${bot.def.duty}`
            this.pushLog(`${bot.def.name} 抵达${REALM_LABEL[bot.visiting]}，开始跨殿协作。`)
          } else if (bot.phase === '回殿汇报') {
            bot.phase = '驻殿值守'
            bot.visiting = bot.def.realm
            bot.destination = bot.def.realm
            bot.timer = 4.5 + Math.random() * 3
            bot.task = bot.def.duty
            bot.route = `${REALM_LABEL[bot.def.realm]}驻殿`
            this.pushLog(`${bot.def.name} 回殿汇报，继续${REALM_LABEL[bot.def.realm]}值守。`)
          }
          if (bot.def.id === 'dr-eggbot') {
            this.events.onEggbot(REALM_LABEL[bot.visiting], `正在巡检${REALM_LABEL[bot.visiting]}的编制与流程缺口`)
            this.pushLog(`dr eggbot 抵达${REALM_LABEL[bot.visiting]}，展开金色扫描。`)
            bot.phase = '跨桥巡检'
            bot.timer = 2.2
          }
        }
      } else {
        delta.normalize()
        pos.addScaledVector(delta, speed * dt)
        bot.group.lookAt(target)
      }
      this.pushTrail(bot)
      this.maybeFlareGate(bot, dt)
      return
    }

    bot.timer -= dt
    if (bot.timer > 0) return

    if (bot.def.id === 'dr-eggbot') {
      const order: RealmId[] = ['palace', 'academy', 'kunlun', 'steam', 'sanctuary', 'ark', 'moonport', 'solar', 'rune']
      const next = order[(order.indexOf(bot.visiting) + 1) % order.length]
      this.sendBot(bot, next, '跨桥巡检')
      return
    }

    if (bot.phase === '跨殿协作') {
      this.sendBot(bot, bot.def.realm, '回殿汇报')
      return
    }

    if (KUNLUN_PATROL.has(bot.def.id) || STEAM_PATROL.has(bot.def.id) || Math.random() < 0.74) {
      const dest = this.pickDestination(bot)
      this.sendBot(bot, dest, '跨桥巡检')
    } else {
      bot.timer = 3.2 + Math.random() * 2.4
      bot.phase = '驻殿值守'
    }
  }

  private pickDestination(bot: BotActor): RealmId {
    const realms: RealmId[] = ['palace', 'academy', 'rune', 'moonport', 'solar', 'sanctuary', 'ark', 'kunlun', 'steam']
    if (bot.def.id === 'intel' || bot.def.id === 'trader') {
      if (bot.visiting !== 'sanctuary' && Math.random() < 0.7) return 'sanctuary'
    }
    if (STEAM_PATROL.has(bot.def.id) && bot.visiting !== 'steam') return 'steam'
    if (ARK_PATROL.has(bot.def.id) && bot.visiting !== 'ark' && Math.random() < 0.72) return 'ark'
    if (KUNLUN_PATROL.has(bot.def.id) && bot.visiting !== 'kunlun') return 'kunlun'
    const options = realms.filter((realm) => realm !== bot.visiting)
    return options[Math.floor(Math.random() * options.length)]
  }

  private sendBot(bot: BotActor, dest: RealmId, phase: BotPhase) {
    const path = this.buildPath(bot.visiting, dest, bot.group.position)
    bot.path = path
    bot.pathIndex = 0
    bot.phase = phase
    bot.destination = dest
    bot.route = `${REALM_LABEL[bot.visiting]} → ${REALM_LABEL[dest]}`
    bot.task = phase === '回殿汇报' ? `沿星桥返回${REALM_LABEL[dest]}汇报` : `沿星桥前往${REALM_LABEL[dest]}`
    this.spawnPulse(bot.group.position, new THREE.Color(REALM_COLOR[bot.visiting]), 'gate')
    this.pushLog(`${bot.def.name} ${phase}：${bot.route}`)
  }

  private buildPath(from: RealmId, to: RealmId, start: THREE.Vector3) {
    const points: THREE.Vector3[] = [start.clone()]
    const direct = this.bridges.get(this.bridgeKey(from, to))
    if (direct) {
      this.appendCurve(points, direct, from, to)
    } else {
      const via: RealmId = 'palace'
      const first = this.bridges.get(this.bridgeKey(from, via))
      const second = this.bridges.get(this.bridgeKey(via, to))
      if (first) this.appendCurve(points, first, from, via)
      if (second) this.appendCurve(points, second, via, to)
    }
    const slot = this.slotFor(to)
    points.push(slot)
    return points
  }

  private appendCurve(points: THREE.Vector3[], curve: THREE.CatmullRomCurve3, from: RealmId, to: RealmId) {
    const start = curve.getPoint(0)
    const end = curve.getPoint(1)
    const fromGate = this.gatePoint(from, to)
    const forward = start.distanceTo(fromGate) < end.distanceTo(fromGate)
    for (let i = 0; i <= 10; i++) {
      const t = forward ? i / 10 : 1 - i / 10
      const p = curve.getPoint(t)
      p.y += 0.55
      points.push(p)
    }
  }

  private slotFor(realm: RealmId) {
    const slots = this.buildSlots()[realm]
    return slots[Math.floor(Math.random() * slots.length)].clone()
  }

  private makeRibbon(color: THREE.Color) {
    const segments = TRAIL_SEGMENTS
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(segments * 2 * 3), 3))
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(segments * 2 * 3), 3))
    const indices: number[] = []
    for (let i = 0; i < segments - 1; i++) {
      const a = i * 2
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
    geometry.setIndex(indices)
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 1,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    )
    mesh.frustumCulled = false
    mesh.renderOrder = 4
    mesh.userData.noFocus = true
    mesh.userData.trailColor = color.clone()
    return mesh
  }

  private makeComets(color: THREE.Color) {
    const comets: THREE.Mesh[] = []
    for (let i = 0; i < 4; i++) {
      const bead = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 10, 10),
        new THREE.MeshBasicMaterial({
          color: i === 0 ? '#fff6d8' : color,
          transparent: true,
          opacity: 0.88 - i * 0.08,
          depthWrite: false,
          depthTest: false,
          blending: THREE.AdditiveBlending,
        }),
      )
      bead.renderOrder = 5
      bead.userData.noFocus = true
      bead.visible = false
      this.scene.add(bead)
      comets.push(bead)
    }
    return comets
  }

  private pushTrail(bot: BotActor) {
    const point = bot.group.position.clone()
    point.y += 0.72
    const last = bot.trailPoints[bot.trailPoints.length - 1]
    if (!last || last.distanceTo(point) > TRAIL_STEP) bot.trailPoints.push(point)
    if (bot.trailPoints.length > TRAIL_SEGMENTS) bot.trailPoints.shift()
    this.rebuildRibbon(bot)
    this.placeComets(bot)
  }

  private placeComets(bot: BotActor) {
    const boost = THREE.MathUtils.clamp(this.camera.position.distanceTo(bot.group.position) / 95, 1.15, 2.8)
    bot.comets.forEach((bead, i) => {
      const point = bot.trailPoints[bot.trailPoints.length - 1 - i * 2]
      if (!point || bot.trailPoints.length < 2) {
        bead.visible = false
        return
      }
      bead.visible = true
      bead.position.copy(point)
      bead.scale.setScalar(boost * (1 - i * 0.1))
    })
  }

  private rebuildRibbon(bot: BotActor) {
    const segments = TRAIL_SEGMENTS
    const positions = bot.trail.geometry.getAttribute('position') as THREE.BufferAttribute
    const colors = bot.trail.geometry.getAttribute('color') as THREE.BufferAttribute
    const color = bot.trail.userData.trailColor as THREE.Color
    const points = bot.trailPoints
    const cam = this.camera.position
    for (let i = 0; i < segments; i++) {
      const src = points[Math.max(0, points.length - segments + i)] ?? points[points.length - 1] ?? bot.group.position
      const next = points[Math.min(points.length - 1, Math.max(0, points.length - segments + i + 1))] ?? src
      const dir = next.clone().sub(src)
      if (dir.lengthSq() < 1e-5) dir.set(0, 0, 1)
      const side = new THREE.Vector3(-dir.z, 0, dir.x)
      if (side.lengthSq() < 1e-5) side.set(1, 0, 0)
      const fade = i / (segments - 1)
      const viewDist = cam.distanceTo(src)
      const width = THREE.MathUtils.clamp(viewDist * 0.012, 0.28, 1.55) * (0.42 + fade * 0.5)
      side.normalize().multiplyScalar(width)
      positions.setXYZ(i * 2, src.x + side.x, src.y + 0.08, src.z + side.z)
      positions.setXYZ(i * 2 + 1, src.x - side.x, src.y + 0.08, src.z - side.z)
      const glow = 0.62 + fade * 0.85
      colors.setXYZ(i * 2, color.r * glow, color.g * glow, color.b * glow)
      colors.setXYZ(i * 2 + 1, color.r * glow, color.g * glow, color.b * glow)
    }
    positions.needsUpdate = true
    colors.needsUpdate = true
  }

  private animateBotFx(bot: BotActor, index: number, dt: number, time: number) {
    bot.ring.rotation.z += dt * 2.6
    bot.ring.position.y = 0.7 + Math.sin(time * 3.1 + index) * 0.1
    bot.orbitRing.rotation.x = Math.PI / 2.4 + Math.sin(time * 1.4 + index) * 0.35
    bot.orbitRing.rotation.y += dt * 3.4
    bot.orbitRing.position.y = 0.78 + Math.cos(time * 2.2 + index) * 0.12
    const working = bot.phase !== '驻殿值守' || bot.path.length > 0
    const pulse = 1 + Math.sin(time * 4.2 + index) * (working ? 0.16 : 0.08)
    bot.aura.scale.setScalar(pulse)
    const auraMat = bot.aura.material as THREE.MeshBasicMaterial
    auraMat.opacity = working ? 0.2 : 0.1
  }

  private maybeFlareGate(bot: BotActor, dt: number) {
    bot.flareCool = Math.max(0, bot.flareCool - dt)
    if (bot.flareCool > 0) return
    const gateIndex = this.portalGates.findIndex((gate) => gate.distanceTo(bot.group.position) < 2.6)
    if (gateIndex < 0 || gateIndex === bot.lastGate) return
    bot.lastGate = gateIndex
    bot.flareCool = 0.7
    this.spawnPulse(this.portalGates[gateIndex], new THREE.Color(REALM_COLOR[bot.visiting]), 'gate')
  }

  private spawnPulse(at: THREE.Vector3, color: THREE.Color, kind: 'gate' | 'arrive') {
    const group = new THREE.Group()
    group.position.copy(at)
    group.position.y += 0.4
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(kind === 'gate' ? 1.35 : 1.05, 0.08, 8, 32),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
      }),
    )
    ring.rotation.x = Math.PI / 2
    ring.renderOrder = 6
    group.add(ring)
    if (kind === 'gate') {
      const portal = new THREE.Mesh(
        new THREE.TorusGeometry(1.85, 0.07, 8, 32),
        new THREE.MeshBasicMaterial({
          color: '#fff4d2',
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          depthTest: false,
        }),
      )
      portal.renderOrder = 6
      group.add(portal)
    }
    group.userData.noFocus = true
    group.traverse((obj) => {
      obj.userData.noFocus = true
    })
    this.scene.add(group)
    this.pulses.push({ group, age: 0, life: kind === 'gate' ? 1.35 : 1.15 })
    if (this.pulses.length > 48) {
      const old = this.pulses.shift()
      if (old) this.scene.remove(old.group)
    }
  }

  private updatePulses(dt: number) {
    for (let i = this.pulses.length - 1; i >= 0; i--) {
      const pulse = this.pulses[i]
      pulse.age += dt
      const t = pulse.age / pulse.life
      const boost = THREE.MathUtils.clamp(this.camera.position.distanceTo(pulse.group.position) / 110, 1, 2.8)
      pulse.group.scale.setScalar((1 + t * 2.8) * boost)
      pulse.group.children.forEach((child) => {
        const mesh = child as THREE.Mesh
        const material = mesh.material as THREE.MeshBasicMaterial
        material.opacity = Math.max(0, 0.95 * (1 - t))
      })
      if (t >= 1) {
        this.scene.remove(pulse.group)
        this.pulses.splice(i, 1)
      }
    }
  }

  private updateLabels() {
    this.bots.forEach((bot) => {
      const dist = this.camera.position.distanceTo(bot.group.position)
      const scale = THREE.MathUtils.clamp((this.mobile ? 14 : 18) / dist, this.mobile ? 0.42 : 0.55, this.mobile ? 0.86 : 1.05)
      bot.badge.style.transform = `translate(-50%, -130%) scale(${scale})`
      const fade = this.mobile ? THREE.MathUtils.clamp(1.05 - dist / 120, 0.08, 0.92) : THREE.MathUtils.clamp(1.2 - dist / 160, 0.2, 1)
      bot.badge.style.opacity = this.labelsVisible ? String(fade) : '0'
      bot.badge.classList.toggle('is-selected', bot.def.id === this.selectedId)
    })
  }

  private emitBots() {
    this.events.onBots(this.bots.map((bot) => this.toRuntime(bot)))
  }

  private toRuntime(bot: BotActor): BotRuntime {
    return {
      id: bot.def.id,
      name: bot.def.name,
      role: bot.def.role,
      realm: bot.def.realm,
      realmLabel: REALM_LABEL[bot.def.realm],
      duty: bot.def.duty,
      phase: bot.phase,
      task: bot.task,
      route: bot.route,
      visiting: bot.visiting,
    }
  }

  private pushLog(text: string) {
    const entry: LogEntry = { id: ++this.logId, time: formatTime(new Date()), text }
    this.events.onLog(entry)
  }

  private resize() {
    const parent = this.canvas.parentElement
    const width = parent?.clientWidth || window.innerWidth
    const height = parent?.clientHeight || window.innerHeight
    this.camera.aspect = width / Math.max(height, 1)
    this.camera.fov = this.camera.aspect < 0.78 ? 68 : this.mobile ? 56 : 46
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(width, height, false)
    this.composer.setSize(width, height)
    this.bloom.setSize(width, height)
    this.labelRenderer.setSize(width, height)
  }

  private onPointerDown = (event: PointerEvent) => {
    this.pointerDown = { x: event.clientX, y: event.clientY, t: performance.now() }
    if (this.followEggbot) this.followEggbot = false
    this.tour = false
  }

  private onPointerUp = (event: PointerEvent) => {
    const dx = event.clientX - this.pointerDown.x
    const dy = event.clientY - this.pointerDown.y
    if (Math.hypot(dx, dy) > 8) return
    const now = performance.now()
    const isDouble = now - this.lastTap < 320
    this.lastTap = now
    const hitBot = this.pickBot(event.clientX, event.clientY)
    if (hitBot) {
      this.selectBot(hitBot)
      return
    }
    if (isDouble) this.focusAt(event.clientX, event.clientY)
  }

  private onDoubleClick = (event: MouseEvent) => {
    this.focusAt(event.clientX, event.clientY)
  }

  private pickBot(clientX: number, clientY: number) {
    this.setPointer(clientX, clientY)
    this.raycaster.setFromCamera(this.pointer, this.camera)
    const hits = this.raycaster.intersectObjects(
      this.bots.map((bot) => bot.group),
      true,
    )
    const hit = hits.find((item) => item.object.userData.botId)
    return (hit?.object.userData.botId as string | undefined) ?? null
  }

  private focusAt(clientX: number, clientY: number) {
    this.setPointer(clientX, clientY)
    this.raycaster.setFromCamera(this.pointer, this.camera)
    const hits = this.raycaster.intersectObjects(this.scene.children, true)
    const hit = hits.find((item) => {
      const mesh = item.object as THREE.Mesh
      return mesh.isMesh && !item.object.userData.botId && !item.object.userData.noFocus && item.distance > 0.04
    })
    if (!hit) return
    const target = hit.point.clone()
    const offset = this.camera.position.clone().sub(this.controls.target)
    if (offset.lengthSq() < 0.001) offset.set(1.4, 1.1, 1.6)
    offset.normalize().multiplyScalar(Math.max(2.4, Math.min(6.2, this.camera.position.distanceTo(target))))
    this.flyTo({
      position: [target.x + offset.x, target.y + Math.max(0.7, offset.y), target.z + offset.z],
      target: [target.x, target.y, target.z],
    })
  }

  private setPointer(clientX: number, clientY: number) {
    const rect = this.canvas.getBoundingClientRect()
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1
  }
}
