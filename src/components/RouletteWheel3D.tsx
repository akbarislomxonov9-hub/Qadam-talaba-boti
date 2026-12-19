import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createSafeWebGLRenderer, disposeSafeWebGLRenderer } from './three/webglUtils';

export interface RouletteSpinRequest {
  id: number;
  targetDegrees: number;
  durationSec: number;
}

interface RouletteWheel3DProps {
  names: string[];
  spinRequest: RouletteSpinRequest | null;
  spinning: boolean;
  onSpinComplete?: () => void;
  subtitleLabel?: string;
}

const SLICE_PALETTE = [
  '#2563eb',
  '#10b981',
  '#f59e0b',
  '#8b5cf6',
  '#ec4899',
  '#06b6d4',
  '#ef4444',
  '#84cc16',
];

const _vec3 = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();

function playMechanicalPegTick(audioCtxRef: { current: AudioContext | null }, velocityFactor: number) {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new Ctx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = 580 + Math.min(480, velocityFactor * 140);
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.032);
    gain.gain.setValueAtTime(Math.min(0.08, 0.025 + velocityFactor * 0.015), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.038);
  } catch {
    // Ignore autoplay audio restrictions silently
  }
}

function createWheelFaceTexture(names: string[], anisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.48;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, size, size);

  const count = Math.max(2, names.length);
  const segRad = (Math.PI * 2) / count;

  for (let i = 0; i < count; i++) {
    const startAngle = -Math.PI / 2 + i * segRad;
    const endAngle = startAngle + segRad;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius, startAngle, endAngle);
    ctx.closePath();

    const baseColor = SLICE_PALETTE[i % SLICE_PALETTE.length];
    const grad = ctx.createRadialGradient(cx, cy, 40, cx, cy, radius);
    grad.addColorStop(0, baseColor);
    grad.addColorStop(1, baseColor);
    ctx.fillStyle = grad;
    ctx.fill();

    // Subtle glossy radial bevel inside each wedge
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.12)';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius * 0.94, startAngle, endAngle);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.52)';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Label text radially outward (fits longer condition labels cleanly)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(startAngle + segRad / 2);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    const rawLabel = names[i] || `Variant ${i + 1}`;
    const label = rawLabel.length > 18 ? `${rawLabel.slice(0, 17)}…` : rawLabel;
    const fontSize = count > 8 ? 24 : label.length > 13 ? 26 : 32;
    ctx.font = `bold ${fontSize}px Plus Jakarta Sans, sans-serif`;
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 7;
    ctx.fillText(label, radius - 46, fontSize * 0.34);
    ctx.restore();
  }

  // Concentric inner gold ring decoration
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.24, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function RouletteWheel3D({
  names,
  spinRequest,
  spinning,
  onSpinComplete,
  subtitleLabel = '3D Omad Barabani',
}: RouletteWheel3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const stateRef = useRef({
    names,
    spinRequest,
    spinning,
    onSpinComplete,
  });
  stateRef.current = { names, spinRequest, spinning, onSpinComplete };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const safe = createSafeWebGLRenderer();
    if (!safe) {
      setWebglFailed(true);
      return;
    }
    const { renderer, isSoftwareGl } = safe;

    const w = Math.max(container.clientWidth, 260);
    const h = Math.max(container.clientHeight, 260);
    renderer.setSize(w, h);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(canvas);

    const onLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    const onRestored = () => setWebglFailed(false);
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1220);
    scene.fog = new THREE.FogExp2(0x0b1220, 0.068);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    const defaultCamPos = new THREE.Vector3(0.28, 1.38, 3.68);
    const defaultTarget = new THREE.Vector3(0, 1.26, 0);

    const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 32);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, canvas);
    controls.target.copy(defaultTarget);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 2.3;
    controls.maxDistance = 5.4;
    controls.minPolarAngle = 0.42;
    controls.maxPolarAngle = Math.PI / 2 + 0.08;

    let userInteractedCamera = false;
    controls.addEventListener('start', () => {
      userInteractedCamera = true;
    });

    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.85);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff5e4, 2.25);
    key.position.set(2.5, 4.4, 3.6);
    key.castShadow = !isSoftwareGl;
    key.shadow.bias = -0.0005;
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x38bdf8, 1.2);
    rim.position.set(-2.8, 2.2, -2.5);
    scene.add(rim);

    const topSpot = new THREE.PointLight(0xfde047, 1.1, 5.5, 1.8);
    topSpot.position.set(0, 2.9, 1.4);
    scene.add(topSpot);

    const brassMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6b422,
      roughness: 0.2,
      metalness: 0.94,
      clearcoat: isSoftwareGl ? 0 : 0.65,
    });
    const darkWalnutMat = new THREE.MeshStandardMaterial({
      color: 0x3b2213,
      roughness: 0.52,
      metalness: 0.08,
    });
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x121b2d,
      roughness: 0.72,
      metalness: 0.14,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.18,
      metalness: 0.95,
    });
    const redClapperMat = new THREE.MeshPhysicalMaterial({
      color: 0xf43f5e,
      roughness: 0.24,
      metalness: 0.22,
      clearcoat: isSoftwareGl ? 0 : 0.8,
    });
    const bulbOnMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const confettiMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.3,
      metalness: 0.45,
    });

    // Studio Podium Floor Disc
    const floorDisc = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.06, 48), floorMat);
    floorDisc.position.y = -0.03;
    floorDisc.receiveShadow = true;
    scene.add(floorDisc);

    // Stand Pedestal (grounded at y = 0)
    const standGroup = new THREE.Group();
    const basePlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.98, 1.12, 0.14, 40),
      darkWalnutMat
    );
    basePlate.position.y = 0.07;
    basePlate.receiveShadow = true;
    standGroup.add(basePlate);

    const baseTrim = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.025, 10, 44), brassMat);
    baseTrim.rotation.x = Math.PI / 2;
    baseTrim.position.y = 0.14;
    standGroup.add(baseTrim);

    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 1.28, 24), brassMat);
    pillar.position.set(0, 0.72, -0.19);
    pillar.castShadow = true;
    standGroup.add(pillar);

    const axleHub = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.22, 24), brassMat);
    axleHub.rotation.x = Math.PI / 2;
    axleHub.position.set(0, 1.32, -0.08);
    standGroup.add(axleHub);
    scene.add(standGroup);

    // Rotating Wheel Drum Assembly
    const wheelPivot = new THREE.Group();
    wheelPivot.position.set(0, 1.32, 0.04);
    scene.add(wheelPivot);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    let activeTex = createWheelFaceTexture(names, maxAniso);
    const faceMat = new THREE.MeshStandardMaterial({
      map: activeTex,
      roughness: 0.32,
      metalness: 0.08,
    });

    const wheelDisk = new THREE.Mesh(new THREE.CylinderGeometry(1.13, 1.13, 0.15, 56), [
      brassMat,
      faceMat,
      darkWalnutMat,
    ]);
    wheelDisk.rotation.x = Math.PI / 2;
    wheelDisk.castShadow = true;
    wheelPivot.add(wheelDisk);

    // Outer Brass Bezel Torus
    const outerRim = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.062, 16, 64), brassMat);
    outerRim.position.z = 0.025;
    wheelPivot.add(outerRim);

    // Marquee Bezel Bulbs around the rim (InstancedMesh)
    const bulbCount = 24;
    const bulbGeo = new THREE.SphereGeometry(0.025, 10, 8);
    const bulbMesh = new THREE.InstancedMesh(bulbGeo, bulbOnMat, bulbCount);
    bulbMesh.frustumCulled = false;
    for (let i = 0; i < bulbCount; i++) {
      const a = (i / bulbCount) * Math.PI * 2;
      _vec3.set(Math.sin(a) * 1.15, Math.cos(a) * 1.15, 0.082);
      _quat.identity();
      _scale.setScalar(1);
      _mat4.compose(_vec3, _quat, _scale);
      bulbMesh.setMatrixAt(i, _mat4);
      bulbMesh.setColorAt(i, new THREE.Color(i % 2 === 0 ? 0xfef08a : 0xf59e0b));
    }
    bulbMesh.instanceMatrix.needsUpdate = true;
    if (bulbMesh.instanceColor) bulbMesh.instanceColor.needsUpdate = true;
    wheelPivot.add(bulbMesh);

    // Multi-layered Center Hub Cap & Gem Finial
    const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.18, 32), brassMat);
    hubCap.rotation.x = Math.PI / 2;
    hubCap.position.z = 0.09;
    wheelPivot.add(hubCap);

    const hubMedallion = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.21, 24), redClapperMat);
    hubMedallion.rotation.x = Math.PI / 2;
    hubMedallion.position.z = 0.095;
    wheelPivot.add(hubMedallion);

    // Steel Divider Pegs around rim (InstancedMesh)
    const maxPegs = 24;
    const pegGeo = new THREE.CylinderGeometry(0.023, 0.026, 0.13, 12);
    pegGeo.rotateX(Math.PI / 2);
    const pegMesh = new THREE.InstancedMesh(pegGeo, steelMat, maxPegs);
    pegMesh.frustumCulled = false;
    wheelPivot.add(pegMesh);

    const updatePegs = (count: number) => {
      const n = Math.max(2, Math.min(maxPegs, count));
      for (let i = 0; i < maxPegs; i++) {
        if (i < n) {
          const a = (i / n) * Math.PI * 2;
          _vec3.set(Math.sin(a) * 1.07, Math.cos(a) * 1.07, 0.095);
          _scale.setScalar(1);
        } else {
          _vec3.set(0, 0, -5);
          _scale.setScalar(0.0001);
        }
        _quat.identity();
        _mat4.compose(_vec3, _quat, _scale);
        pegMesh.setMatrixAt(i, _mat4);
      }
      pegMesh.instanceMatrix.needsUpdate = true;
    };
    updatePegs(names.length);

    // Top Spring-Loaded Clapper Pointer (mounts on stand top)
    const clapperBracket = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.14, 18), brassMat);
    clapperBracket.rotation.x = Math.PI / 2;
    clapperBracket.position.set(0, 2.54, 0.11);
    scene.add(clapperBracket);

    const clapperPivot = new THREE.Group();
    clapperPivot.position.set(0, 2.54, 0.15);
    const clapperBlade = new THREE.Mesh(new THREE.ConeGeometry(0.115, 0.31, 14), redClapperMat);
    clapperBlade.rotation.z = Math.PI;
    clapperBlade.position.y = -0.13;
    clapperPivot.add(clapperBlade);
    scene.add(clapperPivot);

    // Celebration 3D Confetti Burst Particles (InstancedMesh)
    const confettiCount = 38;
    const confettiGeo = new THREE.OctahedronGeometry(0.038, 0);
    const confettiMesh = new THREE.InstancedMesh(confettiGeo, confettiMat, confettiCount);
    confettiMesh.frustumCulled = false;
    confettiMesh.visible = false;
    scene.add(confettiMesh);

    const confettiColors = [0xfacc15, 0x38bdf8, 0x34d399, 0xf472b6, 0xf97316];
    const confettiState = Array.from({ length: confettiCount }, (_, i) => {
      confettiMesh.setColorAt(i, new THREE.Color(confettiColors[i % confettiColors.length]));
      return {
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rotSpeed: (Math.random() - 0.5) * 9,
      };
    });
    if (confettiMesh.instanceColor) confettiMesh.instanceColor.needsUpdate = true;

    let confettiLife = 0;
    const triggerConfettiBurst = () => {
      confettiLife = 1.65;
      confettiMesh.visible = true;
      confettiState.forEach((p, idx) => {
        const a = (idx / confettiCount) * Math.PI * 2 + Math.random() * 0.25;
        const speed = 1.4 + Math.random() * 1.9;
        p.pos.set(0, 1.38, 0.24);
        p.vel.set(Math.cos(a) * speed, 1.1 + Math.random() * 1.8, 0.45 + Math.random() * 0.9);
      });
    };

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const nw = Math.max(entry.contentRect.width, 240);
      const nh = Math.max(entry.contentRect.height, 240);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    resizeObserver.observe(container);

    let lastNamesKey = names.join('|');
    let currentRotRad = 0;
    let lastSpinId = 0;
    let activeSpinStartTime = 0;
    let activeSpinStartRad = 0;
    let activeSpinEndRad = 0;
    let activeSpinDuration = 4.6;
    let spinInProgress = false;
    let lastPegIndex = 0;
    let clapperAngle = 0;
    let clapperVel = 0;

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
        else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;
      const st = stateRef.current;

      // Update wheel texture & peg count cleanly when participant/condition list changes
      const namesKey = st.names.join('|');
      if (namesKey !== lastNamesKey) {
        lastNamesKey = namesKey;
        const nextTex = createWheelFaceTexture(st.names, maxAniso);
        faceMat.map = nextTex;
        faceMat.needsUpdate = true;
        activeTex.dispose();
        activeTex = nextTex;
        updatePegs(st.names.length);
      }

      // Start new physics deceleration curve when spinRequest ID increments
      if (st.spinRequest && st.spinRequest.id !== lastSpinId) {
        lastSpinId = st.spinRequest.id;
        activeSpinStartTime = elapsed;
        activeSpinStartRad = currentRotRad;
        activeSpinEndRad = -THREE.MathUtils.degToRad(st.spinRequest.targetDegrees);
        activeSpinDuration = Math.max(2.6, st.spinRequest.durationSec);
        spinInProgress = true;
        userInteractedCamera = false;
      }

      let angularVelocity = 0;
      let spinNormProgress = 0;

      if (spinInProgress) {
        const rawT = (elapsed - activeSpinStartTime) / activeSpinDuration;
        if (rawT >= 1) {
          currentRotRad = activeSpinEndRad;
          spinInProgress = false;
          spinNormProgress = 1;
          triggerConfettiBurst();
          st.onSpinComplete?.();
        } else {
          spinNormProgress = rawT;
          // True quartic ease-out momentum deceleration: fast launch, gradual slow creep before stop
          const easeOut = 1 - Math.pow(1 - rawT, 4.25);
          const nextRot = THREE.MathUtils.lerp(activeSpinStartRad, activeSpinEndRad, easeOut);
          angularVelocity = Math.abs(nextRot - currentRotRad) / Math.max(delta, 0.001);
          currentRotRad = nextRot;
        }
      } else {
        // Gentle idle showroom micro-sway when stopped
        wheelPivot.rotation.y = Math.sin(elapsed * 0.7) * 0.025;
      }

      wheelPivot.rotation.z = currentRotRad;
      if (spinInProgress) {
        wheelPivot.rotation.y = Math.sin(elapsed * 2.2) * 0.04 * (1 - spinNormProgress);
      }

      // Peg-on-clapper collision physics
      const segCount = Math.max(2, st.names.length);
      const segRad = (Math.PI * 2) / segCount;
      const curPegIndex = Math.floor((Math.abs(currentRotRad) + 0.01) / segRad);
      if (curPegIndex !== lastPegIndex && spinInProgress) {
        lastPegIndex = curPegIndex;
        clapperVel = -Math.min(18, 7.5 + angularVelocity * 0.75);
        playMechanicalPegTick(audioCtxRef, angularVelocity);
      }

      // Second-order spring return for top red clapper
      const springForce = -220 * clapperAngle;
      const dampingForce = -17 * clapperVel;
      clapperVel += (springForce + dampingForce) * delta;
      clapperAngle += clapperVel * delta;
      clapperPivot.rotation.z = THREE.MathUtils.clamp(clapperAngle, -0.68, 0.42);

      // Chasing bezel lights during spin + celebratory glow on finish
      for (let i = 0; i < bulbCount; i++) {
        const chase = spinInProgress
          ? Math.sin(elapsed * 18 - i * 0.55) > 0
          : Math.sin(elapsed * 3.5 + i * 0.6) > 0.2;
        bulbMesh.setColorAt(
          i,
          new THREE.Color(chase ? 0xfef08a : spinInProgress ? 0xf97316 : 0xb45309)
        );
      }
      if (bulbMesh.instanceColor) bulbMesh.instanceColor.needsUpdate = true;

      // Subtle cinematic camera zoom toward top clapper as wheel slows down
      if (!userInteractedCamera && !isSoftwareGl) {
        if (spinInProgress && spinNormProgress > 0.52) {
          const suspenseBlend = Math.sin(((spinNormProgress - 0.52) / 0.48) * Math.PI);
          _vec3.set(
            THREE.MathUtils.lerp(defaultCamPos.x, 0.14, suspenseBlend * 0.7),
            THREE.MathUtils.lerp(defaultCamPos.y, 1.88, suspenseBlend * 0.7),
            THREE.MathUtils.lerp(defaultCamPos.z, 2.95, suspenseBlend * 0.7)
          );
          camera.position.lerp(_vec3, delta * 3.2);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, 1.56, 3.2, delta);
        } else {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, defaultCamPos.x, 3, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, defaultCamPos.y, 3, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, defaultCamPos.z, 3, delta);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, defaultTarget.y, 3, delta);
        }
      }

      // 3D Confetti Celebration Particle Physics
      if (confettiLife > 0) {
        confettiLife -= delta;
        const fadeScale = Math.max(0.001, Math.min(1, confettiLife / 0.5));
        for (let i = 0; i < confettiCount; i++) {
          const p = confettiState[i];
          p.vel.y -= 4.2 * delta;
          p.pos.addScaledVector(p.vel, delta);
          _quat.setFromEuler(
            new THREE.Euler(elapsed * p.rotSpeed, elapsed * p.rotSpeed * 0.7, i)
          );
          _scale.setScalar(fadeScale);
          _mat4.compose(p.pos, _quat, _scale);
          confettiMesh.setMatrixAt(i, _mat4);
        }
        confettiMesh.instanceMatrix.needsUpdate = true;
        if (confettiLife <= 0) confettiMesh.visible = false;
      }

      controls.update();
      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      controls.dispose();
      activeTex.dispose();
      envRT.dispose();
      brassMat.dispose();
      darkWalnutMat.dispose();
      floorMat.dispose();
      steelMat.dispose();
      redClapperMat.dispose();
      bulbOnMat.dispose();
      confettiMat.dispose();
      faceMat.dispose();
      confettiGeo.dispose();
      bulbGeo.dispose();
      pegGeo.dispose();
      disposeSafeWebGLRenderer(renderer);
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close().catch(() => undefined);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-80 sm:h-96 rounded-3xl overflow-hidden bg-[#0b1220] border border-white/15 shadow-xl select-none">
      {!webglFailed ? (
        <div
          ref={mountRef}
          className="w-full h-full cursor-grab active:cursor-grabbing"
          aria-label="3D Omad Ruletkasi"
        />
      ) : (
        <RouletteWheel2DFallback
          names={names}
          spinRequest={spinRequest}
          spinning={spinning}
          onSpinComplete={onSpinComplete}
          audioCtxRef={audioCtxRef}
        />
      )}
      <span className="pointer-events-none absolute top-2.5 left-3 px-2.5 py-1 rounded-lg bg-slate-950/80 text-[11px] font-semibold text-amber-300 border border-white/10">
        {subtitleLabel}
      </span>
      <span className="pointer-events-none absolute bottom-2.5 right-3 px-2.5 py-1 rounded-lg bg-slate-950/75 text-[10px] font-medium text-slate-300">
        {webglFailed ? 'Silliq aylantirish · Astalashib to‘xtaydi' : '360° aylantiring · Astalashib to‘xtaydi'}
      </span>
    </div>
  );
}

