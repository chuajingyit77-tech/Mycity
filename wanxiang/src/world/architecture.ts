import * as THREE from 'three'

export interface BridgeBuild {
  group: THREE.Group
  curve: THREE.CatmullRomCurve3
}

const goldMat = () =>
  new THREE.MeshStandardMaterial({
    color: '#d4ae62',
    metalness: 0.86,
    roughness: 0.26,
    envMapIntensity: 1.25,
  })

const obsidianMat = () =>
  new THREE.MeshStandardMaterial({
    color: '#0c1016',
    metalness: 0.72,
    roughness: 0.24,
    envMapIntensity: 1.05,
  })

const brassMat = () =>
  new THREE.MeshStandardMaterial({
    color: '#b8893d',
    metalness: 0.9,
    roughness: 0.3,
    envMapIntensity: 1.2,
  })

function shadow(mesh: THREE.Mesh) {
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

function addKeel(group: THREE.Group, radius: number, depth: number) {
  const keel = shadow(
    new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.72, radius * 0.28, depth, 8),
      new THREE.MeshStandardMaterial({ color: '#141820', roughness: 0.8, metalness: 0.2 }),
    ),
  )
  keel.position.y = -depth * 0.5 - 0.2
  group.add(keel)
}

export function createCitadel(): THREE.Group {
  const group = new THREE.Group()
  group.name = 'citadel'
  const platform = shadow(new THREE.Mesh(new THREE.CylinderGeometry(20, 21.5, 1.6, 8), obsidianMat()))
  platform.position.y = 0.2
  group.add(platform)
  addKeel(group, 20, 6)

  const ring = shadow(new THREE.Mesh(new THREE.TorusGeometry(14.5, 0.28, 10, 48), brassMat()))
  ring.rotation.x = Math.PI / 2
  ring.position.y = 1.15
  group.add(ring)

  const keep = shadow(new THREE.Mesh(new THREE.CylinderGeometry(6.2, 7.4, 8.5, 8), obsidianMat()))
  keep.position.y = 5.2
  group.add(keep)

  const keepCap = shadow(new THREE.Mesh(new THREE.CylinderGeometry(4.4, 6.4, 1.4, 8), brassMat()))
  keepCap.position.y = 10.1
  group.add(keepCap)

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    const tower = shadow(new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 6.2, 6), obsidianMat()))
    tower.position.set(Math.cos(a) * 15.2, 4.1, Math.sin(a) * 15.2)
    group.add(tower)
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 12, 12),
      new THREE.MeshStandardMaterial({ color: '#ffd27a', emissive: '#ffb347', emissiveIntensity: 2.2 }),
    )
    lamp.position.set(Math.cos(a) * 15.2, 7.5, Math.sin(a) * 15.2)
    group.add(lamp)
  }

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(4.6, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshPhysicalMaterial({
      color: '#7fe7ff',
      metalness: 0.1,
      roughness: 0.08,
      transmission: 0.72,
      transparent: true,
      opacity: 0.42,
      emissive: '#1a6f88',
      emissiveIntensity: 0.55,
      depthWrite: false,
    }),
  )
  dome.position.y = 10.8
  dome.name = 'radarDome'
  group.add(dome)

  const sweep = new THREE.Mesh(
    new THREE.CircleGeometry(4.2, 24, 0, Math.PI / 5),
    new THREE.MeshBasicMaterial({
      color: '#9af6ff',
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  )
  sweep.rotation.x = -Math.PI / 2
  sweep.position.y = 11.05
  sweep.name = 'radarSweep'
  group.add(sweep)

  const table = shadow(new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.6, 0.35, 32), goldMat()))
  table.position.set(0, 1.35, 10.5)
  group.add(table)
  for (let i = 0; i < 7; i++) {
    const block = shadow(
      new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.3 + (i % 3) * 0.25, 0.45),
        i % 2 === 0 ? brassMat() : obsidianMat(),
      ),
    )
    const a = (i / 7) * Math.PI * 2
    block.position.set(Math.cos(a) * 1.6, 1.7, 10.5 + Math.sin(a) * 1.6)
    group.add(block)
  }

  return group
}

