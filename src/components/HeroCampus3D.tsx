import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createSafeWebGLRenderer, disposeSafeWebGLRenderer } from './three/webglUtils';

function createMarbleTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(0.5, '#1e293b');
  grad.addColorStop(1, '#0c1322');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(212, 175, 55, 0.25)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    ctx.moveTo(0, (i * 31) % size);
    ctx.bezierCurveTo(80, ((i * 53) % size), 170, ((i * 79) % size), size, ((i * 41) % size));
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function HeroCampus3D() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const safe = createSafeWebGLRenderer();
    if (!safe) {
      setWebglFailed(true);
      return;
    }
    const { renderer, isSoftwareGl } = safe;

    const w = Math.max(container.clientWidth, 280);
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
    scene.background = new THREE.Color(0x09111f);
    scene.fog = new THREE.FogExp2(0x09111f, 0.08);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 40);
    camera.position.set(2.3, 1.85, 3.25);

    const controls = new OrbitControls(camera, canvas);
    controls.target.set(0, 0.72, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 2.4;
    controls.maxDistance = 5.4;
    controls.minPolarAngle = 0.35;
    controls.maxPolarAngle = Math.PI / 2 - 0.08;
    controls.autoRotate = !isSoftwareGl;
    controls.autoRotateSpeed = 0.9;

    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.75);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4d6, 2.2);
    keyLight.position.set(3.2, 4.5, 3.0);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -2.8;
    keyLight.shadow.camera.right = 2.8;
    keyLight.shadow.camera.top = 2.8;
    keyLight.shadow.camera.bottom = -2.8;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.4);
    rimLight.position.set(-3.0, 2.2, -2.5);
    scene.add(rimLight);

    const marbleTex = createMarbleTexture(renderer.capabilities.getMaxAnisotropy());
    const goldMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6b422,
      roughness: 0.18,
      metalness: 0.94,
      clearcoat: isSoftwareGl ? 0 : 0.6,
    });
    const whiteCeramicMat = new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      roughness: 0.22,
      metalness: 0.06,
      clearcoat: isSoftwareGl ? 0 : 0.85,
    });
    const obsidianMat = new THREE.MeshStandardMaterial({
      map: marbleTex,
      roughness: 0.35,
      metalness: 0.22,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      roughness: 0.08,
      metalness: 0.05,
      transmission: isSoftwareGl ? 0 : 0.84,
      transparent: true,
      opacity: isSoftwareGl ? 0.55 : 1,
      ior: 1.52,
      thickness: 0.5,
      clearcoat: isSoftwareGl ? 0 : 1,
    });
    const darkEyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.3 });

    const root = new THREE.Group();
    scene.add(root);

    // 1. Layered Architectural Marble & Gold Plinth
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.62, 0.22, 48), obsidianMat);
    plinth.position.y = -0.11;
    plinth.receiveShadow = true;
    root.add(plinth);

    const goldBaseRing = new THREE.Mesh(new THREE.TorusGeometry(1.46, 0.032, 12, 56), goldMat);
    goldBaseRing.rotation.x = Math.PI / 2;
    goldBaseRing.position.y = 0.0;
    root.add(goldBaseRing);

    // 2. Sculpted Multi-Part 3D Golden Owl Mascot (Lathe body + folded wings + ears + eyes + beak + graduation cap)
    const owlGroup = new THREE.Group();
    owlGroup.position.y = 0.05;

    const owlProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.32, 0.0),
      new THREE.Vector2(0.45, 0.22),
      new THREE.Vector2(0.48, 0.54),
      new THREE.Vector2(0.41, 0.82),
      new THREE.Vector2(0.43, 1.02),
      new THREE.Vector2(0.32, 1.18),
      new THREE.Vector2(0.0, 1.22),
    ];
    const owlBody = new THREE.Mesh(new THREE.LatheGeometry(owlProfile, 36), goldMat);
    owlBody.castShadow = true;
    owlGroup.add(owlBody);

    // Belly medallion
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.35, 24, 18), whiteCeramicMat);
    belly.scale.set(0.95, 1.25, 0.5);
    belly.position.set(0, 0.48, 0.28);
    owlGroup.add(belly);

    // Sculpted wings
    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 16), goldMat);
      wing.scale.set(0.42, 1.45, 0.85);
      wing.position.set(side * 0.43, 0.56, 0.02);
      wing.rotation.z = side * -0.18;
      wing.castShadow = true;
      owlGroup.add(wing);

      // Owl ear tufts
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 12), goldMat);
      ear.position.set(side * 0.26, 1.22, 0.04);
      ear.rotation.z = side * -0.4;
      owlGroup.add(ear);

      // Multi-part Eyes
      const eyeRim = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.024, 10, 24), goldMat);
      eyeRim.position.set(side * 0.16, 0.94, 0.36);
      owlGroup.add(eyeRim);

      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 14), whiteCeramicMat);
      sclera.scale.set(1, 1, 0.45);
      sclera.position.set(side * 0.16, 0.94, 0.35);
      owlGroup.add(sclera);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.058, 14, 12), darkEyeMat);
      pupil.position.set(side * 0.16, 0.94, 0.39);
      owlGroup.add(pupil);
    });

    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.18, 12), goldMat);
    beak.rotation.x = Math.PI * 0.65;
    beak.position.set(0, 0.82, 0.43);
    owlGroup.add(beak);

    // Scholarly Mortarboard Cap on Owl
    const capBoard = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.045, 0.68), obsidianMat);
    capBoard.position.set(0, 1.26, 0.0);
    capBoard.rotation.y = Math.PI / 4;
    capBoard.castShadow = true;
    owlGroup.add(capBoard);
    const capButton = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 12), goldMat);
    capButton.position.set(0, 1.3, 0);
    owlGroup.add(capButton);

    root.add(owlGroup);

    // 3. Orbiting Brass Astrolabe Ring & Floating Glass Academic Modules
    const orbitRing = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.022, 12, 64), goldMat);
    orbitRing.position.y = 0.72;
    orbitRing.rotation.x = 1.18;
    orbitRing.rotation.y = 0.35;
    root.add(orbitRing);

    const floatingCards: THREE.Group[] = [];
    const cardSpecs = [
      { pos: [-1.08, 0.78, 0.42] as [number, number, number], color: 0x38bdf8 },
      { pos: [1.05, 0.92, -0.32] as [number, number, number], color: 0x10b981 },
      { pos: [0.85, 0.48, 0.82] as [number, number, number], color: 0xf59e0b },
    ];
    cardSpecs.forEach((spec, idx) => {
      const cg = new THREE.Group();
      cg.position.set(...spec.pos);
      const slab = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.54, 0.055), glassMat);
      slab.castShadow = true;
      cg.add(slab);
      const badge = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 14, 14),
        new THREE.MeshStandardMaterial({ color: spec.color, emissive: spec.color, emissiveIntensity: 0.45 })
      );
      badge.position.set(0, 0.14, 0.045);
      cg.add(badge);
      cg.userData.baseY = spec.pos[1];
      cg.userData.phase = idx * 2.1;
      root.add(cg);
      floatingCards.push(cg);
    });

    // 4. Instanced Ambient Golden Particles
    const starCount = 48;
    const starGeo = new THREE.OctahedronGeometry(0.025, 0);
    const starMesh = new THREE.InstancedMesh(starGeo, goldMat, starCount);
    starMesh.frustumCulled = false;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < starCount; i++) {
      const a = (i / starCount) * Math.PI * 2;
      const r = 1.25 + (i % 5) * 0.25;
      dummy.position.set(Math.cos(a) * r, 0.25 + (i % 7) * 0.24, Math.sin(a) * r);
      dummy.scale.setScalar(0.6 + (i % 3) * 0.4);
      dummy.updateMatrix();
      starMesh.setMatrixAt(i, dummy.matrix);
    }
    starMesh.instanceMatrix.needsUpdate = true;
    root.add(starMesh);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const nw = Math.max(entry.contentRect.width, 260);
      const nh = Math.max(entry.contentRect.height, 240);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    resizeObserver.observe(container);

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
      const t = clock.getElapsedTime();
      owlGroup.position.y = 0.05 + Math.sin(t * 1.4) * 0.03;
      orbitRing.rotation.z = t * 0.35;
      floatingCards.forEach((cg) => {
        const baseY = Number(cg.userData.baseY || 0.7);
        const phase = Number(cg.userData.phase || 0);
        cg.position.y = baseY + Math.sin(t * 1.8 + phase) * 0.08;
        cg.lookAt(0, cg.position.y, 0);
      });
      starMesh.rotation.y = t * 0.08;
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
      marbleTex.dispose();
      envRT.dispose();
      goldMat.dispose();
      whiteCeramicMat.dispose();
      obsidianMat.dispose();
      glassMat.dispose();
      darkEyeMat.dispose();
      disposeSafeWebGLRenderer(renderer);
    };
  }, []);

  return (
    <div className="relative w-full h-full min-h-[320px] rounded-[32px] overflow-hidden bg-[#09111f] border border-white/15 shadow-2xl select-none">
      {!webglFailed ? (
        <div
          ref={mountRef}
          className="w-full h-full cursor-grab active:cursor-grabbing"
          aria-label="open 3D Talaba Ekotizimi Sahnasi"
        />
      ) : (
        <HeroCampus2DFallback />
      )}

      {/* Clean Minimal Top-Left & Bottom Typography Overlays (no backdrop-filter over WebGL) */}
      <div className="pointer-events-none absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2">
        <span className="px-3 py-1 rounded-xl bg-slate-950/78 border border-white/10 text-[11px] font-semibold text-amber-300">
          360° Haqiqiy 3D Muhit
        </span>
        <span className="px-3 py-1 rounded-xl bg-slate-950/78 border border-white/10 text-[11px] font-mono text-sky-300">
          Sichqoncha bilan aylantiring
        </span>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-transparent p-5 text-white">
        <p className="text-[11px] font-mono text-sky-300">
          open · 3D Campus · Sinxronlangan Ekotizim
        </p>
        <p className="text-base sm:text-lg font-bold mt-0.5 leading-snug">
          Aqlli Jadval, 3D Boyqush va 24/7 Telegram Bot
        </p>
      </div>
    </div>
  );
}

