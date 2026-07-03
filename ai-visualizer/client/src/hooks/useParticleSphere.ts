/**
 * AURA — Neural Bioluminescence
 * useParticleSphere hook
 *
 * Architecture:
 *  - IcosahedronGeometry (detail 64) → particle shell with shader displacement
 *  - WireframeGeometry over IcosahedronGeometry (detail 5) → geodesic mesh
 *  - 3 orbit rings at different inclinations → Saturn-style halos
 *  - Outer particle halo ring → JARVIS-style concentric shell
 *  - Audio FFT → drives displacement amplitude, color shift, ring scale
 *  - Mouse drag → inertial rotation
 *  - Simplex noise in vertex shader → organic surface deformation
 */

import { useEffect, useRef, useCallback } from 'react';
import * as THREE from 'three';
import { createNoise3D } from 'simplex-noise';

// ─── Vertex Shader ────────────────────────────────────────────────────────────
const PARTICLE_VERT = `
  uniform float uTime;
  uniform float uAudioEnergy;
  uniform float uBass;
  uniform float uMid;
  uniform float uTreble;
  uniform float uMouseX;
  uniform float uMouseY;

  attribute float aSize;
  attribute float aPhase;

  varying float vDisplacement;
  varying float vEnergy;
  varying vec3 vNormal;

  // Simplex noise (3D) — compact implementation
  vec3 mod289(vec3 x) { return x - floor(x * (1.0/289.0)) * 289.0; }
  vec4 mod289(vec4 x) { return x - floor(x * (1.0/289.0)) * 289.0; }
  vec4 permute(vec4 x) { return mod289(((x*34.0)+1.0)*x); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

  float snoise(vec3 v) {
    const vec2 C = vec2(1.0/6.0, 1.0/3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i  = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod289(i);
    vec4 p = permute(permute(permute(
      i.z + vec4(0.0, i1.z, i2.z, 1.0))
      + i.y + vec4(0.0, i1.y, i2.y, 1.0))
      + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 0.142857142857;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ *ns.x + ns.yyyy;
    vec4 y = y_ *ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0)*2.0 + 1.0;
    vec4 s1 = floor(b1)*2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
  }

  void main() {
    vNormal = normal;

    // Multi-octave noise displacement
    float t = uTime * 0.28;
    float n1 = snoise(normal * 1.8 + vec3(t * 0.6, t * 0.4, t * 0.25));
    float n2 = snoise(normal * 3.5 + vec3(-t * 0.35, t * 0.7, t * 0.5)) * 0.45;
    float n3 = snoise(normal * 6.5 + vec3(t * 0.18, -t * 0.5, t * 0.75)) * 0.2;
    float noise = n1 + n2 + n3;

    // Audio-driven displacement — tighter range
    float bassDisplace = uBass * 0.18;
    float midDisplace  = uMid  * 0.10;
    float trebleSpike  = uTreble * 0.06;

    float displacement = noise * (0.07 + uAudioEnergy * 0.28) + bassDisplace + midDisplace * abs(n2) + trebleSpike * abs(n3);
    vDisplacement = clamp(displacement, -0.5, 0.5);
    vEnergy = uAudioEnergy;

    // Breathing idle animation
    float breathe = sin(uTime * 0.7 + aPhase) * 0.018;

    vec3 newPosition = position + normal * (displacement + breathe);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(newPosition, 1.0);
    gl_PointSize = (aSize + uAudioEnergy * 1.2) * (280.0 / -( modelViewMatrix * vec4(newPosition, 1.0)).z);
    gl_PointSize = clamp(gl_PointSize, 0.5, 5.0);
  }
`;