export function createAirport(): { group: THREE.Group; drones: THREE.Group[] } {
  const group = new THREE.Group()
  group.name = 'airport'
  const platform = shadow(new THREE.Mesh(new THREE.CylinderGeometry(21, 22.4, 1.5, 48), obsidianMat()))
  platform.position.y = 0.15
  group.add(platform)
  addKeel(group, 21, 6)

  const padMat = new THREE.MeshStandardMaterial({
    color: '#151b24',
    metalness: 0.55,
    roughness: 0.35,
    emissive: '#12343c',
    emissiveIntensity: 0.35,
  })
  const pads: Array<[number, number]> = [
    [-8, -6],
    [8, -6],
    [0, 8],
  ]
  pads.forEach(([x, z], index) => {
    const pad = shadow(new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 0.18, 32), padMat))
    pad.position.set(x, 1.05, z)
    group.add(pad)
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(3.3, 0.08, 8, 40),
      new THREE.MeshStandardMaterial({ color: '#7ef0ff', emissive: '#49d7ff', emissiveIntensity: 1.8 }),
    )
    ring.rotation.x = Math.PI / 2
    ring.position.set(x, 1.18, z)
    group.add(ring)
    const mark = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 0.04, 0.22),
      new THREE.MeshStandardMaterial({ color: '#f0c36a', emissive: '#c8922e', emissiveIntensity: 1.1 }),
    )
    mark.position.set(x, 1.2, z)
    group.add(mark)
    const mark2 = mark.clone()
    mark2.rotation.y = Math.PI / 2
    group.add(mark2)
    void index
  })

  const hangar = new THREE.Mesh(
    new THREE.CylinderGeometry(6.5, 6.5, 16, 28, 1, true, 0, Math.PI),
    new THREE.MeshPhysicalMaterial({
      color: '#9fd7ea',
      metalness: 0.15,
      roughness: 0.08,
      transmission: 0.55,
      transparent: true,
      opacity: 0.38,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  )
  hangar.rotation.z = Math.PI / 2
  hangar.rotation.y = Math.PI / 2
  hangar.position.set(0, 4.2, -14)
  group.add(hangar)
  const hangarRib = shadow(new THREE.Mesh(new THREE.TorusGeometry(6.5, 0.12, 8, 28, Math.PI), goldMat()))
  hangarRib.rotation.y = Math.PI / 2
  hangarRib.position.set(0, 4.2, -6.2)
  group.add(hangarRib)

  const drones: THREE.Group[] = []
  for (let i = 0; i < 6; i++) {
    const drone = new THREE.Group()
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.18, 0.7),
      new THREE.MeshStandardMaterial({ color: '#dfe7ee', metalness: 0.6, roughness: 0.3 }),
    )
    drone.add(body)
    const glow = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 10, 10),
      new THREE.MeshStandardMaterial({ color: '#7ef0ff', emissive: '#49d7ff', emissiveIntensity: 2.4 }),
    )
    glow.position.y = -0.12
    drone.add(glow)
    for (let r = 0; r < 4; r++) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.04, 0.06), brassMat())
      arm.position.set(r < 2 ? 0.42 : -0.42, 0.04, r % 2 === 0 ? 0.42 : -0.42)
      drone.add(arm)
    }
    drone.userData.orbit = i
    group.add(drone)
    drones.push(drone)
  }

  return { group, drones }
}