function HeroCampus2DFallback() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let disposed = false;
    const startTime = performance.now();

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(parent.clientWidth, 280);
      const h = Math.max(parent.clientHeight, 260);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const stars = Array.from({ length: 42 }, (_, i) => ({
      angle: (i * 2.39996) % (Math.PI * 2),
      dist: 0.22 + ((i * 37) % 100) / 145,
      size: 1 + (i % 3) * 0.65,
      phase: i * 0.9,
    }));

    const nodes = [
      { label: 'Jadval', color: '#38bdf8' },
      { label: '24/7 Bot', color: '#34d399' },
      { label: 'Viktorina', color: '#fbbf24' },
      { label: 'Oshxona', color: '#fb7185' },
    ];

    const draw = (now: number) => {
      if (disposed) return;
      const t = (now - startTime) * 0.001;
      const w = canvas.clientWidth || 320;
      const h = canvas.clientHeight || 320;
      const cx = w / 2;
      const cy = h * 0.46;
      const baseR = Math.min(w, h) * 0.3;

      const bg = ctx.createRadialGradient(cx, cy - baseR * 0.2, 16, cx, cy, Math.max(w, h) * 0.72);
      bg.addColorStop(0, '#1e293b');
      bg.addColorStop(0.55, '#0f172a');
      bg.addColorStop(1, '#060b16');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle drifting stars
      for (const s of stars) {
        const sx = cx + Math.cos(s.angle + t * 0.08) * s.dist * w * 0.72;
        const sy = cy + Math.sin(s.angle + t * 0.06) * s.dist * h * 0.62;
        const alpha = 0.28 + 0.35 * Math.sin(t * 1.6 + s.phase);
        ctx.fillStyle = `rgba(226, 232, 240, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // Tilted glowing golden orbital rings
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.22);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, baseR * 1.18, baseR * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, baseR * 0.9, baseR * 0.32, Math.sin(t * 0.25) * 0.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Golden owl plinth / pedestal
      const floatY = Math.sin(t * 1.7) * 6;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy + baseR * 0.46, baseR * 0.56, baseR * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Stylized floating golden medallion + owl silhouette
      ctx.save();
      ctx.translate(cx, cy - baseR * 0.06 + floatY);
      const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, baseR * 0.58);
      glow.addColorStop(0, 'rgba(251, 191, 36, 0.42)');
      glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, baseR * 0.58, 0, Math.PI * 2);
      ctx.fill();

      const bodyGrad = ctx.createLinearGradient(-baseR * 0.28, -baseR * 0.34, baseR * 0.28, baseR * 0.34);
      bodyGrad.addColorStop(0, '#fef08a');
      bodyGrad.addColorStop(0.5, '#f59e0b');
      bodyGrad.addColorStop(1, '#b45309');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.ellipse(0, 8, baseR * 0.28, baseR * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();

      // Owl ear tufts
      ctx.beginPath();
      ctx.moveTo(-baseR * 0.2, -baseR * 0.18);
      ctx.lineTo(-baseR * 0.24, -baseR * 0.36);
      ctx.lineTo(-baseR * 0.07, -baseR * 0.24);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(baseR * 0.2, -baseR * 0.18);
      ctx.lineTo(baseR * 0.24, -baseR * 0.36);
      ctx.lineTo(baseR * 0.07, -baseR * 0.24);
      ctx.closePath();
      ctx.fill();

      // Eyes
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-baseR * 0.1, -baseR * 0.04, baseR * 0.075, 0, Math.PI * 2);
      ctx.arc(baseR * 0.1, -baseR * 0.04, baseR * 0.075, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-baseR * 0.1, -baseR * 0.04, baseR * 0.036, 0, Math.PI * 2);
      ctx.arc(baseR * 0.1, -baseR * 0.04, baseR * 0.036, 0, Math.PI * 2);
      ctx.fill();

      // Beak
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.moveTo(0, baseR * 0.02);
      ctx.lineTo(-baseR * 0.045, baseR * 0.09);
      ctx.lineTo(baseR * 0.045, baseR * 0.09);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Orbiting ecosystem chips
      nodes.forEach((node, idx) => {
        const a = t * 0.52 + (idx * Math.PI * 2) / nodes.length;
        const nx = cx + Math.cos(a) * baseR * 1.12;
        const ny = cy + Math.sin(a) * baseR * 0.4 - 4;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.strokeStyle = node.color;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(nx - 34, ny - 12, 68, 24, 10);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 10.5px Plus Jakarta Sans, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(node.label, nx, ny + 0.5);
      });

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full block"
      aria-label="open Animatsiyali Campus Sahnasi"
    />
  );
}