// ─── Fragment Shader ──────────────────────────────────────────────────────────
const PARTICLE_FRAG = `
  uniform float uAudioEnergy;
  uniform float uBass;
  uniform float uTreble;
  uniform float uTime;

  varying float vDisplacement;
  varying float vEnergy;
  varying vec3 vNormal;

  void main() {
    // Soft circular point
    vec2 uv = gl_PointCoord - vec2(0.5);
    float dist = length(uv);
    if (dist > 0.5) discard;
    float alpha = 1.0 - smoothstep(0.15, 0.5, dist);

    // Color: indigo → cyan → white based on displacement + energy
    // Clamp displacement to avoid over-saturation
    float d = clamp(vDisplacement, -0.3, 0.4);
    float t = clamp(d * 1.4 + vEnergy * 0.9, 0.0, 1.0);
    float tHigh = clamp((d * 2.0 + vEnergy * 1.5 - 1.0), 0.0, 1.0);

    // Base: deep indigo-violet (the resting state)
    vec3 colorRest   = vec3(0.08, 0.04, 0.35);
    // Mid: electric cyan-teal
    vec3 colorMid    = vec3(0.03, 0.68, 0.82);
    // Peak: bright cyan-white (only at high energy)
    vec3 colorPeak   = vec3(0.45, 0.88, 1.00);
    // Accent: magenta flash on treble (only at high treble)
    vec3 colorMagenta = vec3(0.80, 0.10, 0.70);

    vec3 color = mix(colorRest, colorMid, t);
    color = mix(color, colorPeak, tHigh * 0.65);
    // Magenta only kicks in at very high treble (> 0.6)
    color = mix(color, colorMagenta, clamp(uTreble * 0.8 - 0.5, 0.0, 0.25));

    // Subtle additive glow core
    float core = 1.0 - smoothstep(0.0, 0.18, dist);
    color += core * 0.18 * mix(colorMid, colorPeak, vEnergy);

    gl_FragColor = vec4(color, alpha * (0.5 + vEnergy * 0.4));
  }
`;

// ─── Wireframe Vertex Shader ──────────────────────────────────────────────────
const WIRE_VERT = `
  uniform float uTime;
  uniform float uAudioEnergy;
  uniform float uBass;

  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const WIRE_FRAG = `
  uniform float uAudioEnergy;
  uniform float uBass;
  uniform float uTime;

  void main() {
    // Teal-cyan geodesic lines with audio pulse
    float pulse = 0.5 + uAudioEnergy * 0.5;
    float flicker = 0.94 + sin(uTime * 2.5) * 0.06;
    vec3 color = mix(
      vec3(0.03, 0.65, 0.78),
      vec3(0.08, 0.92, 1.00),
      uAudioEnergy
    );
    gl_FragColor = vec4(color * flicker, pulse * 0.85);
  }
`;

// ─── Ring Vertex Shader ───────────────────────────────────────────────────────
const RING_VERT = `
  uniform float uTime;
  uniform float uScale;
  uniform float uAudioEnergy;
  uniform float uBand;

  attribute float aAngle;
  attribute float aRadius;
  attribute float aNoise;

  void main() {
    float r = aRadius * uScale * (1.0 + uBand * 0.25 + aNoise * uAudioEnergy * 0.15);
    float angle = aAngle + uTime * 0.12;
    vec3 pos = vec3(cos(angle) * r, sin(angle * 0.3) * r * 0.08, sin(angle) * r);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = 1.8 + uBand * 1.5 + uAudioEnergy * 2.0;
    gl_PointSize = clamp(gl_PointSize, 0.8, 4.0);
  }
`;

const RING_FRAG = `
  uniform vec3 uColor;
  uniform float uAudioEnergy;
  uniform float uBand;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;
    float a = 1.0 - smoothstep(0.1, 0.5, d);
    float brightness = 0.5 + uBand * 0.4 + uAudioEnergy * 0.3;
    gl_FragColor = vec4(uColor * brightness, a * 0.75);
  }
`;

// ─── Halo Ring (outer particle shell) ────────────────────────────────────────
const HALO_VERT = `
  uniform float uTime;
  uniform float uAudioEnergy;
  uniform float uBass;
  uniform float uMid;

  attribute float aAngle;
  attribute float aRadius;
  attribute float aVertOffset;
  attribute float aNoise;

  void main() {
    float t = uTime * 0.08;
    float r = aRadius * (1.0 + uBass * 0.18 + aNoise * 0.06);
    float angle = aAngle + t + aNoise * 0.5;
    float vert = aVertOffset * (1.0 + uMid * 0.3);
    vec3 pos = vec3(cos(angle) * r, vert, sin(angle) * r);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    float sz = 1.5 + uAudioEnergy * 2.5 + aNoise * 0.8;
    gl_PointSize = clamp(sz * (280.0 / -(modelViewMatrix * vec4(pos,1.0)).z), 0.5, 5.0);
  }
`;

const HALO_FRAG = `
  uniform float uAudioEnergy;
  uniform float uBass;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;
    float a = 1.0 - smoothstep(0.05, 0.5, d);
    vec3 color = mix(
      vec3(0.05, 0.65, 0.75),
      vec3(0.15, 0.95, 1.00),
      uAudioEnergy
    );
    gl_FragColor = vec4(color, a * (0.4 + uAudioEnergy * 0.4));
  }