export function createObservatory(): { group: THREE.Group; astrolabe: THREE.Group; candles: THREE.Group } {
  const group = new THREE.Group()
  group.name = 'observatory'
  const deck = shadow(
    new THREE.Mesh(
      new THREE.CylinderGeometry(18.5, 19.6, 1.2, 64),
      new THREE.MeshStandardMaterial({
        color: '#07090d',
        metalness: 0.95,
        roughness: 0.12,
        envMapIntensity: 1.4,
      }),
    ),
  )
  deck.position.y = 0.1
  group.add(deck)
  addKeel(group, 18.5, 6)

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(17.6, 0.12, 8, 64),
    new THREE.MeshStandardMaterial({ color: '#f0c36a', emissive: '#c8922e', emissiveIntensity: 0.8 }),
  )
  rim.rotation.x = Math.PI / 2
  rim.position.y = 0.78
  group.add(rim)

  const astrolabe = new THREE.Group()
  astrolabe.position.y = 4.6
  const rings = [3.4, 2.6, 1.8]
  rings.forEach((radius, i) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.07, 10, 64), goldMat())
    ring.rotation.x = i * 0.7
    ring.rotation.y = i * 0.45
    astrolabe.add(ring)
  })
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 20, 20),
    new THREE.MeshStandardMaterial({ color: '#ffe2a0', emissive: '#ffbf55', emissiveIntensity: 2.1 }),
  )
  astrolabe.add(core)
  group.add(astrolabe)

  const candles = new THREE.Group()
  for (let ring = 0; ring < 3; ring++) {
    const radius = 7.2 + ring * 2.3
    const n = 18 + ring * 6
    for (let i = 0; i < n; i++) {
      const up = i % 3 !== 0
      const candle = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, up ? 0.7 : 0.42, 0.16),
        new THREE.MeshStandardMaterial({
          color: up ? '#3dcc8a' : '#e25b5b',
          emissive: up ? '#1f8a58' : '#8a2424',
          emissiveIntensity: 0.9,
          transparent: true,
          opacity: 0.86,
        }),
      )
      const a = (i / n) * Math.PI * 2
      candle.position.set(Math.cos(a) * radius, 1.15, Math.sin(a) * radius)
      candles.add(candle)
    }
  }
  group.add(candles)

  return { group, astrolabe, candles }
}

export function createBridge(
  from: THREE.Vector3,
  to: THREE.Vector3,
  style: 'gold' | 'crystal' | 'jade' | 'brass',
  ornate: boolean,
  via?: THREE.Vector3,
): BridgeBuild {
  const group = new THREE.Group()
  const mid = via ? via.clone() : from.clone().lerp(to, 0.5)
  if (!via) mid.y += ornate ? 5.5 : 3.4
  const curve = new THREE.CatmullRomCurve3([from.clone(), mid, to.clone()])

  const deckMat =
    style === 'crystal'
      ? new THREE.MeshPhysicalMaterial({
          color: '#9af0ff',
          metalness: 0.05,
          roughness: 0.08,
          transmission: 0.65,
          transparent: true,
          opacity: 0.55,
          emissive: '#1d6f86',
          emissiveIntensity: 0.22,
          depthWrite: false,
        })
      : style === 'jade'
        ? new THREE.MeshStandardMaterial({
            color: '#1f6b52',
            metalness: 0.28,
            roughness: 0.32,
            emissive: '#1f8f68',
            emissiveIntensity: 0.55,
          })
        : style === 'brass'
          ? new THREE.MeshStandardMaterial({
              color: '#8a5a22',
              metalness: 0.82,
              roughness: 0.28,
              emissive: '#c4842a',
              emissiveIntensity: 0.62,
            })
          : new THREE.MeshStandardMaterial({
            color: '#2a2418',
            metalness: 0.45,
            roughness: 0.4,
            emissive: '#3a2a10',
            emissiveIntensity: 0.25,
          })

  const deck = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, style === 'crystal' ? 0.55 : 0.72, 8, false), deckMat)
  group.add(deck)

  const railMat =
    style === 'crystal'
      ? new THREE.MeshStandardMaterial({
          color: '#d7fbff',
          emissive: '#67e7ff',
          emissiveIntensity: 0.7,
          metalness: 0.4,
          roughness: 0.2,
        })
      : style === 'jade'
        ? new THREE.MeshStandardMaterial({
            color: '#f0d48a',
            emissive: '#d4ae62',
            emissiveIntensity: 0.85,
            metalness: 0.72,
            roughness: 0.24,
          })
        : style === 'brass'
          ? new THREE.MeshStandardMaterial({
              color: '#f2c56a',
              emissive: '#e0a23a',
              emissiveIntensity: 1.05,
              metalness: 0.88,
              roughness: 0.2,
            })
          : goldMat()

  const railCurveL = offsetCurve(curve, 0.85)
  const railCurveR = offsetCurve(curve, -0.85)
  group.add(new THREE.Mesh(new THREE.TubeGeometry(railCurveL, 40, 0.06, 6, false), railMat))
  group.add(new THREE.Mesh(new THREE.TubeGeometry(railCurveR, 40, 0.06, 6, false), railMat))

  const gateMat = new THREE.MeshStandardMaterial({
    color: style === 'crystal' ? '#b8f6ff' : style === 'jade' ? '#b7f0d2' : style === 'brass' ? '#ffd27a' : '#f0c36a',
    emissive: style === 'crystal' ? '#49d7ff' : style === 'jade' ? '#5ee0b0' : style === 'brass' ? '#ffb347' : '#e0a84a',
    emissiveIntensity: 1.5,
    metalness: 0.5,
    roughness: 0.22,
  })
  ;[from, to].forEach((point, idx) => {
    const next = idx === 0 ? curve.getPoint(0.04) : curve.getPoint(0.96)
    const gate = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.1, 10, 36), gateMat)
    gate.position.copy(point)
    gate.position.y += 2.1
    gate.lookAt(next.x, gate.position.y, next.z)
    group.add(gate)
  })

  if (ornate) {
    for (let i = 1; i <= 4; i++) {
      const t = i / 5
      const p = curve.getPoint(t)
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(2.6, 0.08, 8, 28, Math.PI),
        new THREE.MeshStandardMaterial({
          color: '#9dffe4',
          emissive: '#3dffc8',
          emissiveIntensity: 1.15,
          transparent: true,
          opacity: 0.9,
        }),
      )
      arch.position.copy(p)
      arch.position.y += 0.2
      const tangent = curve.getTangent(t)
      arch.lookAt(p.clone().add(tangent))
      arch.rotateZ(Math.PI)
      group.add(arch)
    }
  }

  return { group, curve }
}

