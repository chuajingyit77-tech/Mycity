import type { BotPhase, RealmId } from '../data/bots'

export type LightingId = 'aurora' | 'star' | 'dusk' | 'dawn'
export type CameraPresetId =
  | 'panorama'
  | 'palace'
  | 'academy'
  | 'rose'
  | 'rune'
  | 'moonport'
  | 'solar'
  | 'runeclose'
  | 'moonclose'
  | 'solarclose'
  | 'sanctuary'
  | 'ark'
  | 'bridge'
  | 'kunlun'
  | 'spirit'
  | 'steam'
  | 'detail'
  | 'tour'

export interface BotRuntime {
  id: string
  name: string
  role: string
  realm: RealmId
  realmLabel: string
  duty: string
  phase: BotPhase
  task: string
  route: string
  visiting: RealmId
}

export interface LogEntry {
  id: number
  time: string
  text: string
}

export interface WorldEvents {
  onProgress: (progress: number, label: string) => void
  onReady: () => void
  onError: (message: string) => void
  onBots: (bots: BotRuntime[]) => void
  onLog: (entry: LogEntry) => void
  onSelectBot: (botId: string | null) => void
  onEggbot: (realmLabel: string, task: string) => void
}

export interface CameraPose {
  position: [number, number, number]
  target: [number, number, number]
}

declare global {
  interface Window {
    __WANXIANG__?: {
      ready: boolean
      palaceLoaded: boolean
      academyLoaded: boolean
      sanctuaryLoaded: boolean
      arkLoaded: boolean
      kunlunLoaded: boolean
      steamLoaded: boolean
      runeLoaded: boolean
      moonportLoaded: boolean
      solarLoaded: boolean
      palaceTriangles: number
      academyTriangles: number
      sanctuaryTriangles: number
      arkTriangles: number
      kunlunTriangles: number
      steamTriangles: number
      runeTriangles: number
      moonportTriangles: number
      solarTriangles: number
      minDistance: number
      maxDistance: number
      cameraNear: number
      cameraFar: number
      cameraDistance: number
      focusTarget: [number, number, number]
      errors: string[]
    }
  }
}
