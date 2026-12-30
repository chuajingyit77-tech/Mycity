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

  const deck = new THREE.Mesh(new THREE.TubeGeometry(curve, 56, style === 'crystal' ? 0.28 : 0.38, 8, false), deckMat)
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
  group.add(new THREE.Mesh(new THREE.TubeGeometry(railCurveL, 40, 0.035, 6, false), railMat))
  group.add(new THREE.Mesh(new THREE.TubeGeometry(railCurveR, 40, 0.035, 6, false), railMat))

  const gateMat = new THREE.MeshStandardMaterial({
    color: style === 'crystal' ? '#b8f6ff' : style === 'jade' ? '#b7f0d2' : style === 'brass' ? '#ffd27a' : '#f0c36a',
    emissive: style === 'crystal' ? '#49d7ff' : style === 'jade' ? '#5ee0b0' : style === 'brass' ? '#ffb347' : '#e0a84a',
    emissiveIntensity: 0.85,
    metalness: 0.5,
    roughness: 0.22,
  })
  ;[from, to].forEach((point, idx) => {
    const next = idx === 0 ? curve.getPoint(0.04) : curve.getPoint(0.96)
    const gate = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.055, 10, 36), gateMat)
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
          emissiveIntensity: 0.72,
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
    new THREE.TubeGeometry(curve, 72, 0.34, 10, false),
    new THREE.MeshPhysicalMaterial({
      color: '#9af0ff',
      metalness: 0.08,
      roughness: 0.12,
      transmission: 0.35,
      transparent: true,
      opacity: 0.72,
      emissive: '#3ad4f0',
      emissiveIntensity: 0.72,
      depthWrite: false,
    }),
  )
  group.add(outer)

  const core = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 72, 0.22, 8, false),
    new THREE.MeshStandardMaterial({
      color: '#ffe7a8',
      emissive: '#ffd27a',
      emissiveIntensity: 1.15,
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
    new THREE.TubeGeometry(curve, 80, 0.26, 10, false),
    new THREE.MeshPhysicalMaterial({
      color: '#f0c36a',
      metalness: 0.35,
      roughness: 0.16,
      transmission: 0.22,
      transparent: true,
      opacity: 0.78,
      emissive: '#c4842a',
      emissiveIntensity: 0.72,
      depthWrite: false,
    }),
  )
  group.add(outer)

  const core = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 80, 0.16, 8, false),
    new THREE.MeshStandardMaterial({
      color: '#ffe7a8',
      emissive: '#ffbf6a',
      emissiveIntensity: 1.05,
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
    new THREE.TubeGeometry(curve, 72, 0.24, 10, false),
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
      emissiveIntensity: 0.95,
      metalness: 0.32,
      roughness: 0.2,
    }),
  )
  group.add(core)

  const gateMat = new THREE.MeshStandardMaterial({
    color: '#e7fff4',
    emissive: '#7dffc8',
    emissiveIntensity: 0.72,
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