function offsetCurve(curve: THREE.CatmullRomCurve3, offset: number): THREE.CatmullRomCurve3 {
  const points: THREE.Vector3[] = []
  for (let i = 0; i <= 24; i++) {
    const t = i / 24
    const p = curve.getPoint(t)
    const tangent = curve.getTangent(t)
    const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize().multiplyScalar(offset)
    points.push(p.clone().add(side).add(new THREE.Vector3(0, 0.55, 0)))
  }
  return new THREE.CatmullRomCurve3(points)
}

export function createWarpBeam(from: THREE.Vector3, to: THREE.Vector3): BridgeBuild {
  const group = new THREE.Group()
  const mid = from.clone().lerp(to, 0.5)
  mid.y += 8
  const curve = new THREE.CatmullRomCurve3([from.clone(), mid, to.clone()])

  const outer = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 72, 0.72, 10, false),
    new THREE.MeshPhysicalMaterial({
      color: '#9af0ff',
      metalness: 0.08,
      roughness: 0.12,
      transmission: 0.35,
      transparent: true,
      opacity: 0.72,
      emissive: '#3ad4f0',
      emissiveIntensity: 1.15,
      depthWrite: false,
    }),
  )
  group.add(outer)

  const core = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 72, 0.22, 8, false),
    new THREE.MeshStandardMaterial({
      color: '#ffe7a8',
      emissive: '#ffd27a',
      emissiveIntensity: 2.1,
      metalness: 0.3,
      roughness: 0.2,
    }),
  )
  group.add(core)

  const gateMat = new THREE.MeshStandardMaterial({
    color: '#d7fbff',
    emissive: '#67e7ff',
    emissiveIntensity: 1.2,
    metalness: 0.45,
    roughness: 0.22,
  })
  ;[from, to].forEach((point) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.08, 8, 28), gateMat)
    ring.position.copy(point)
    ring.rotation.x = Math.PI / 2
    group.add(ring)
  })

  return { group, curve }
}

