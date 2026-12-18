import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  Flame,
  RotateCw,
  Send,
  ShoppingBag,
  Sparkles,
  Utensils,
} from 'lucide-react';
import {
  buildIngredient3DMesh,
  buildPlatedDishSculpture,
  buildRawIngredientProp3D,
  createCookingVessel,
  createKitchenMaterials,
  createKitchenRangeRig,
  createMarketShelfRig,
  type KitchenMaterialLibrary,
} from './three/kitchenModels';

export type CookingCameraPreset = 'hero' | 'market' | 'chop' | 'top' | 'flame' | 'plate';

export interface CookingIngredientItem {
  id: string;
  label: string;
  emoji: string;
  color: string;
  priceUzs: number;
  choppable?: boolean;
}

interface CookingStudio3DProps {
  mealKey: string;
  mealName: string;
  mealSubtitle: string;
  priceUzs: number;
  remainingBudgetUzs: number;
  prepMinutes: number;
  calories: number;
  ingredients: CookingIngredientItem[];
  boughtIngredients: string[];
  choppedIngredients: string[];
  addedIngredients: string[];
  activeBoardIngId: string | null;
  heatLevel: 0 | 1 | 2 | 3;
  cookingProgress: number;
  stirTriggerCount: number;
  chopTriggerCount: number;
  servedDishName: string | null;
  sendingRecipe: boolean;
  requestedCameraPreset?: { preset: CookingCameraPreset; nonce: number } | null;
  onIngredientAction: (ingId: string) => void;
  onQuickMarketBuy?: (ingId: string) => void;
  onBoardChopClick?: () => void;
  onSetHeatLevel: (lvl: 0 | 1 | 2 | 3) => void;
  onStirPan: () => void;
  onServeDish: () => void;
  onSendRecipeToTelegram: () => void;
}

const CAMERA_PRESETS: Record<
  CookingCameraPreset,
  { pos: [number, number, number]; target: [number, number, number]; label: string }
> = {
  hero: { pos: [2.15, 2.25, 3.35], target: [-0.25, 0.52, -0.05], label: '3D Studiya' },
  market: { pos: [-1.45, 1.55, 1.15], target: [-2.35, 0.42, -1.25], label: '3D Do‘kon' },
  chop: { pos: [-1.35, 1.32, 2.22], target: [-2.05, 0.14, 0.58], label: 'To‘g‘rash' },
  top: { pos: [0.0, 3.25, 0.65], target: [0.0, 0.45, -0.1], label: 'Qozon' },
  flame: { pos: [-1.45, 0.55, 1.95], target: [0.0, 0.28, -0.1], label: 'Olov' },
  plate: { pos: [1.55, 1.45, 2.55], target: [1.15, 0.3, 0.65], label: 'Lagan' },
};

const _vec3 = new THREE.Vector3();
const _targetVec3 = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scaleVec = new THREE.Vector3();
const _pointer = new THREE.Vector2();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function disposeObjectSubtree(root: THREE.Object3D) {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });
}

