import * as THREE from 'three'

export interface AtmosphereHandles {
  sky: THREE.Mesh
  skyUniforms: {
    uTime: { value: number }
    uTop: { value: THREE.Color }
    uHorizon: { value: THREE.Color }
    uAuroraA: { value: THREE.Color }
    uAuroraB: { value: THREE.Color }
    uAurora: { value: number }
    uStars: { value: number }
  }
  water: THREE.Mesh
  particles: THREE.Points
  update: (time: number, camera: THREE.Camera) => void
}

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vDir = normalize(world.xyz);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

const SKY_FRAG = /* glsl */ `
varying vec3 vDir;
uniform float uTime;
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uAuroraA;
uniform vec3 uAuroraB;
uniform float uAurora;
uniform float uStars;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

void main() {
  vec3 dir = normalize(vDir);
  float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 col = mix(uHorizon, uTop, pow(h, 0.72));

  float stars = step(0.992, hash(floor(dir * 180.0)));
  float twinkle = 0.55 + 0.45 * sin(uTime * 2.4 + hash(dir * 40.0) * 20.0);
  col += vec3(stars * twinkle * uStars);

  float band = sin(dir.x * 4.0 + uTime * 0.15) * 0.5 + 0.5;
  float curtain = smoothstep(0.08, 0.42, dir.y) * smoothstep(0.92, 0.38, dir.y);
  float wave = sin(dir.x * 9.0 + uTime * 0.35 + dir.z * 3.0) * 0.5 + 0.5;
  float aurora = curtain * pow(band, 1.6) * (0.45 + 0.55 * wave) * uAurora;
  vec3 auroraCol = mix(uAuroraA, uAuroraB, wave);
  col += auroraCol * aurora * 0.85;

  float horizonGlow = pow(1.0 - abs(dir.y), 6.0);
  col += uHorizon * horizonGlow * 0.25;
  gl_FragColor = vec4(col, 1.0);
}
`

export function createAtmosphere(scene: THREE.Scene, mobile: boolean): AtmosphereHandles {
  const skyUniforms = {
    uTime: { value: 0 },
    uTop: { value: new THREE.Color('#07101c') },
    uHorizon: { value: new THREE.Color('#163044') },
    uAuroraA: { value: new THREE.Color('#3dffc8') },
    uAuroraB: { value: new THREE.Color('#7a6cff') },
    uAurora: { value: 1 },
    uStars: { value: 1 },
  }

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(420, 48, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: skyUniforms,
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
    }),
  )
  sky.frustumCulled = false
  scene.add(sky)

  const mountainMat = new THREE.MeshStandardMaterial({
    color: '#0c141c',
    roughness: 0.92,
    metalness: 0.04,
    flatShading: true,
  })
  const snowMat = new THREE.MeshStandardMaterial({
    color: '#8aa0b0',
    roughness: 0.7,
    metalness: 0.02,
    flatShading: true,
  })
  const mountains = new THREE.Group()
  const count = mobile ? 22 : 34
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.04
    const radius = 258 + (i % 5) * 8
    const height = 28 + (i % 7) * 7
    const peak = new THREE.Mesh(new THREE.ConeGeometry(16 + (i % 4) * 3, height, 5), mountainMat)
    peak.position.set(Math.cos(angle) * radius, height * 0.28 - 10, Math.sin(angle) * radius)
    peak.rotation.y = angle
    mountains.add(peak)
    if (i % 2 === 0) {
      const cap = new THREE.Mesh(new THREE.ConeGeometry(5.5, height * 0.28, 5), snowMat)
      cap.position.set(peak.position.x, peak.position.y + height * 0.38, peak.position.z)
      mountains.add(cap)
    }
  }
  scene.add(mountains)

  const water = new THREE.Mesh(
    new THREE.CircleGeometry(340, 96),
    new THREE.MeshStandardMaterial({
      color: '#02070c',
      metalness: 0.88,
      roughness: 0.16,
      envMapIntensity: 1.1,
    }),
  )
  water.rotation.x = -Math.PI / 2
  water.position.y = -7.2
  water.receiveShadow = true
  scene.add(water)

  const particleCount = mobile ? 280 : 620
  const positions = new Float32Array(particleCount * 3)
  const colors = new Float32Array(particleCount * 3)
  const gold = new THREE.Color('#f0c36a')
  const aqua = new THREE.Color('#7ef0ff')
  for (let i = 0; i < particleCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 240
    positions[i * 3 + 1] = 2 + Math.random() * 36
    positions[i * 3 + 2] = (Math.random() - 0.5) * 240
    const c = i % 3 === 0 ? aqua : gold
    colors[i * 3] = c.r
    colors[i * 3 + 1] = c.g
    colors[i * 3 + 2] = c.b
  }
  const pGeo = new THREE.BufferGeometry()
  pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  pGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  const particles = new THREE.Points(
    pGeo,
    new THREE.PointsMaterial({
      size: mobile ? 0.28 : 0.22,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  )
  scene.add(particles)

  return {
    sky,
    skyUniforms,
    water,
    particles,
    update(time, camera) {
      skyUniforms.uTime.value = time
      sky.position.copy(camera.position)
      const attr = particles.geometry.getAttribute('position') as THREE.BufferAttribute
      for (let i = 0; i < particleCount; i++) {
        let y = attr.getY(i) + 0.012 + (i % 5) * 0.002
        if (y > 40) y = 1.5
        attr.setY(i, y)
        attr.setX(i, attr.getX(i) + Math.sin(time * 0.3 + i) * 0.004)
      }
      attr.needsUpdate = true
    },
  }
}