interface RouletteWheel2DFallbackProps {
  names: string[];
  spinRequest: RouletteSpinRequest | null;
  spinning: boolean;
  onSpinComplete?: () => void;
  audioCtxRef: { current: AudioContext | null };
}

function RouletteWheel2DFallback({
  names,
  spinRequest,
  spinning,
  onSpinComplete,
  audioCtxRef,
}: RouletteWheel2DFallbackProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({ names, spinRequest, spinning, onSpinComplete });
  stateRef.current = { names, spinRequest, spinning, onSpinComplete };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let disposed = false;
    let wheelAngle = 0;
    let spinActive = false;
    let spinStart = 0;
    let spinDuration = 5.2;
    let startAngle = 0;
    let targetAngle = 0;
    let lastHandledSpinId = -1;
    let lastPegIndex = -1;
    let clapperDeflect = 0;
    let prevTime = performance.now();

    const confetti = Array.from({ length: 36 }, (_, i) => ({
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      color: SLICE_PALETTE[i % SLICE_PALETTE.length],
    }));

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(parent.clientWidth, 260);
      const h = Math.max(parent.clientHeight, 260);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const draw = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) * 0.001));
      prevTime = now;
      const t = now * 0.001;

      const cur = stateRef.current;
      const safeNames = cur.names.length >= 2 ? cur.names : ['Variant 1', 'Variant 2'];
      const count = safeNames.length;
      const segRad = (Math.PI * 2) / count;

      if (cur.spinRequest && cur.spinRequest.id !== lastHandledSpinId) {
        lastHandledSpinId = cur.spinRequest.id;
        startAngle = wheelAngle;
        const deltaRad = (cur.spinRequest.targetDegrees * Math.PI) / 180;
        targetAngle = startAngle + deltaRad;
        spinStart = now;
        spinDuration = Math.max(1.5, cur.spinRequest.durationSec || 5.4);
        spinActive = true;
      }

      if (spinActive) {
        const elapsed = (now - spinStart) * 0.001;
        const progress = Math.min(1, elapsed / spinDuration);
        const eased = 1 - Math.pow(1 - progress, 4);
        wheelAngle = startAngle + (targetAngle - startAngle) * eased;

        const norm = (((-wheelAngle) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const pegIdx = Math.floor(norm / segRad) % count;
        if (pegIdx !== lastPegIndex && progress < 0.995) {
          lastPegIndex = pegIdx;
          clapperDeflect = 0.55;
          playMechanicalPegTick(audioCtxRef, (1 - progress) * 2.5);
        }

        if (progress >= 1) {
          spinActive = false;
          wheelAngle = targetAngle;
          const w = canvas.clientWidth || 320;
          const h = canvas.clientHeight || 320;
          for (const c of confetti) {
            c.x = w / 2;
            c.y = h / 2 - 20;
            const a = Math.random() * Math.PI * 2;
            const sp = 90 + Math.random() * 190;
            c.vx = Math.cos(a) * sp;
            c.vy = Math.sin(a) * sp - 120;
            c.life = 1.6 + Math.random() * 0.6;
          }
          cur.onSpinComplete?.();
        }
      } else {
        wheelAngle += dt * 0.12;
      }

      clapperDeflect *= Math.exp(-16 * dt);

      const w = canvas.clientWidth || 320;
      const h = canvas.clientHeight || 320;
      const cx = w / 2;
      const cy = h / 2 + 8;
      const r = Math.min(w, h) * 0.41;

      const bg = ctx.createRadialGradient(cx, cy, 12, cx, cy, Math.max(w, h) * 0.68);
      bg.addColorStop(0, '#1e293b');
      bg.addColorStop(1, '#09101d');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Outer brass bezel ring
      ctx.beginPath();
      ctx.arc(cx, cy, r + 14, 0, Math.PI * 2);
      ctx.fillStyle = '#78350f';
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#f59e0b';
      ctx.stroke();

      // Marquee chasing lights
      const bulbCount = 16;
      for (let i = 0; i < bulbCount; i++) {
        const a = (i * Math.PI * 2) / bulbCount;
        const bx = cx + Math.cos(a) * (r + 14);
        const by = cy + Math.sin(a) * (r + 14);
        const chase = Math.floor(t * (spinActive ? 14 : 4)) % bulbCount;
        const lit = i % 2 === chase % 2 || i === chase;
        ctx.beginPath();
        ctx.arc(bx, by, lit ? 4.2 : 3.2, 0, Math.PI * 2);
        ctx.fillStyle = lit ? '#fef08a' : '#451a03';
        ctx.fill();
      }

      // Rotating slices
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(wheelAngle);

      for (let i = 0; i < count; i++) {
        const sA = -Math.PI / 2 + i * segRad;
        const eA = sA + segRad;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, r, sA, eA);
        ctx.closePath();
        ctx.fillStyle = SLICE_PALETTE[i % SLICE_PALETTE.length];
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.stroke();

        ctx.save();
        ctx.rotate(sA + segRad / 2);
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        const raw = safeNames[i] || `Variant ${i + 1}`;
        const label = raw.length > 15 ? `${raw.slice(0, 14)}…` : raw;
        ctx.font = `bold ${count > 8 ? 10 : 12}px Plus Jakarta Sans, sans-serif`;
        ctx.fillText(label, r - 14, 0);
        ctx.restore();

        // Brass peg dot
        const px = Math.cos(sA) * (r - 2);
        const py = Math.sin(sA) * (r - 2);
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = '#fde047';
        ctx.fill();
      }
      ctx.restore();

      // Center golden medallion
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.18, 0, Math.PI * 2);
      ctx.fillStyle = '#f59e0b';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#fef3c7';
      ctx.stroke();

      // Top red spring clapper
      ctx.save();
      ctx.translate(cx, cy - r - 14);
      ctx.rotate(-clapperDeflect);
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#fee2e2';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 26);
      ctx.lineTo(-10, -4);
      ctx.lineTo(10, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Confetti burst
      for (const c of confetti) {
        if (c.life <= 0) continue;
        c.life -= dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.vy += 320 * dt;
        ctx.globalAlpha = Math.max(0, Math.min(1, c.life));
        ctx.fillStyle = c.color;
        ctx.fillRect(c.x - 4, c.y - 3, 8, 6);
      }
      ctx.globalAlpha = 1;

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [audioCtxRef]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full block"
      aria-label="Animatsiyali Omad Ruletkasi"
    />
  );
}