export function CookingStudio3D({
  mealKey,
  mealName,
  mealSubtitle,
  priceUzs,
  remainingBudgetUzs,
  prepMinutes,
  calories,
  ingredients,
  boughtIngredients,
  choppedIngredients,
  addedIngredients,
  activeBoardIngId,
  heatLevel,
  cookingProgress,
  stirTriggerCount,
  chopTriggerCount,
  servedDishName,
  sendingRecipe,
  requestedCameraPreset,
  onIngredientAction,
  onQuickMarketBuy,
  onBoardChopClick,
  onSetHeatLevel,
  onStirPan,
  onServeDish,
  onSendRecipeToTelegram,
}: CookingStudio3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CookingCameraPreset>('hero');
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [webglFailed, setWebglFailed] = useState<boolean>(false);
  const [hovered3DHint, setHovered3DHint] = useState<string | null>(null);

  const stateRef = useRef({
    mealKey,
    addedIngredients,
    choppedIngredients,
    activeBoardIngId,
    heatLevel,
    cookingProgress,
    stirTriggerCount,
    chopTriggerCount,
    servedDishName,
    autoRotate,
    cameraPreset,
    presetTransitionActive: false,
    onQuickMarketBuy,
    onBoardChopClick,
  });

  stateRef.current.mealKey = mealKey;
  stateRef.current.addedIngredients = addedIngredients;
  stateRef.current.choppedIngredients = choppedIngredients;
  stateRef.current.activeBoardIngId = activeBoardIngId;
  stateRef.current.heatLevel = heatLevel;
  stateRef.current.cookingProgress = cookingProgress;
  stateRef.current.servedDishName = servedDishName;
  stateRef.current.autoRotate = autoRotate;
  stateRef.current.onQuickMarketBuy = onQuickMarketBuy;
  stateRef.current.onBoardChopClick = onBoardChopClick;

  // Trigger 3D spoon/cho'mich stir impulse
  const lastStirRef = useRef<number>(stirTriggerCount);
  const stirEnergyRef = useRef<number>(0);
  useEffect(() => {
    if (stirTriggerCount > lastStirRef.current) {
      lastStirRef.current = stirTriggerCount;
      stirEnergyRef.current = 1.0;
    }
  }, [stirTriggerCount]);

  // Trigger 3D knife chopping animation
  const lastChopRef = useRef<number>(chopTriggerCount);
  const chopEnergyRef = useRef<number>(0);
  useEffect(() => {
    if (chopTriggerCount > lastChopRef.current) {
      lastChopRef.current = chopTriggerCount;
      chopEnergyRef.current = 1.0;
    }
  }, [chopTriggerCount]);

  const handleSelectCameraPreset = (preset: CookingCameraPreset) => {
    setCameraPreset(preset);
    stateRef.current.cameraPreset = preset;
    stateRef.current.presetTransitionActive = true;
  };

  useEffect(() => {
    if (requestedCameraPreset) {
      handleSelectCameraPreset(requestedCameraPreset.preset);
    }
  }, [requestedCameraPreset]);

  useEffect(() => {
    if (servedDishName) {
      handleSelectCameraPreset('plate');
    }
  }, [servedDishName]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((c) => !c);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(canvas);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    const onContextRestored = () => setWebglFailed(false);
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    const bgColor = new THREE.Color(0x121722);
    scene.background = bgColor;
    scene.fog = new THREE.FogExp2(0x121722, 0.056);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 45);
    camera.position.set(...CAMERA_PRESETS.hero.pos);

    const controls = new OrbitControls(camera, canvas);
    controls.target.set(...CAMERA_PRESETS.hero.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.065;
    controls.minDistance = 1.35;
    controls.maxDistance = 6.2;
    controls.minPolarAngle = 0.18;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.minAzimuthAngle = -Math.PI * 0.45;
    controls.maxAzimuthAngle = Math.PI * 0.45;
    controls.enablePan = false;
    controls.addEventListener('start', () => {
      stateRef.current.presetTransitionActive = false;
    });

    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x292524, 0.76);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.2);
    keyLight.position.set(3.2, 4.9, 3.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 15;
    keyLight.shadow.camera.left = -3.8;
    keyLight.shadow.camera.right = 3.8;
    keyLight.shadow.camera.top = 3.8;
    keyLight.shadow.camera.bottom = -3.8;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 1.05);
    rimLight.position.set(-3.4, 2.6, 2.4);
    scene.add(rimLight);

    const hoodWarmLight = new THREE.PointLight(0xffedd5, 2.0, 6.8, 1.6);
    hoodWarmLight.position.set(0, 2.48, -1.05);
    scene.add(hoodWarmLight);

    const marketLight = new THREE.PointLight(0xfef3c7, 1.5, 4.5, 1.6);
    marketLight.position.set(-2.35, 1.65, -0.5);
    scene.add(marketLight);

    const flamePointLight = new THREE.PointLight(0xf97316, 1.8, 4.2, 2);
    flamePointLight.position.set(0, 0.24, -0.1);
    scene.add(flamePointLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const overheadSoftbox = new THREE.RectAreaLight(0xfff7ed, 2.4, 3.4, 1.8);
      overheadSoftbox.position.set(0, 3.6, 0.2);
      overheadSoftbox.lookAt(0, 0.4, 0);
      scene.add(overheadSoftbox);
    }

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const mats: KitchenMaterialLibrary = createKitchenMaterials(maxAniso, isSoftwareGl);
    const rangeRig = createKitchenRangeRig(mats);
    scene.add(rangeRig.group);

    const marketRig = createMarketShelfRig(mats);
    scene.add(marketRig.group);

    const vesselRig = createCookingVessel(mats);
    scene.add(vesselRig.potGroup);
    scene.add(vesselRig.plateGroup);

    // Raycaster for direct 3D clicks on Market Shelf & Cutting Board
    const raycaster = new THREE.Raycaster();
    const interactiveTargets = [...marketRig.clickableTargets, rangeRig.boardHitProxy];
    let pointerDownPos = { x: 0, y: 0 };
    let lastMoveRay = 0;

    const getPointerHit = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      _pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_pointer, camera);
      const hits = raycaster.intersectObjects(interactiveTargets, false);
      return hits[0]?.object ?? null;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 8) return; // Dragged camera, not a click
      const hit = getPointerHit(e.clientX, e.clientY);
      if (!hit) return;
      if (hit.userData.marketIngId) {
        stateRef.current.onQuickMarketBuy?.(String(hit.userData.marketIngId));
      } else if (hit.userData.action === 'chop') {
        stateRef.current.onBoardChopClick?.();
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastMoveRay < 60) return;
      lastMoveRay = now;
      const hit = getPointerHit(e.clientX, e.clientY);
      if (hit?.userData.marketLabel) {
        canvas.style.cursor = 'pointer';
        setHovered3DHint(`3D Do‘kon: ${hit.userData.marketLabel}ni olish`);
      } else if (hit?.userData.action === 'chop') {
        canvas.style.cursor = 'pointer';
        setHovered3DHint('3D Taxta: Pichoqda to‘g‘rash');
      } else {
        canvas.style.cursor = '';
        setHovered3DHint(null);
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointermove', onPointerMove);

    // Instanced 3D Steam Plumes + Broth Bubbles
    const steamCount = 26;
    const steamGeo = new THREE.PlaneGeometry(0.42, 0.42);
    const steamMat = new THREE.MeshBasicMaterial({
      map: mats.steamTexture,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const steamMesh = new THREE.InstancedMesh(steamGeo, steamMat, steamCount);
    steamMesh.frustumCulled = false;
    scene.add(steamMesh);

    const steamData = Array.from({ length: steamCount }, (_, i) => ({
      phase: i / steamCount,
      angle: (i * 2.39996) % (Math.PI * 2),
      radius: 0.08 + (i % 5) * 0.11,
      speed: 0.32 + (i % 4) * 0.08,
    }));

    const bubbleCount = 28;
    const bubbleGeo = new THREE.SphereGeometry(0.024, 10, 8);
    const bubbleMat = new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      roughness: 0.15,
      metalness: 0.05,
      transparent: true,
      opacity: 0.8,
    });
    const bubbleMesh = new THREE.InstancedMesh(bubbleGeo, bubbleMat, bubbleCount);
    bubbleMesh.frustumCulled = false;
    vesselRig.potGroup.add(bubbleMesh);

    const bubbleData = Array.from({ length: bubbleCount }, (_, i) => ({
      phase: i / bubbleCount,
      angle: i * 1.92,
      radius: 0.1 + ((i * 37) % 62) * 0.01,
      speed: 0.75 + (i % 5) * 0.22,
    }));

    // Instanced 3D Chopping Droplets / Fresh Juice Splash over Cutting Board
    const dropCount = 20;
    const dropGeo = new THREE.SphereGeometry(0.022, 8, 6);
    const dropMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.2,
      metalness: 0.05,
    });
    const dropMesh = new THREE.InstancedMesh(dropGeo, dropMat, dropCount);
    dropMesh.frustumCulled = false;
    dropMesh.visible = false;
    scene.add(dropMesh);

    const dropData = Array.from({ length: dropCount }, (_, i) => ({
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      angle: (i / dropCount) * Math.PI * 2,
      speed: 0.55 + (i % 5) * 0.22,
      lift: 0.75 + (i % 4) * 0.25,
    }));
    let dropBurstLife = 0;
    let lastChopBurstEnergy = 0;

    // Instanced 3D Sizzling Oil / Heat Sparks rising softly from high-heat Qozon
    const sparkCount = 18;
    const sparkGeo = new THREE.OctahedronGeometry(0.016, 0);
    const sparkMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, sparkCount);
    sparkMesh.frustumCulled = false;
    scene.add(sparkMesh);

    const sparkData = Array.from({ length: sparkCount }, (_, i) => ({
      phase: i / sparkCount,
      angle: i * 2.3999,
      radius: 0.14 + (i % 5) * 0.1,
      speed: 0.85 + (i % 4) * 0.26,
    }));

    // Track active 3D pot ingredients, board prep item, & plated dish
    let activeMealKey = stateRef.current.mealKey;
    const activeIngredientGroups = new Map<string, THREE.Group>();
    let activePlateKey: string | null = null;
    let displayedBoardKey = '';

    const clearAllIngredients = () => {
      activeIngredientGroups.forEach((g) => {
        vesselRig.interiorAnchor.remove(g);
        disposeObjectSubtree(g);
      });
      activeIngredientGroups.clear();
    };

    const clearBoardProps = () => {
      while (rangeRig.boardWholeAnchor.children.length > 0) {
        const ch = rangeRig.boardWholeAnchor.children[0];
        rangeRig.boardWholeAnchor.remove(ch);
        disposeObjectSubtree(ch);
      }
      while (rangeRig.boardChoppedAnchor.children.length > 0) {
        const ch = rangeRig.boardChoppedAnchor.children[0];
        rangeRig.boardChoppedAnchor.remove(ch);
        disposeObjectSubtree(ch);
      }
      displayedBoardKey = '';
    };

    const clearPlateDish = () => {
      while (vesselRig.plateFoodAnchor.children.length > 0) {
        const ch = vesselRig.plateFoodAnchor.children[0];
        vesselRig.plateFoodAnchor.remove(ch);
        disposeObjectSubtree(ch);
      }
      activePlateKey = null;
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(entry.contentRect.width, 280);
      const h = Math.max(entry.contentRect.height, 260);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();
    let smoothedHeat: number = stateRef.current.heatLevel;
    let spoonOrbitAngle = 0;
    let plateServeBlend = 0;
    let ladleServeAnim = -1; // 0..1 active scooping choreography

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
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function syncSceneModels(delta: number, elapsed: number) {
      const st = stateRef.current;

      if (st.mealKey !== activeMealKey) {
        activeMealKey = st.mealKey;
        clearAllIngredients();
        clearPlateDish();
        clearBoardProps();
        ladleServeAnim = -1;
      }

      // Sync Cutting Board Prop (whole tomato/veg before chopping, chopped slices after chopping!)
      const boardIng = st.activeBoardIngId;
      const isBoardChopped = Boolean(boardIng && st.choppedIngredients.includes(boardIng));
      const nextBoardKey = boardIng ? `${st.mealKey}:${boardIng}:${isBoardChopped ? 'c' : 'w'}` : '';
      if (nextBoardKey !== displayedBoardKey) {
        clearBoardProps();
        displayedBoardKey = nextBoardKey;
        if (boardIng) {
          if (isBoardChopped) {
            const sliced = buildIngredient3DMesh(st.mealKey, boardIng, 0, mats);
            sliced.scale.setScalar(1.18);
            rangeRig.boardChoppedAnchor.add(sliced);
          } else {
            const raw = buildRawIngredientProp3D(boardIng, mats, 1.35);
            rangeRig.boardWholeAnchor.add(raw);
          }
        }
      }

      // Animate 3D Chef Knife chopping motion when chopTriggerCount fires
      if (chopEnergyRef.current > 0.01) {
        chopEnergyRef.current = THREE.MathUtils.damp(chopEnergyRef.current, 0, 2.2, delta);
        const chopWave = Math.abs(Math.sin(elapsed * 21));
        rangeRig.knifePivot.position.y = 0.14 + chopWave * 0.24 * chopEnergyRef.current;
        rangeRig.knifePivot.rotation.z = -1.45 + chopWave * 0.58 * chopEnergyRef.current;
        rangeRig.knifePivot.rotation.y = -0.18;
      } else {
        rangeRig.knifePivot.position.y = THREE.MathUtils.damp(
          rangeRig.knifePivot.position.y,
          0.11,
          6,
          delta
        );
        rangeRig.knifePivot.rotation.z = THREE.MathUtils.damp(
          rangeRig.knifePivot.rotation.z,
          -1.45,
          6,
          delta
        );
        rangeRig.knifePivot.rotation.y = THREE.MathUtils.damp(
          rangeRig.knifePivot.rotation.y,
          -0.22,
          6,
          delta
        );
      }

      // Sync added 3D ingredients inside Qozon
      const desiredIds = st.addedIngredients;
      activeIngredientGroups.forEach((group, id) => {
        if (!desiredIds.includes(id)) {
          vesselRig.interiorAnchor.remove(group);
          disposeObjectSubtree(group);
          activeIngredientGroups.delete(id);
        }
      });

      desiredIds.forEach((ingId, idx) => {
        if (!activeIngredientGroups.has(ingId)) {
          const meshGroup = buildIngredient3DMesh(st.mealKey, ingId, idx, mats);
          const target = meshGroup.userData.targetPos as THREE.Vector3;
          meshGroup.position.set(target.x, 1.85, target.z);
          meshGroup.userData.velY = 0;
          vesselRig.interiorAnchor.add(meshGroup);
          activeIngredientGroups.set(ingId, meshGroup);
        }
      });

      const isBoiling = smoothedHeat > 0.25 && desiredIds.length > 0;
      activeIngredientGroups.forEach((group) => {
        const target = group.userData.targetPos as THREE.Vector3;
        const phase = Number(group.userData.phase || 0);
        if (group.position.y > target.y + 0.015 || Math.abs(group.userData.velY || 0) > 0.02) {
          group.userData.velY = (group.userData.velY || 0) - 9.2 * delta;
          group.position.y += group.userData.velY * delta;
          if (group.position.y <= target.y) {
            group.position.y = target.y;
            group.userData.velY = Math.abs(group.userData.velY) * 0.34;
            if (Math.abs(group.userData.velY) < 0.12) group.userData.velY = 0;
          }
        } else {
          const bob = isBoiling
            ? Math.sin(elapsed * (3.5 + smoothedHeat * 1.6) + phase) * 0.022 * (smoothedHeat / 3)
            : 0;
          const swirlAngle = stirEnergyRef.current * 0.65;
          const cosA = Math.cos(swirlAngle);
          const sinA = Math.sin(swirlAngle);
          group.position.x = THREE.MathUtils.damp(
            group.position.x,
            target.x * cosA - target.z * sinA,
            7,
            delta
          );
          group.position.z = THREE.MathUtils.damp(
            group.position.z,
            target.x * sinA + target.z * cosA,
            7,
            delta
          );
          group.position.y = target.y + bob;
          group.rotation.y += delta * (isBoiling ? 0.35 : 0) + stirEnergyRef.current * delta * 3.8;
        }
      });

      smoothedHeat = THREE.MathUtils.damp(smoothedHeat, st.heatLevel, 7, delta);
      rangeRig.burnerKnob.rotation.y = THREE.MathUtils.damp(
        rangeRig.burnerKnob.rotation.y,
        -(smoothedHeat / 3) * (Math.PI * 0.78),
        8,
        delta
      );

      const flameActive = smoothedHeat > 0.05;
      rangeRig.flameInnerRing.visible = flameActive;
      if (flameActive) {
        const pulse = 0.92 + Math.sin(elapsed * 22) * 0.08;
        rangeRig.flameInnerRing.scale.setScalar(0.88 + (smoothedHeat / 3) * 0.24 * pulse);
        mats.flameBlue.opacity = 0.35 + (smoothedHeat / 3) * 0.52;
        mats.flameAmber.opacity = smoothedHeat > 1.8 ? ((smoothedHeat - 1.5) / 1.5) * 0.72 : 0.12;
        flamePointLight.intensity =
          (0.6 + smoothedHeat * 0.95) * (0.94 + Math.sin(elapsed * 19) * 0.06);
      } else {
        mats.flameBlue.opacity = 0;
        mats.flameAmber.opacity = 0;
        flamePointLight.intensity = 0;
      }

      rangeRig.flameTips.forEach((tip, i) => {
        tip.visible = flameActive;
        if (!flameActive) return;
        const flicker = 0.8 + Math.sin(elapsed * 18 + i * 1.4) * 0.22;
        const hScale = (0.35 + (smoothedHeat / 3) * 0.95) * flicker;
        tip.scale.set(0.7 + smoothedHeat * 0.14, hScale, 0.7 + smoothedHeat * 0.14);
      });

      const hasContent = desiredIds.length > 0;
      vesselRig.brothSurface.visible = hasContent;
      if (hasContent) {
        const progT = Math.min(1, st.cookingProgress / 100);
        mats.broth.color.setRGB(
          THREE.MathUtils.lerp(0.95, 0.76, progT),
          THREE.MathUtils.lerp(0.68, 0.42, progT),
          THREE.MathUtils.lerp(0.24, 0.09, progT)
        );
        const simmerWave = isBoiling ? Math.sin(elapsed * 8) * 0.006 : 0;
        vesselRig.brothSurface.position.y =
          0.28 + Math.min(0.12, desiredIds.length * 0.025) + simmerWave;
      }

      // 3D Wooden Spoon orbital stirring physics
      if (stirEnergyRef.current > 0.01) {
        stirEnergyRef.current = THREE.MathUtils.damp(stirEnergyRef.current, 0, 2.4, delta);
        spoonOrbitAngle += delta * (7.5 + stirEnergyRef.current * 5);
        vesselRig.spoonPivot.position.x = Math.cos(spoonOrbitAngle) * 0.34;
        vesselRig.spoonPivot.position.z = Math.sin(spoonOrbitAngle) * 0.34;
        vesselRig.spoonPivot.position.y = 0.66 + Math.sin(spoonOrbitAngle * 2) * 0.04;
        vesselRig.spoonPivot.rotation.z = -0.25 + Math.cos(spoonOrbitAngle) * 0.24;
        vesselRig.spoonPivot.rotation.x = 0.12 + Math.sin(spoonOrbitAngle) * 0.2;
      } else {
        vesselRig.spoonPivot.position.x = THREE.MathUtils.damp(
          vesselRig.spoonPivot.position.x,
          -0.38,
          4,
          delta
        );
        vesselRig.spoonPivot.position.z = THREE.MathUtils.damp(
          vesselRig.spoonPivot.position.z,
          0.16,
          4,
          delta
        );
        vesselRig.spoonPivot.position.y = THREE.MathUtils.damp(
          vesselRig.spoonPivot.position.y,
          0.74,
          4,
          delta
        );
        vesselRig.spoonPivot.rotation.z = THREE.MathUtils.damp(
          vesselRig.spoonPivot.rotation.z,
          0.42,
          4,
          delta
        );
        vesselRig.spoonPivot.rotation.x = THREE.MathUtils.damp(
          vesselRig.spoonPivot.rotation.x,
          0.14,
          4,
          delta
        );
      }

      // Start 3D Cho'mich (Ladle) scooping & pouring choreography when servedDishName triggers!
      if (st.servedDishName && activePlateKey !== st.mealKey && ladleServeAnim < 0) {
        ladleServeAnim = 0;
      }

      if (ladleServeAnim >= 0) {
        ladleServeAnim += delta * 0.68;
        if (ladleServeAnim < 0.35) {
          const p = ladleServeAnim / 0.35;
          vesselRig.ladlePivot.position.set(
            THREE.MathUtils.lerp(0.75, 0.05, p),
            THREE.MathUtils.lerp(0.92, 0.44, p),
            THREE.MathUtils.lerp(0.24, 0.0, p)
          );
          vesselRig.ladlePivot.rotation.z = THREE.MathUtils.lerp(0, 0.18, p);
          vesselRig.ladleScoopFood.visible = p > 0.22;
        } else if (ladleServeAnim < 0.78) {
          const p = (ladleServeAnim - 0.35) / 0.43;
          const arcY = Math.sin(p * Math.PI) * 0.68;
          vesselRig.ladlePivot.position.set(
            THREE.MathUtils.lerp(0.05, 1.32, p),
            THREE.MathUtils.lerp(0.44, 0.78, p) + arcY,
            THREE.MathUtils.lerp(0.0, 0.8, p)
          );
          // Tilt Cho'mich bowl to pour onto Uzbek Laghan near end of arc!
          const pour = p > 0.55 ? (p - 0.55) / 0.45 : 0;
          vesselRig.ladlePivot.rotation.z = THREE.MathUtils.lerp(0.18, -1.55, pour);
          vesselRig.ladleScoopFood.visible = p < 0.88;
        } else if (ladleServeAnim < 1.0) {
          const p = (ladleServeAnim - 0.78) / 0.22;
          vesselRig.ladleScoopFood.visible = false;
          if (activePlateKey !== st.mealKey && st.servedDishName) {
            clearPlateDish();
            const sculpture = buildPlatedDishSculpture(st.mealKey, mats);
            vesselRig.plateFoodAnchor.add(sculpture);
            activePlateKey = st.mealKey;
          }
          vesselRig.ladlePivot.position.set(
            THREE.MathUtils.lerp(1.32, 0.75, p),
            THREE.MathUtils.lerp(0.78, 0.92, p),
            THREE.MathUtils.lerp(0.8, 0.24, p)
          );
          vesselRig.ladlePivot.rotation.z = THREE.MathUtils.lerp(-1.55, 0, p);
        } else {
          ladleServeAnim = -1;
          vesselRig.ladleScoopFood.visible = false;
        }
      } else {
        // Gentle idle Cho'mich stir dip when Stir button clicked
        const stirDip = stirEnergyRef.current;
        vesselRig.ladlePivot.position.x = THREE.MathUtils.damp(
          vesselRig.ladlePivot.position.x,
          0.75 - stirDip * 0.45,
          5,
          delta
        );
        vesselRig.ladlePivot.position.y = THREE.MathUtils.damp(
          vesselRig.ladlePivot.position.y,
          0.92 - stirDip * 0.24,
          5,
          delta
        );
        vesselRig.ladlePivot.position.z = THREE.MathUtils.damp(
          vesselRig.ladlePivot.position.z,
          0.24 - stirDip * 0.12,
          5,
          delta
        );
        vesselRig.ladlePivot.rotation.z = THREE.MathUtils.damp(
          vesselRig.ladlePivot.rotation.z,
          stirDip * 0.25,
          5,
          delta
        );
      }

      if (!st.servedDishName && activePlateKey !== null) {
        clearPlateDish();
        ladleServeAnim = -1;
      }

      if (isBoiling && smoothedHeat >= 2) {
        vesselRig.potGroup.position.y =
          0.22 + Math.sin(elapsed * 28) * 0.0028 * (smoothedHeat / 3);
      } else {
        vesselRig.potGroup.position.y = THREE.MathUtils.damp(vesselRig.potGroup.position.y, 0.22, 10, delta);
      }

      const steamIntensity = hasContent && smoothedHeat > 0.2 ? smoothedHeat / 3 : 0;
      steamMesh.visible = steamIntensity > 0.02;
      if (steamMesh.visible) {
        steamMat.opacity = 0.16 + steamIntensity * 0.28;
        for (let i = 0; i < steamCount; i++) {
          const d = steamData[i];
          const life = (elapsed * d.speed * (0.65 + steamIntensity * 0.6) + d.phase) % 1;
          const riseY = 0.92 + life * 1.45;
          const spread = d.radius + life * 0.36;
          const driftX = Math.cos(d.angle + elapsed * 0.35) * spread;
          const driftZ = -0.1 + Math.sin(d.angle + elapsed * 0.35) * spread;
          const s = (0.35 + life * 1.35) * Math.sin(life * Math.PI) * (0.6 + steamIntensity * 0.65);

          _vec3.set(driftX, riseY, driftZ);
          _quat.copy(camera.quaternion);
          _scaleVec.setScalar(Math.max(0.001, s));
          _mat4.compose(_vec3, _quat, _scaleVec);
          steamMesh.setMatrixAt(i, _mat4);
        }
        steamMesh.instanceMatrix.needsUpdate = true;
      }

      bubbleMesh.visible = isBoiling;
      if (bubbleMesh.visible) {
        for (let i = 0; i < bubbleCount; i++) {
          const b = bubbleData[i];
          const life = (elapsed * b.speed * (0.5 + smoothedHeat * 0.35) + b.phase) % 1;
          const bx = Math.cos(b.angle) * b.radius;
          const bz = Math.sin(b.angle) * b.radius;
          const by = vesselRig.brothSurface.position.y + Math.sin(life * Math.PI) * 0.045;
          const bs = Math.sin(life * Math.PI) * (0.6 + (smoothedHeat / 3) * 0.7);
          _vec3.set(bx, by, bz);
          _quat.identity();
          _scaleVec.setScalar(Math.max(0.001, bs));
          _mat4.compose(_vec3, _quat, _scaleVec);
          bubbleMesh.setMatrixAt(i, _mat4);
        }
        bubbleMesh.instanceMatrix.needsUpdate = true;
      }

      // Dynamic 3D Chopping Juice Droplets triggered whenever knife hits board
      if (chopEnergyRef.current > lastChopBurstEnergy + 0.3) {
        dropBurstLife = 0.85;
        dropMesh.visible = true;
        const ingColorHex =
          st.activeBoardIngId === 'tomato'
            ? 0xef4444
            : st.activeBoardIngId === 'carrot' || st.activeBoardIngId === 'carrot2'
            ? 0xf97316
            : st.activeBoardIngId === 'cucumber' ||
              st.activeBoardIngId === 'herbs' ||
              st.activeBoardIngId === 'greens'
            ? 0x22c55e
            : st.activeBoardIngId === 'meat' || st.activeBoardIngId === 'chicken'
            ? 0xb45309
            : 0xfde68a;
        dropMat.color.setHex(ingColorHex);
        dropData.forEach((p, idx) => {
          p.pos.set(-2.05, 0.24, 0.56);
          const a = p.angle + (idx % 3) * 0.35;
          p.vel.set(Math.cos(a) * p.speed, p.lift, Math.sin(a) * p.speed);
        });
      }
      lastChopBurstEnergy = chopEnergyRef.current;

      if (dropBurstLife > 0) {
        dropBurstLife -= delta;
        const s = Math.max(0.001, Math.min(1, dropBurstLife / 0.35));
        for (let i = 0; i < dropCount; i++) {
          const p = dropData[i];
          p.vel.y -= 4.8 * delta;
          p.pos.addScaledVector(p.vel, delta);
          if (p.pos.y < 0.08) p.pos.y = 0.08;
          _vec3.copy(p.pos);
          _quat.identity();
          _scaleVec.setScalar(s);
          _mat4.compose(_vec3, _quat, _scaleVec);
          dropMesh.setMatrixAt(i, _mat4);
        }
        dropMesh.instanceMatrix.needsUpdate = true;
        if (dropBurstLife <= 0) dropMesh.visible = false;
      }

      // Dynamic 3D Sizzling Oil/Heat Sparks over high-heat Qozon
      const showSparks = isBoiling && smoothedHeat >= 1.6;
      sparkMesh.visible = showSparks;
      if (showSparks) {
        sparkMat.opacity = Math.min(0.9, (smoothedHeat - 1.2) * 0.45);
        for (let i = 0; i < sparkCount; i++) {
          const sp = sparkData[i];
          const life = (elapsed * sp.speed + sp.phase) % 1;
          const sx = Math.cos(sp.angle + elapsed * 0.9) * (sp.radius + life * 0.14);
          const sz = -0.1 + Math.sin(sp.angle + elapsed * 0.9) * (sp.radius + life * 0.14);
          const sy = 0.78 + Math.sin(life * Math.PI) * (0.42 + smoothedHeat * 0.14);
          const sc = Math.sin(life * Math.PI) * (0.55 + (smoothedHeat / 3) * 0.55);
          _vec3.set(sx, sy, sz);
          _quat.setFromEuler(new THREE.Euler(elapsed * 4 + i, elapsed * 3, 0));
          _scaleVec.setScalar(Math.max(0.001, sc));
          _mat4.compose(_vec3, _quat, _scaleVec);
          sparkMesh.setMatrixAt(i, _mat4);
        }
        sparkMesh.instanceMatrix.needsUpdate = true;
      }

      plateServeBlend = THREE.MathUtils.damp(plateServeBlend, st.servedDishName ? 1 : 0, 5, delta);
      vesselRig.plateGroup.position.x = THREE.MathUtils.lerp(1.75, 1.32, plateServeBlend);
      vesselRig.plateGroup.position.z = THREE.MathUtils.lerp(0.88, 0.72, plateServeBlend);
      vesselRig.plateGroup.scale.setScalar(THREE.MathUtils.lerp(0.9, 1.06, plateServeBlend));

      controls.autoRotate = st.autoRotate && !isSoftwareGl && !st.presetTransitionActive;
      controls.autoRotateSpeed = 1.05;

      if (st.presetTransitionActive) {
        const preset = CAMERA_PRESETS[st.cameraPreset];
        _vec3.set(...preset.pos);
        _targetVec3.set(...preset.target);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _vec3.x, 5.5, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _vec3.y, 5.5, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _vec3.z, 5.5, delta);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetVec3.x, 5.5, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetVec3.y, 5.5, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetVec3.z, 5.5, delta);
        if (camera.position.distanceTo(_vec3) < 0.03) {
          st.presetTransitionActive = false;
        }
      }

      controls.update();
    }

    function tick() {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;
      syncSceneModels(delta, elapsed);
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
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      clearAllIngredients();
      clearPlateDish();
      clearBoardProps();
      disposeObjectSubtree(rangeRig.group);
      disposeObjectSubtree(marketRig.group);
      disposeObjectSubtree(vesselRig.potGroup);
      disposeObjectSubtree(vesselRig.plateGroup);
      steamGeo.dispose();
      steamMat.dispose();
      bubbleGeo.dispose();
      bubbleMat.dispose();
      dropGeo.dispose();
      dropMat.dispose();
      sparkGeo.dispose();
      sparkMat.dispose();
      mats.dispose();
      envRT.dispose();
      renderer.dispose();
    };
  }, []);

  const heatLabels: Record<0 | 1 | 2 | 3, string> = {
    0: 'O‘chirilgan',
    1: 'Past olov',
    2: 'O‘rta olov',
    3: 'Baland olov',
  };

  return (
    <div className="relative w-full h-[530px] sm:h-[600px] rounded-[28px] overflow-hidden bg-[#121722] border border-white/15 shadow-2xl select-none">
      {!webglFailed ? (
        <div
          ref={mountRef}
          className="w-full h-full cursor-grab active:cursor-grabbing"
          aria-label="3D Oshxona va Taom Pishirish Sahna Maydoni"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-slate-900 text-slate-200 space-y-2">
          <Utensils className="w-10 h-10 text-amber-400" />
          <p className="text-sm font-semibold">{mealName}</p>
          <p className="text-xs text-slate-400 max-w-sm">
            3D WebGL konteksti vaqtincha to‘xtatildi. Pastdagi boshqaruv orqali taom bosqichlarini davom ettiring.
          </p>
        </div>
      )}

      {/* Top HUD: Minimal Dish & Budget Telemetry + Camera Presets */}
      <div className="pointer-events-none absolute top-3.5 left-3.5 right-3.5 z-10 flex flex-wrap items-start justify-between gap-2">
        <div className="pointer-events-auto rounded-2xl px-3.5 py-2.5 bg-slate-950/82 border border-white/12 max-w-xs sm:max-w-sm">
          <h3 className="text-sm sm:text-base font-bold text-white leading-tight truncate">
            {mealName}
          </h3>
          <p className="text-[11px] text-slate-300 mt-0.5 truncate">{mealSubtitle}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono tabular-nums text-amber-300">
            <span>Narxi: ~{priceUzs.toLocaleString('uz-UZ')}</span>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span className="text-emerald-300">
              Qoldiq: {remainingBudgetUzs.toLocaleString('uz-UZ')}
            </span>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span className="text-sky-300">{prepMinutes} daq · {calories} kkal</span>
          </div>
          {hovered3DHint && (
            <div className="mt-1 text-[11px] font-semibold text-amber-200">
              {hovered3DHint}
            </div>
          )}
        </div>

        {/* Camera Angle Switcher + Orbit Toggle */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-2xl p-1 bg-slate-950/82 border border-white/12">
          {(Object.keys(CAMERA_PRESETS) as CookingCameraPreset[]).map((presetKey) => (
            <button
              key={presetKey}
              type="button"
              onClick={() => handleSelectCameraPreset(presetKey)}
              className={`min-h-[32px] px-2.5 py-1 rounded-xl text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                cameraPreset === presetKey
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-200 hover:bg-white/10'
              }`}
            >
              {CAMERA_PRESETS[presetKey].label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setAutoRotate((a) => !a)}
            title="360° Aylanish"
            className={`min-h-[32px] px-2.5 py-1 rounded-xl text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
              autoRotate ? 'bg-sky-500 text-slate-950' : 'text-slate-200 hover:bg-white/10'
            }`}
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">360°</span>
          </button>
        </div>
      </div>

      {/* Served Dish Celebration Banner */}
      {servedDishName && (
        <div className="pointer-events-none absolute top-24 left-1/2 -translate-x-1/2 z-10 px-4 py-2 rounded-2xl bg-emerald-600/95 text-white text-xs font-bold shadow-xl flex items-center gap-1.5 whitespace-nowrap border border-emerald-300/40">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          Cho‘michda Laganga suzildi: {servedDishName} (+15 XP)
        </div>
      )}

      {/* Collapsible Unified Bottom Control Dock */}
      <div
        className={`absolute bottom-3 left-1/2 -translate-x-1/2 z-10 w-[min(920px,96%)] transition-transform duration-300 ${
          dockCollapsed ? 'translate-y-[calc(100%-30px)]' : 'translate-y-0'
        }`}
      >
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setDockCollapsed((c) => !c)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-t-xl bg-slate-950/92 border border-b-0 border-white/15 text-[11px] font-semibold text-slate-200 hover:text-white cursor-pointer"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5 text-amber-400" />
                3D Oshxona pultini ochish
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5 text-amber-400" />
                <Eye className="w-3 h-3 text-slate-400" />
                3D sahnani kengaytirish
              </>
            )}
          </button>
        </div>

        <div className="rounded-2xl bg-slate-950/90 border border-white/12 p-3 sm:p-3.5 space-y-2.5 shadow-2xl">
          {/* Row 1: 3D Store -> Chop -> Pot Ingredient Pipeline Buttons */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {ingredients.map((ing) => {
              const inPot = addedIngredients.includes(ing.id);
              const bought = boughtIngredients.includes(ing.id);
              const chopped = choppedIngredients.includes(ing.id);
              const needsChop = bought && ing.choppable && !chopped;

              return (
                <button
                  key={ing.id}
                  type="button"
                  onClick={() => onIngredientAction(ing.id)}
                  className={`min-h-[42px] px-2.5 py-1.5 rounded-xl text-[11px] font-semibold flex flex-col items-start justify-center cursor-pointer transition-colors ${
                    inPot
                      ? 'bg-emerald-600 text-white'
                      : needsChop
                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                      : bought
                      ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                      : 'bg-white/10 text-slate-100 hover:bg-white/20 border border-white/12'
                  }`}
                >
                  <div className="flex items-center gap-1 w-full truncate">
                    <span>{ing.emoji}</span>
                    <span className="truncate">{ing.label}</span>
                  </div>
                  <span
                    className={`text-[10px] font-mono ${
                      inPot
                        ? 'text-emerald-100'
                        : needsChop || bought
                        ? 'text-slate-900 font-bold'
                        : 'text-amber-300'
                    }`}
                  >
                    {inPot
                      ? '✓ Qozonda'
                      : needsChop
                      ? '🔪 Taxtada to‘g‘rash'
                      : bought
                      ? '🍲 Qozonga solish'
                      : `🛒 ${ing.priceUzs.toLocaleString('uz-UZ')} so‘m`}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Row 2: Burner Flame Control + Chop / Stir / Cho'mich Serve / Telegram */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-orange-400 shrink-0" />
              <span className="text-[11px] font-medium text-slate-300 hidden md:inline">
                {heatLabels[heatLevel]}:
              </span>
              {([0, 1, 2, 3] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => onSetHeatLevel(lvl)}
                  className={`min-h-[34px] px-2.5 rounded-xl text-[11px] font-semibold cursor-pointer transition-colors ${
                    heatLevel === lvl
                      ? 'bg-orange-500 text-white'
                      : 'bg-white/10 text-slate-300 hover:bg-white/20'
                  }`}
                >
                  {lvl === 0 ? 'O‘chir' : lvl === 1 ? 'Past' : lvl === 2 ? 'O‘rta' : 'Baland'}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleSelectCameraPreset('market')}
                className="min-h-[36px] px-2.5 rounded-xl bg-white/12 hover:bg-white/20 text-amber-200 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                Do‘kon
              </button>
              <button
                type="button"
                onClick={onStirPan}
                className="min-h-[36px] px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Utensils className="w-3.5 h-3.5" />
                Cho‘michda aralashtir
              </button>
              <button
                type="button"
                disabled={cookingProgress < 95}
                onClick={onServeDish}
                className="min-h-[36px] px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Cho‘michda suzish (+15 XP)
              </button>
              <button
                type="button"
                disabled={sendingRecipe}
                onClick={onSendRecipeToTelegram}
                className="min-h-[36px] px-3 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-55 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                {sendingRecipe ? 'Yuborilmoqda...' : 'Telegram'}
              </button>
            </div>
          </div>

          <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 via-orange-400 to-emerald-400 transition-all duration-300"
              style={{ width: `${cookingProgress}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