export function createBrassBeam(from: THREE.Vector3, to: THREE.Vector3): BridgeBuild {
  const group = new THREE.Group()
  const mid = from.clone().lerp(to, 0.5)
  mid.y = Math.max(from.y, to.y) + 28
  mid.x -= 18
  mid.z += 16
  const curve = new THREE.CatmullRomCurve3([from.clone(), mid, to.clone()])

  const outer = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 80, 0.46, 10, false),
    new THREE.MeshPhysicalMaterial({
      color: '#f0c36a',
      metalness: 0.35,
      roughness: 0.16,
      transmission: 0.22,
      transparent: true,
      opacity: 0.78,
      emissive: '#c4842a',
      emissiveIntensity: 1.15,
      depthWrite: false,
    }),
  )
  group.add(outer)

  const core = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 80, 0.16, 8, false),
    new THREE.MeshStandardMaterial({
      color: '#ffe7a8',
      emissive: '#ffbf6a',
      emissiveIntensity: 1.9,
      metalness: 0.4,
      roughness: 0.18,
    }),
  )
  group.add(core)

  const gateMat = new THREE.MeshStandardMaterial({
    color: '#ffe2a0',
    emissive: '#ffb347',
    emissiveIntensity: 1.35,
    metalness: 0.55,
    roughness: 0.2,
  })
  ;[from, to].forEach((point) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.09, 8, 28), gateMat)
    ring.position.copy(point)
    ring.rotation.x = Math.PI / 2
    group.add(ring)
  })

  return { group, curve }
}

export function createSpiritBeam(from: THREE.Vector3, to: THREE.Vector3): BridgeBuild {
  const group = new THREE.Group()
  const mid = from.clone().lerp(to, 0.5)
  mid.y = Math.max(from.y, to.y) + 26
  const curve = new THREE.CatmullRomCurve3([from.clone(), mid, to.clone()])

  const outer = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 72, 0.42, 10, false),
    new THREE.MeshPhysicalMaterial({
      color: '#b7f0d2',
      metalness: 0.08,
      roughness: 0.14,
      transmission: 0.32,
      transparent: true,
      opacity: 0.7,
      emissive: '#3dcea0',
      emissiveIntensity: 1.05,
      depthWrite: false,
    }),
  )
  group.add(outer)

  const core = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 72, 0.14, 8, false),
    new THREE.MeshStandardMaterial({
      color: '#ffe7a8',
      emissive: '#f0c36a',
      emissiveIntensity: 1.7,
      metalness: 0.32,
      roughness: 0.2,
    }),
  )
  group.add(core)

  const gateMat = new THREE.MeshStandardMaterial({
    color: '#e7fff4',
    emissive: '#7dffc8',
    emissiveIntensity: 1.15,
    metalness: 0.42,
    roughness: 0.22,
  })
  ;[from, to].forEach((point) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.08, 8, 28), gateMat)
    ring.position.copy(point)
    ring.rotation.x = Math.PI / 2
    group.add(ring)
  })

  return { group, curve }
}

export function createKunlunClouds(center: THREE.Vector3, baseY: number): THREE.Group {
  const group = new THREE.Group()
  const mat = new THREE.MeshStandardMaterial({
    color: '#e7f6ef',
    emissive: '#9ad7c4',
    emissiveIntensity: 0.18,
    roughness: 0.92,
    metalness: 0,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  })
  const puffs: Array<[number, number, number, number]> = [
    [0, 0, 0, 16],
    [-14, -1.2, 8, 11],
    [15, -0.8, 6, 12],
    [-8, -1.6, -12, 10],
    [10, -1.4, -11, 9],
    [2, -2.2, 16, 8],
  ]
  puffs.forEach(([x, y, z, radius]) => {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(radius, 18, 12), mat)
    puff.position.set(center.x + x, baseY + y, center.z + z)
    puff.scale.y = 0.38
    puff.userData.noFocus = true
    group.add(puff)
  })
  return group
}

export function createSanctuaryBasin(center: THREE.Vector3): THREE.Group {
  const group = new THREE.Group()
  const basin = new THREE.Mesh(
    new THREE.CircleGeometry(28, 64),
    new THREE.MeshStandardMaterial({
      color: '#04202c',
      metalness: 0.7,
      roughness: 0.18,
      emissive: '#063848',
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.92,
    }),
  )
  basin.rotation.x = -Math.PI / 2
  basin.position.set(center.x, -3.4, center.z)
  group.add(basin)

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(27.2, 0.18, 8, 64),
    new THREE.MeshStandardMaterial({
      color: '#7ef0ff',
      emissive: '#2ec8e0',
      emissiveIntensity: 0.55,
    }),
  )
  rim.rotation.x = Math.PI / 2
  rim.position.set(center.x, -3.2, center.z)
  group.add(rim)
  return group
}