`;

// ─── Types ────────────────────────────────────────────────────────────────────
export interface AudioState {
  energy: number;
  bass: number;
  mid: number;
  treble: number;
  isActive: boolean;
  frequencyData: Uint8Array | null;
}

export interface VisualizerControls {
  startMic: () => Promise<void>;
  stopMic: () => void;
  startFile: (file: File) => Promise<void>;
  stopFile: () => void;
  setRotationSpeed: (speed: number) => void;
  triggerPulse: () => void;
  audioState: React.MutableRefObject<AudioState>;
}

// ─── Main Hook ────────────────────────────────────────────────────────────────
export function useParticleSphere(canvasRef: React.RefObject<HTMLCanvasElement | null>) {
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const frameRef = useRef<number>(0);
  const clockRef = useRef(new THREE.Clock());

  // Audio refs
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | MediaElementAudioSourceNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioElementRef = useRef<HTMLAudioElement | null>(null);
  const freqDataRef = useRef<Uint8Array>(new Uint8Array(256));

  // Audio state (mutable ref for shader uniforms)
  const audioStateRef = useRef<AudioState>({
    energy: 0, bass: 0, mid: 0, treble: 0,
    isActive: false, frequencyData: null,
  });

  // Smoothed audio values
  const smoothRef = useRef({ energy: 0, bass: 0, mid: 0, treble: 0 });

  // Rotation / interaction
  const rotRef = useRef({ x: 0, y: 0, vx: 0, vy: 0 });
  const mouseRef = useRef({ down: false, lastX: 0, lastY: 0 });
  const rotSpeedRef = useRef(0.0015);
  const pulseRef = useRef({ active: false, t: 0 });

  // Uniforms refs for live update
  const particleUniRef = useRef<Record<string, THREE.IUniform>>({});
  const wireUniRef = useRef<Record<string, THREE.IUniform>>({});
  const ringUniRefs = useRef<Array<Record<string, THREE.IUniform>>>([]);
  const haloUniRef = useRef<Record<string, THREE.IUniform>>({});

  // ─── Audio helpers ───────────────────────────────────────────────────────
  const setupAnalyser = useCallback((ctx: AudioContext) => {
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.82;
    analyser.connect(ctx.destination);
    analyserRef.current = analyser;
    freqDataRef.current = new Uint8Array(analyser.frequencyBinCount);
    return analyser;
  }, []);

  const startMic = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const ctx = new AudioContext();
      audioCtxRef.current = ctx;
      const analyser = setupAnalyser(ctx);
      const src = ctx.createMediaStreamSource(stream);
      src.connect(analyser);
      sourceRef.current = src;
      audioStateRef.current.isActive = true;
    } catch (e) {
      console.warn('Mic access denied:', e);
    }
  }, [setupAnalyser]);

  const stopMic = useCallback(() => {
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    audioCtxRef.current?.close();
    audioCtxRef.current = null;
    analyserRef.current = null;
    audioStateRef.current.isActive = false;
  }, []);

  const startFile = useCallback(async (file: File) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio(url);
    audio.loop = true;
    audioElementRef.current = audio;
    const ctx = new AudioContext();
    audioCtxRef.current = ctx;
    const analyser = setupAnalyser(ctx);
    const src = ctx.createMediaElementSource(audio);
    src.connect(analyser);
    sourceRef.current = src;
    audioStateRef.current.isActive = true;
    await audio.play();
  }, [setupAnalyser]);

  const stopFile = useCallback(() => {
    audioElementRef.current?.pause();
    audioElementRef.current = null;
    audioCtxRef.current?.close();
    audioCtxRef.current = null;
    analyserRef.current = null;
    audioStateRef.current.isActive = false;
  }, []);

  const setRotationSpeed = useCallback((speed: number) => {
    rotSpeedRef.current = speed;
  }, []);

  const triggerPulse = useCallback(() => {
    pulseRef.current = { active: true, t: 0 };
  }, []);

  // ─── Scene setup ─────────────────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Renderer
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight);
    renderer.setClearColor(0x000000, 1);
    rendererRef.current = renderer;

    // Scene & Camera
    const scene = new THREE.Scene();
    sceneRef.current = scene;
    const camera = new THREE.PerspectiveCamera(55, canvas.clientWidth / canvas.clientHeight, 0.1, 100);
    camera.position.z = 4.2;
    cameraRef.current = camera;

    // ── 1. Particle Shell ──────────────────────────────────────────────────
    const icoGeo = new THREE.IcosahedronGeometry(0.85, 64);
    const count = icoGeo.attributes.position.count;

    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      sizes[i] = 0.8 + Math.random() * 1.2;
      phases[i] = Math.random() * Math.PI * 2;
    }
    icoGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    icoGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    const particleUniforms: Record<string, THREE.IUniform> = {
      uTime:        { value: 0 },
      uAudioEnergy: { value: 0 },
      uBass:        { value: 0 },
      uMid:         { value: 0 },
      uTreble:      { value: 0 },
      uMouseX:      { value: 0 },
      uMouseY:      { value: 0 },
    };
    particleUniRef.current = particleUniforms;

    const particleMat = new THREE.ShaderMaterial({
      uniforms: particleUniforms,
      vertexShader: PARTICLE_VERT,
      fragmentShader: PARTICLE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const particleMesh = new THREE.Points(icoGeo, particleMat);
    scene.add(particleMesh);

    // ── 2. Geodesic Wireframe ──────────────────────────────────────────────
    const wireGeo = new THREE.IcosahedronGeometry(0.84, 4);
    const wireEdges = new THREE.EdgesGeometry(wireGeo);
    const wireUniforms: Record<string, THREE.IUniform> = {
      uTime:        { value: 0 },
      uAudioEnergy: { value: 0 },
      uBass:        { value: 0 },
    };
    wireUniRef.current = wireUniforms;
    const wireMat = new THREE.ShaderMaterial({
      uniforms: wireUniforms,
      vertexShader: WIRE_VERT,
      fragmentShader: WIRE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const wireMesh = new THREE.LineSegments(wireEdges, wireMat);
    scene.add(wireMesh);

    // ── 3. Orbit Rings (Saturn-style) ──────────────────────────────────────
    // ringConfigs is referenced in the animation loop below
    const ringConfigs = [
      { radius: 1.35, tilt: 18,  count: 3600, color: new THREE.Color(0.05, 0.88, 0.98), speed: 1.0 },
      { radius: 1.70, tilt: -32, count: 2800, color: new THREE.Color(0.03, 0.60, 0.80), speed: 0.7 },
      { radius: 2.10, tilt: 10,  count: 2000, color: new THREE.Color(0.10, 0.75, 0.90), speed: 1.3 },
    ];

    ringUniRefs.current = [];

    ringConfigs.forEach((cfg, i) => {
      const n = cfg.count;
      const angles   = new Float32Array(n);
      const radii    = new Float32Array(n);
      const noises   = new Float32Array(n);
      const positions = new Float32Array(n * 3);

      for (let j = 0; j < n; j++) {
        const a = (j / n) * Math.PI * 2 + Math.random() * 0.08;
        const r = cfg.radius + (Math.random() - 0.5) * 0.18;
        angles[j] = a;
        radii[j]  = r;
        noises[j] = Math.random();
        positions[j * 3]     = Math.cos(a) * r;
        positions[j * 3 + 1] = (Math.random() - 0.5) * 0.06;
        positions[j * 3 + 2] = Math.sin(a) * r;
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('aAngle',   new THREE.BufferAttribute(angles, 1));
      geo.setAttribute('aRadius',  new THREE.BufferAttribute(radii, 1));
      geo.setAttribute('aNoise',   new THREE.BufferAttribute(noises, 1));

      const uni: Record<string, THREE.IUniform> = {
        uTime:        { value: 0 },
        uScale:       { value: 1.0 },
        uAudioEnergy: { value: 0 },
        uBand:        { value: 0 },
        uColor:       { value: cfg.color },
      };
      ringUniRefs.current.push(uni);

      const mat = new THREE.ShaderMaterial({
        uniforms: uni,
        vertexShader: RING_VERT,
        fragmentShader: RING_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });

      const ring = new THREE.Points(geo, mat);
      // Tilt each ring
      ring.rotation.x = (cfg.tilt * Math.PI) / 180;
      ring.rotation.z = (cfg.tilt * 0.3 * Math.PI) / 180;
      ring.userData.speed = cfg.speed;
      ring.userData.ringIndex = i;
      scene.add(ring);
    });

    // ── 3b. Inner concentric glow rings (JARVIS-style thin lines) ──────────
    const innerRingRadii = [1.08, 1.18, 1.28];
    innerRingRadii.forEach((r, ri) => {
      const n = 512;
      const pts = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        pts[i * 3]     = Math.cos(a) * r;
        pts[i * 3 + 1] = 0;
        pts[i * 3 + 2] = Math.sin(a) * r;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
      const innerRing = new THREE.LineLoop(
        geo,
        new THREE.LineBasicMaterial({
          color: new THREE.Color(0.04, 0.72, 0.85),
          transparent: true,
          opacity: 0.22 - ri * 0.05,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      scene.add(innerRing);
    });

    // ── 4. Outer Halo (JARVIS concentric shell) ────────────────────────────
    const haloCount = 6000;
    const hAngles   = new Float32Array(haloCount);
    const hRadii    = new Float32Array(haloCount);
    const hVerts    = new Float32Array(haloCount);
    const hNoises   = new Float32Array(haloCount);
    const hPositions = new Float32Array(haloCount * 3);

    for (let i = 0; i < haloCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 2.55 + (Math.random() - 0.5) * 0.55;
      const v = (Math.random() - 0.5) * 0.5;
      hAngles[i]  = a;
      hRadii[i]   = r;
      hVerts[i]   = v;
      hNoises[i]  = Math.random();
      hPositions[i * 3]     = Math.cos(a) * r;
      hPositions[i * 3 + 1] = v;
      hPositions[i * 3 + 2] = Math.sin(a) * r;
    }

    const haloGeo = new THREE.BufferGeometry();
    haloGeo.setAttribute('position',    new THREE.BufferAttribute(hPositions, 3));
    haloGeo.setAttribute('aAngle',      new THREE.BufferAttribute(hAngles, 1));
    haloGeo.setAttribute('aRadius',     new THREE.BufferAttribute(hRadii, 1));
    haloGeo.setAttribute('aVertOffset', new THREE.BufferAttribute(hVerts, 1));
    haloGeo.setAttribute('aNoise',      new THREE.BufferAttribute(hNoises, 1));

    const haloUniforms: Record<string, THREE.IUniform> = {
      uTime:        { value: 0 },
      uAudioEnergy: { value: 0 },
      uBass:        { value: 0 },
      uMid:         { value: 0 },
    };
    haloUniRef.current = haloUniforms;

    const haloMat = new THREE.ShaderMaterial({
      uniforms: haloUniforms,
      vertexShader: HALO_VERT,
      fragmentShader: HALO_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const haloMesh = new THREE.Points(haloGeo, haloMat);
    scene.add(haloMesh);

    // ── Mouse interaction ──────────────────────────────────────────────────
    const onMouseDown = (e: MouseEvent) => {
      mouseRef.current.down = true;
      mouseRef.current.lastX = e.clientX;
      mouseRef.current.lastY = e.clientY;
    };
    const onMouseMove = (e: MouseEvent) => {
      if (!mouseRef.current.down) return;
      const dx = e.clientX - mouseRef.current.lastX;
      const dy = e.clientY - mouseRef.current.lastY;
      rotRef.current.vx += dy * 0.003;
      rotRef.current.vy += dx * 0.003;
      mouseRef.current.lastX = e.clientX;
      mouseRef.current.lastY = e.clientY;
    };
    const onMouseUp = () => { mouseRef.current.down = false; };

    const onTouchStart = (e: TouchEvent) => {
      mouseRef.current.down = true;
      mouseRef.current.lastX = e.touches[0].clientX;
      mouseRef.current.lastY = e.touches[0].clientY;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!mouseRef.current.down) return;
      const dx = e.touches[0].clientX - mouseRef.current.lastX;
      const dy = e.touches[0].clientY - mouseRef.current.lastY;
      rotRef.current.vx += dy * 0.003;
      rotRef.current.vy += dx * 0.003;
      mouseRef.current.lastX = e.touches[0].clientX;
      mouseRef.current.lastY = e.touches[0].clientY;
    };
    const onTouchEnd = () => { mouseRef.current.down = false; };

    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    canvas.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd);

    // ── Resize ─────────────────────────────────────────────────────────────
    const onResize = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    window.addEventListener('resize', onResize);

    // ── Render loop ────────────────────────────────────────────────────────
    const noise3D = createNoise3D();

    const animate = () => {
      frameRef.current = requestAnimationFrame(animate);
      const elapsed = clockRef.current.getElapsedTime();

      // Audio analysis
      const analyser = analyserRef.current;
      if (analyser) {
        analyser.getByteFrequencyData(freqDataRef.current);
        const data = freqDataRef.current;
        const len = data.length;

        // Band averages (0-255 normalized to 0-1)
        let bassSum = 0, midSum = 0, trebleSum = 0;
        const bassEnd   = Math.floor(len * 0.08);
        const midEnd    = Math.floor(len * 0.35);
        for (let i = 0; i < bassEnd; i++)   bassSum   += data[i];
        for (let i = bassEnd; i < midEnd; i++) midSum  += data[i];
        for (let i = midEnd; i < len; i++)  trebleSum += data[i];

        const rawBass   = (bassSum   / bassEnd)   / 255;
        const rawMid    = (midSum    / (midEnd - bassEnd)) / 255;
        const rawTreble = (trebleSum / (len - midEnd))     / 255;
        const rawEnergy = (rawBass * 0.5 + rawMid * 0.3 + rawTreble * 0.2);

        // Smooth
        const s = smoothRef.current;
        const lerpFast = 0.25, lerpSlow = 0.08;
        s.bass   = s.bass   + (rawBass   - s.bass)   * lerpFast;
        s.mid    = s.mid    + (rawMid    - s.mid)     * lerpFast;
        s.treble = s.treble + (rawTreble - s.treble)  * lerpFast;
        s.energy = s.energy + (rawEnergy - s.energy)  * lerpSlow;

        audioStateRef.current.energy = s.energy;
        audioStateRef.current.bass   = s.bass;
        audioStateRef.current.mid    = s.mid;
        audioStateRef.current.treble = s.treble;
        audioStateRef.current.frequencyData = data;
      } else {
        // Idle breathing when no audio
        const s = smoothRef.current;
        const idle = Math.sin(elapsed * 0.6) * 0.015 + 0.01;
        s.energy = idle; s.bass = idle * 0.4; s.mid = idle * 0.2; s.treble = idle * 0.1;
        audioStateRef.current.energy = s.energy;
        audioStateRef.current.bass   = s.bass;
        audioStateRef.current.mid    = s.mid;
        audioStateRef.current.treble = s.treble;
      }

      const { energy, bass, mid, treble } = smoothRef.current;

      // Pulse effect
      let pulseBoost = 0;
      if (pulseRef.current.active) {
        pulseRef.current.t += 0.04;
        pulseBoost = Math.sin(pulseRef.current.t * Math.PI) * 0.5;
        if (pulseRef.current.t >= 1) pulseRef.current.active = false;
      }

      // Update particle uniforms
      const pu = particleUniRef.current;
      pu.uTime.value        = elapsed;
      pu.uAudioEnergy.value = energy + pulseBoost;
      pu.uBass.value        = bass;
      pu.uMid.value         = mid;
      pu.uTreble.value      = treble;

      // Update wireframe uniforms
      const wu = wireUniRef.current;
      wu.uTime.value        = elapsed;
      wu.uAudioEnergy.value = energy + pulseBoost;
      wu.uBass.value        = bass;

      // Update ring uniforms
      ringUniRefs.current.forEach((ru, i) => {
        ru.uTime.value        = elapsed;
        ru.uAudioEnergy.value = energy + pulseBoost;
        ru.uBand.value        = i === 0 ? bass : i === 1 ? mid : treble;
        ru.uScale.value       = 1.0 + (energy + pulseBoost) * 0.08;
      });

      // Update halo uniforms
      const hu = haloUniRef.current;
      hu.uTime.value        = elapsed;
      hu.uAudioEnergy.value = energy + pulseBoost;
      hu.uBass.value        = bass;
      hu.uMid.value         = mid;

      // Rotation with inertia
      const rot = rotRef.current;
      if (!mouseRef.current.down) {
        rot.vy += rotSpeedRef.current;
        rot.vx *= 0.94;
        rot.vy *= 0.94;
      } else {
        rot.vx *= 0.85;
        rot.vy *= 0.85;
      }
      rot.x += rot.vx;
      rot.y += rot.vy;

      // Apply rotation to all scene objects
      // Rings keep their own inclination tilt + global rotation
      scene.children.forEach((obj, idx) => {
        if (obj.userData.ringIndex !== undefined) {
          // Preserve ring tilt, add global rotation on top
          const cfg = ringConfigs[obj.userData.ringIndex];
          obj.rotation.x = (cfg.tilt * Math.PI) / 180 + rot.x;
          obj.rotation.y = rot.y;
        } else {
          obj.rotation.x = rot.x;
          obj.rotation.y = rot.y;
        }
      });

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(frameRef.current);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      canvas.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
    };
  }, [canvasRef]);

  return {
    startMic,
    stopMic,
    startFile,
    stopFile,
    setRotationSpeed,
    triggerPulse,
    audioState: audioStateRef,
  } as VisualizerControls;
}
