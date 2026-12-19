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
  buildProgressiveSlicedProp3D,
  createCookingVessel,
  createKitchenMaterials,
  createKitchenRangeRig,
  createMarketShelfRig,
  type KitchenMaterialLibrary,
} from './three/kitchenModels';
import { createSafeWebGLRenderer, disposeSafeWebGLRenderer } from './three/webglUtils';
import type { KnifeType } from '../data/studentMeals';
import { playSplashSound, playWaterPourSound } from '../utils/kitchenAudio';

export type CookingCameraPreset = 'hero' | 'market' | 'chop' | 'top' | 'flame' | 'plate';

export interface CookingIngredientItem {
  id: string;
  label: string;
  emoji: string;
  color: string;
  priceUzs: number;
  choppable?: boolean;
  isMeat?: boolean;
}

export interface SpiceBurstEvent {
  id: string;
  color: string;
  nonce: number;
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
  activeKnife?: KnifeType;
  boardChopStage?: number;
  maxBoardChopStages?: number;
  waterLevel?: number;
  pitcherWaterLevel?: number;
  pitcherPourTrigger?: number;
  faucetOn?: boolean;
  mixProgress?: number;
  addedSpices?: string[];
  spiceBurst?: SpiceBurstEvent | null;
  servingsCount?: number;
  serveTriggerCount?: number;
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
  onDropBoardToPot?: () => void;
  onToggleFaucet?: () => void;
  onPourPitcherToPot?: () => void;
  onSprinkleSpice?: (spiceId: string) => void;
  onSetHeatLevel: (lvl: 0 | 1 | 2 | 3) => void;
  onStirPan: () => void;
  onServeDish: () => void;
  onSendRecipeToTelegram: () => void;
}

const CAMERA_PRESETS: Record<
  CookingCameraPreset,
  { pos: [number, number, number]; target: [number, number, number]; label: string }
> = {
  hero: { pos: [2.25, 2.35, 3.65], target: [0.05, 0.52, -0.05], label: '3D Studiya' },
  market: { pos: [-1.45, 1.55, 1.15], target: [-2.35, 0.42, -1.25], label: '3D Do‘kon' },
  chop: { pos: [-1.35, 1.32, 2.22], target: [-2.05, 0.14, 0.58], label: 'To‘g‘rash' },
  top: { pos: [0.0, 3.25, 0.65], target: [0.0, 0.45, -0.1], label: 'Qozon' },
  flame: { pos: [-1.45, 0.55, 1.95], target: [0.0, 0.28, -0.1], label: 'Olov' },
  plate: { pos: [2.35, 1.55, 2.65], target: [1.55, 0.32, 0.42], label: 'Lagan & Kran' },
};

const _vec3 = new THREE.Vector3();
const _targetVec3 = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scaleVec = new THREE.Vector3();
const _pointer = new THREE.Vector2();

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
  activeKnife = 'chef',
  boardChopStage = 0,
  maxBoardChopStages = 5,
  waterLevel = 20,
  pitcherWaterLevel = 0,
  pitcherPourTrigger = 0,
  faucetOn = false,
  mixProgress = 0,
  addedSpices = [],
  spiceBurst = null,
  servingsCount = 0,
  serveTriggerCount = 0,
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
  onDropBoardToPot,
  onToggleFaucet,
  onPourPitcherToPot,
  onSprinkleSpice,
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
    activeKnife,
    boardChopStage,
    maxBoardChopStages,
    waterLevel,
    pitcherWaterLevel,
    faucetOn,
    mixProgress,
    addedSpices,
    servingsCount,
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
    onDropBoardToPot,
    onToggleFaucet,
    onPourPitcherToPot,
    onSprinkleSpice,
  });

  stateRef.current.mealKey = mealKey;
  stateRef.current.addedIngredients = addedIngredients;
  stateRef.current.choppedIngredients = choppedIngredients;
  stateRef.current.activeBoardIngId = activeBoardIngId;
  stateRef.current.activeKnife = activeKnife;
  stateRef.current.boardChopStage = boardChopStage;
  stateRef.current.maxBoardChopStages = maxBoardChopStages;
  stateRef.current.waterLevel = waterLevel;
  stateRef.current.pitcherWaterLevel = pitcherWaterLevel;
  stateRef.current.faucetOn = faucetOn;
  stateRef.current.mixProgress = mixProgress;
  stateRef.current.addedSpices = addedSpices;
  stateRef.current.servingsCount = servingsCount;
  stateRef.current.heatLevel = heatLevel;
  stateRef.current.cookingProgress = cookingProgress;
  stateRef.current.servedDishName = servedDishName;
  stateRef.current.autoRotate = autoRotate;
  stateRef.current.onQuickMarketBuy = onQuickMarketBuy;
  stateRef.current.onBoardChopClick = onBoardChopClick;
  stateRef.current.onDropBoardToPot = onDropBoardToPot;
  stateRef.current.onToggleFaucet = onToggleFaucet;
  stateRef.current.onPourPitcherToPot = onPourPitcherToPot;
  stateRef.current.onSprinkleSpice = onSprinkleSpice;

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

  // Trigger extra ladle scooping animation on every serve tap
  const lastServeRef = useRef<number>(serveTriggerCount);
  const servePulseRef = useRef<number>(0);
  useEffect(() => {
    if (serveTriggerCount > lastServeRef.current) {
      lastServeRef.current = serveTriggerCount;
      servePulseRef.current += 1;
    }
  }, [serveTriggerCount]);

  // Trigger pitcher carry-from-sink & pour-into-qozon animation
  const lastPitcherPourRef = useRef<number>(pitcherPourTrigger);
  const pitcherPourPulseRef = useRef<number>(0);
  useEffect(() => {
    if (pitcherPourTrigger > lastPitcherPourRef.current) {
      lastPitcherPourRef.current = pitcherPourTrigger;
      pitcherPourPulseRef.current += 1;
    }
  }, [pitcherPourTrigger]);

  // Trigger spice rack jar shake & grain rain
  const lastSpiceNonceRef = useRef<number>(0);
  const pendingSpiceRef = useRef<SpiceBurstEvent | null>(null);
  useEffect(() => {
    if (spiceBurst && spiceBurst.nonce !== lastSpiceNonceRef.current) {
      lastSpiceNonceRef.current = spiceBurst.nonce;
      pendingSpiceRef.current = spiceBurst;
    }
  }, [spiceBurst]);

  // Soft water pour audio pulse while faucet runs
  useEffect(() => {
    if (!faucetOn) return;
    playWaterPourSound();
    const id = setInterval(() => {
      playWaterPourSound();
    }, 340);
    return () => clearInterval(id);
  }, [faucetOn]);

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

    const safe = createSafeWebGLRenderer();
    if (!safe) {
      setWebglFailed(true);
      return;
    }
    const { renderer, isSoftwareGl } = safe;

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

    // Raycaster for direct 3D clicks & drag-to-pot on Market, Cutting Board, Faucet & Spice Rack
    const raycaster = new THREE.Raycaster();
    const interactiveTargets = [
      ...marketRig.clickableTargets,
      rangeRig.boardHitProxy,
      rangeRig.faucetHitProxy,
      rangeRig.pitcherHitProxy,
      ...rangeRig.spiceHitTargets,
    ];
    let pointerDownPos = { x: 0, y: 0 };
    let startedOnBoard = false;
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
      const hit = getPointerHit(e.clientX, e.clientY);
      startedOnBoard = Boolean(hit && hit.userData.action === 'chop');
      if (startedOnBoard && stateRef.current.activeBoardIngId) {
        controls.enabled = false;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      controls.enabled = true;
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      const dist = Math.hypot(dx, dy);

      if (startedOnBoard && dist > 55 && dx > 35 && stateRef.current.activeBoardIngId) {
        startedOnBoard = false;
        playSplashSound();
        stateRef.current.onDropBoardToPot?.();
        return;
      }
      startedOnBoard = false;
      if (dist > 8) return; // Dragged camera, not a click
      const hit = getPointerHit(e.clientX, e.clientY);
      if (!hit) return;
      if (hit.userData.marketIngId) {
        stateRef.current.onQuickMarketBuy?.(String(hit.userData.marketIngId));
      } else if (hit.userData.action === 'chop') {
        stateRef.current.onBoardChopClick?.();
      } else if (hit.userData.action === 'faucet') {
        stateRef.current.onToggleFaucet?.();
      } else if (hit.userData.action === 'pitcher') {
        stateRef.current.onPourPitcherToPot?.();
      } else if (hit.userData.action === 'spice' && hit.userData.spiceId) {
        stateRef.current.onSprinkleSpice?.(String(hit.userData.spiceId));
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
        setHovered3DHint('3D Taxta: Bosing — to‘g‘rash · O‘ngga torting — qozonga solish');
      } else if (hit?.userData.action === 'faucet') {
        canvas.style.cursor = 'pointer';
        setHovered3DHint('Rakovina krani: Idishga suv to‘ldirish / o‘chirish');
      } else if (hit?.userData.action === 'pitcher') {
        canvas.style.cursor = 'pointer';
        setHovered3DHint('Suv idishi: Bosing — olib qozonga quyish');
      } else if (hit?.userData.spiceLabel) {
        canvas.style.cursor = 'pointer';
        setHovered3DHint(`Ziravor: ${hit.userData.spiceLabel} sepish`);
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

    // Instanced 3D Spice Grain Rain pouring over the Qozon when a spice jar is sprinkled
    const spiceCount = 28;
    const spiceGeo = new THREE.SphereGeometry(0.019, 6, 5);
    const spiceMat = new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.8 });
    const spiceMesh = new THREE.InstancedMesh(spiceGeo, spiceMat, spiceCount);
    spiceMesh.frustumCulled = false;
    spiceMesh.visible = false;
    scene.add(spiceMesh);

    const spiceDrops = Array.from({ length: spiceCount }, (_, i) => ({
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      delay: (i % 7) * 0.055,
      spreadA: (i / spiceCount) * Math.PI * 2,
      spreadR: 0.04 + (i % 5) * 0.07,
    }));
    let spiceRainLife = 0;
    let activeSpiceJarId: string | null = null;

    // Instanced 3D Plate Pouring Splashes when Cho'mich tilts over the Laghan
    const pourDropCount = 16;
    const pourDropGeo = new THREE.SphereGeometry(0.025, 7, 6);
    const pourDropMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.22 });
    const pourDropMesh = new THREE.InstancedMesh(pourDropGeo, pourDropMat, pourDropCount);
    pourDropMesh.frustumCulled = false;
    pourDropMesh.visible = false;
    scene.add(pourDropMesh);
    const pourDrops = Array.from({ length: pourDropCount }, (_, i) => ({
      phase: i / pourDropCount,
      angle: i * 2.1,
      radius: 0.06 + (i % 4) * 0.05,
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
    let lastHandledServePulse = 0;
    let ripplePhase = 0;
    let vortexAngle = 0;
    let smoothedWaterLevel = stateRef.current.waterLevel;
    let smoothedMix = stateRef.current.mixProgress / 100;
    let pitcherAnim = -1; // 0..1 carry from sink -> tilt & pour into qozon -> return
    let lastHandledPitcherPulse = 0;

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

      // Sync active 3D knife geometry
      (Object.keys(rangeRig.knifeGroups) as KnifeType[]).forEach((k) => {
        rangeRig.knifeGroups[k].visible = k === st.activeKnife;
      });

      // Sync Cutting Board Prop with PROGRESSIVE SLICE-BY-SLICE separation (0..5)!
      const boardIng = st.activeBoardIngId;
      const stage = st.boardChopStage;
      const isBoardChopped = Boolean(boardIng && st.choppedIngredients.includes(boardIng));
      const effectiveStage = isBoardChopped ? st.maxBoardChopStages : stage;
      const nextBoardKey = boardIng ? `${st.mealKey}:${boardIng}:s${effectiveStage}` : '';
      if (nextBoardKey !== displayedBoardKey) {
        clearBoardProps();
        displayedBoardKey = nextBoardKey;
        if (boardIng) {
          const sliced = buildProgressiveSlicedProp3D(
            boardIng,
            mats,
            effectiveStage,
            st.maxBoardChopStages
          );
          rangeRig.boardWholeAnchor.add(sliced);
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

      // Curved entry drop arc from cutting board into Qozon
      desiredIds.forEach((ingId, idx) => {
        if (!activeIngredientGroups.has(ingId)) {
          const meshGroup = buildIngredient3DMesh(st.mealKey, ingId, idx, mats);
          const target = meshGroup.userData.targetPos as THREE.Vector3;
          meshGroup.position.set(-1.35, 1.45, 0.35);
          meshGroup.userData.velY = 2.6;
          meshGroup.userData.entering = true;
          vesselRig.interiorAnchor.add(meshGroup);
          activeIngredientGroups.set(ingId, meshGroup);
        }
      });

      const hasTomatoInPot = desiredIds.includes('tomato') || st.addedSpices.includes('paprika');
      const hasWater = smoothedWaterLevel > 4;
      const hasContent = desiredIds.length > 0 || hasWater;
      const isBoiling = smoothedHeat > 0.25 && hasContent;

      // Update smoothed water level & mix progress (tomato/sauce blending!)
      smoothedWaterLevel = THREE.MathUtils.damp(smoothedWaterLevel, st.waterLevel, 4, delta);
      smoothedMix = THREE.MathUtils.damp(smoothedMix, st.mixProgress / 100, 3.2, delta);
      vortexAngle += delta * (0.28 + stirEnergyRef.current * 5.8 + (isBoiling ? 0.5 : 0));

      const brothHeightY = 0.24 + (smoothedWaterLevel / 100) * 0.38 + Math.min(0.08, desiredIds.length * 0.015);
      vesselRig.interiorAnchor.position.y = brothHeightY + 0.02;

      activeIngredientGroups.forEach((group, id) => {
        const target = group.userData.targetPos as THREE.Vector3;
        const phase = Number(group.userData.phase || 0);
        if (group.userData.entering) {
          group.position.x = THREE.MathUtils.damp(group.position.x, target.x, 6.2, delta);
          group.position.z = THREE.MathUtils.damp(group.position.z, target.z, 6.2, delta);
          group.userData.velY = (group.userData.velY || 0) - 9.8 * delta;
          group.position.y += group.userData.velY * delta;
          if (group.position.y <= target.y && Math.abs(group.position.x - target.x) < 0.25) {
            group.position.y = target.y;
            group.userData.velY = 0;
            group.userData.entering = false;
            ripplePhase = 0.05;
          }
        } else {
          const bob = isBoiling
            ? Math.sin(elapsed * (3.5 + smoothedHeat * 1.6) + phase) * 0.022 * (smoothedHeat / 3)
            : 0;
          // Vortex orbital swirl pulling ingredients smoothly inward & COMPLETELY DISSOLVING them into the blended mass!
          const radialPull = Math.max(0.08, 1 - smoothedMix * 0.92);
          const orbit = vortexAngle * (0.45 + smoothedMix * 1.45) + phase;
          const baseDist = Math.hypot(target.x, target.z) * radialPull;
          const goalX = Math.cos(orbit) * baseDist;
          const goalZ = Math.sin(orbit) * baseDist;
          group.position.x = THREE.MathUtils.damp(group.position.x, goalX, 6.5, delta);
          group.position.z = THREE.MathUtils.damp(group.position.z, goalZ, 6.5, delta);

          // Ingredients progressively melt down to 0 and completely vanish once mixed (~94%+)!
          const dissolveFactor = Math.max(0, 1 - Math.pow(smoothedMix, 0.9));
          group.visible = dissolveFactor > 0.06;
          if (group.visible) {
            group.scale.setScalar(Math.max(0.02, dissolveFactor));
            group.position.y = target.y * dissolveFactor - smoothedMix * 0.1 + bob;
            group.rotation.y += delta * (isBoiling ? 0.45 : 0) + stirEnergyRef.current * delta * 5.2;
          }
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

      // Dynamic Broth Color blending: Clear Water -> Golden Oil -> Rich Red-Amber Tomato Sauce!
      vesselRig.brothSurface.visible = hasContent;
      if (hasContent) {
        const progT = Math.min(1, st.cookingProgress / 100);
        const waterOnly = desiredIds.length === 0;
        const r = waterOnly
          ? 0.45
          : hasTomatoInPot
          ? THREE.MathUtils.lerp(0.86, 0.78, smoothedMix * 0.7 + progT * 0.3)
          : THREE.MathUtils.lerp(0.75, 0.74, progT);
        const g = waterOnly
          ? 0.78
          : hasTomatoInPot
          ? THREE.MathUtils.lerp(0.62, 0.19, smoothedMix * 0.8 + progT * 0.2)
          : THREE.MathUtils.lerp(0.72, 0.42, progT);
        const b = waterOnly
          ? 0.96
          : hasTomatoInPot
          ? THREE.MathUtils.lerp(0.28, 0.08, smoothedMix * 0.8 + progT * 0.2)
          : THREE.MathUtils.lerp(0.45, 0.1, progT);
        mats.broth.color.setRGB(r, g, b);
        mats.broth.opacity = waterOnly ? 0.56 : THREE.MathUtils.lerp(0.72, 0.96, smoothedMix);

        // Update ladle scoop & pour stream to match exact live mixed stew/sauce color!
        (vesselRig.ladleScoopFood.material as THREE.MeshStandardMaterial).color.setRGB(r, g, b);
        (vesselRig.ladlePourStream.material as THREE.MeshPhysicalMaterial).color.setRGB(r, g, b);
        pourDropMat.color.setRGB(r, g, b);

        const simmerWave = isBoiling ? Math.sin(elapsed * 8) * 0.006 : 0;
        vesselRig.brothSurface.position.y = brothHeightY + simmerWave;

        // Visible swirling tomato/spice vortex ring intensifies as user stirs!
        const swirlMat = vesselRig.mixedSauceSwirl.material as THREE.MeshStandardMaterial;
        swirlMat.color.setRGB(
          hasTomatoInPot ? 0.82 : 0.72,
          hasTomatoInPot ? 0.16 : 0.38,
          hasTomatoInPot ? 0.06 : 0.08
        );
        swirlMat.opacity = Math.min(0.68, smoothedMix * 0.58 + stirEnergyRef.current * 0.22);
        vesselRig.mixedSauceSwirl.position.y = brothHeightY + 0.012 + simmerWave;
        vesselRig.mixedSauceSwirl.rotation.z = vortexAngle;
      } else {
        (vesselRig.mixedSauceSwirl.material as THREE.MeshStandardMaterial).opacity = 0;
      }

      // Separate Sink Faucet ("Rakovina krani") filling the Water Pitcher!
      rangeRig.faucetHandle.rotation.z = THREE.MathUtils.damp(
        rangeRig.faucetHandle.rotation.z,
        st.faucetOn ? 0.72 : 0,
        8,
        delta
      );
      rangeRig.waterStreamMesh.visible = st.faucetOn;
      if (st.faucetOn) {
        const pulse = 0.88 + Math.sin(elapsed * 32) * 0.14;
        const fillReduce = pitcherAnim < 0 ? (st.pitcherWaterLevel / 100) * 0.34 : 0;
        const len = Math.max(0.24, 0.66 - fillReduce);
        rangeRig.waterStreamMesh.scale.set(pulse, len / 0.66, pulse);
      }

      // Movable Water Pitcher ("Suv idishi"): Fill at sink -> Carry over to Qozon -> Tilt & Pour -> Return!
      if (pitcherPourPulseRef.current > lastHandledPitcherPulse && pitcherAnim < 0) {
        lastHandledPitcherPulse = pitcherPourPulseRef.current;
        pitcherAnim = 0;
      }

      if (pitcherAnim >= 0) {
        pitcherAnim += delta * 0.52;
        if (pitcherAnim < 0.32) {
          const p = pitcherAnim / 0.32;
          const arcY = Math.sin(p * Math.PI) * 0.75;
          rangeRig.pitcherGroup.position.set(
            THREE.MathUtils.lerp(rangeRig.pitcherRestPos.x, 0.86, p),
            THREE.MathUtils.lerp(rangeRig.pitcherRestPos.y, 1.38, p) + arcY,
            THREE.MathUtils.lerp(rangeRig.pitcherRestPos.z, -0.1, p)
          );
          rangeRig.pitcherGroup.rotation.z = THREE.MathUtils.lerp(0, 0.18, p);
          rangeRig.pitcherPourStream.visible = false;
          rangeRig.pitcherWaterFill.visible = true;
          rangeRig.pitcherWaterFill.scale.set(1, Math.max(0.15, st.pitcherWaterLevel / 100 || 0.75), 1);
        } else if (pitcherAnim < 0.74) {
          const p = (pitcherAnim - 0.32) / 0.42;
          rangeRig.pitcherGroup.position.set(0.86, 1.38, -0.1);
          rangeRig.pitcherGroup.rotation.z = THREE.MathUtils.lerp(0.18, 1.18, Math.min(1, p * 2));
          rangeRig.pitcherPourStream.visible = p > 0.1 && p < 0.94;
          rangeRig.pitcherWaterFill.visible = p < 0.92;
          rangeRig.pitcherWaterFill.scale.set(1, Math.max(0.05, 1 - p), 1);
          ripplePhase = (ripplePhase + delta * 2.2) % 1;
        } else if (pitcherAnim < 1.0) {
          const p = (pitcherAnim - 0.74) / 0.26;
          const arcY = Math.sin(p * Math.PI) * 0.6;
          rangeRig.pitcherGroup.position.set(
            THREE.MathUtils.lerp(0.86, rangeRig.pitcherRestPos.x, p),
            THREE.MathUtils.lerp(1.38, rangeRig.pitcherRestPos.y, p) + arcY,
            THREE.MathUtils.lerp(-0.1, rangeRig.pitcherRestPos.z, p)
          );
          rangeRig.pitcherGroup.rotation.z = THREE.MathUtils.lerp(1.18, 0, p);
          rangeRig.pitcherPourStream.visible = false;
          rangeRig.pitcherWaterFill.visible = false;
        } else {
          pitcherAnim = -1;
          rangeRig.pitcherGroup.position.copy(rangeRig.pitcherRestPos);
          rangeRig.pitcherGroup.rotation.z = 0;
          rangeRig.pitcherPourStream.visible = false;
        }
      } else {
        rangeRig.pitcherGroup.position.copy(rangeRig.pitcherRestPos);
        rangeRig.pitcherGroup.rotation.z = THREE.MathUtils.damp(
          rangeRig.pitcherGroup.rotation.z,
          0,
          8,
          delta
        );
        rangeRig.pitcherPourStream.visible = false;
        const pLvl = st.pitcherWaterLevel / 100;
        rangeRig.pitcherWaterFill.visible = pLvl > 0.02;
        rangeRig.pitcherWaterFill.scale.set(1, Math.max(0.02, pLvl), 1);
      }

      if (ripplePhase > 0) {
        if (pitcherAnim < 0.32 || pitcherAnim >= 0.74) {
          ripplePhase += delta * 1.4;
          if (ripplePhase >= 1) ripplePhase = 0;
        }
      }

      if (ripplePhase > 0 && hasContent) {
        const ripMat = vesselRig.waterRippleRing.material as THREE.MeshBasicMaterial;
        vesselRig.waterRippleRing.position.y = brothHeightY + 0.016;
        vesselRig.waterRippleRing.scale.setScalar(0.5 + ripplePhase * 5.2);
        ripMat.opacity = (1 - ripplePhase) * 0.72;
      } else {
        (vesselRig.waterRippleRing.material as THREE.MeshBasicMaterial).opacity = 0;
      }

      // Trigger Spice Rack shake + colored grain rain
      if (pendingSpiceRef.current) {
        const burst = pendingSpiceRef.current;
        pendingSpiceRef.current = null;
        spiceRainLife = 1.05;
        activeSpiceJarId = burst.id;
        spiceMat.color.set(burst.color);
        spiceMesh.visible = true;
        spiceDrops.forEach((d) => {
          d.pos.set(Math.cos(d.spreadA) * d.spreadR, 1.85, -0.1 + Math.sin(d.spreadA) * d.spreadR);
          d.vel.set((Math.random() - 0.5) * 0.18, -0.8 - Math.random() * 0.6, (Math.random() - 0.5) * 0.18);
        });
      }

      Object.entries(rangeRig.spiceJarGroups).forEach(([spId, jg]) => {
        const activeShake = spiceRainLife > 0.35 && activeSpiceJarId === spId;
        jg.position.y = THREE.MathUtils.damp(jg.position.y, activeShake ? 0.34 : 0.06, 9, delta);
        jg.rotation.z = activeShake ? Math.sin(elapsed * 32) * 0.25 : THREE.MathUtils.damp(jg.rotation.z, 0, 8, delta);
      });

      if (spiceRainLife > 0) {
        spiceRainLife -= delta;
        const sc = Math.max(0.001, Math.min(1, spiceRainLife / 0.35));
        for (let i = 0; i < spiceCount; i++) {
          const d = spiceDrops[i];
          if (1.05 - spiceRainLife >= d.delay) {
            d.vel.y -= 2.6 * delta;
            d.pos.addScaledVector(d.vel, delta);
          }
          if (d.pos.y < brothHeightY + 0.15) d.pos.y = brothHeightY + 0.15;
          _vec3.copy(d.pos);
          _quat.identity();
          _scaleVec.setScalar(sc);
          _mat4.compose(_vec3, _quat, _scaleVec);
          spiceMesh.setMatrixAt(i, _mat4);
        }
        spiceMesh.instanceMatrix.needsUpdate = true;
        if (spiceRainLife <= 0) spiceMesh.visible = false;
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

      // Start 3D Cho'mich (Ladle) scooping & pouring choreography on every Serve click!
      if (
        (st.servedDishName && activePlateKey !== st.mealKey && ladleServeAnim < 0) ||
        (servePulseRef.current > lastHandledServePulse && ladleServeAnim < 0)
      ) {
        lastHandledServePulse = servePulseRef.current;
        ladleServeAnim = 0;
      }

      if (ladleServeAnim >= 0) {
        ladleServeAnim += delta * 0.56;
        if (ladleServeAnim < 0.3) {
          // Phase 1: Dive deep into Qozon & scoop food/broth
          const p = ladleServeAnim / 0.3;
          vesselRig.ladlePivot.position.set(
            THREE.MathUtils.lerp(0.75, 0.02, p),
            THREE.MathUtils.lerp(0.92, brothHeightY + 0.08, p),
            THREE.MathUtils.lerp(0.24, 0.0, p)
          );
          vesselRig.ladlePivot.rotation.z = THREE.MathUtils.lerp(0, 0.24, p);
          vesselRig.ladleScoopFood.visible = p > 0.2;
          vesselRig.ladlePourStream.visible = false;
          pourDropMesh.visible = false;
        } else if (ladleServeAnim < 0.82) {
          // Phase 2 & 3: Arc over to Laghan, tilt sharply, pour glossy stream + splash droplets!
          const p = (ladleServeAnim - 0.3) / 0.52;
          const arcY = Math.sin(p * Math.PI) * 0.72;
          const lx = THREE.MathUtils.lerp(0.02, 1.32, Math.min(1, p * 1.15));
          const ly = THREE.MathUtils.lerp(brothHeightY + 0.08, 0.86, Math.min(1, p * 1.15)) + arcY;
          const lz = THREE.MathUtils.lerp(0.0, 0.82, Math.min(1, p * 1.15));
          vesselRig.ladlePivot.position.set(lx, ly, lz);

          const pour = p > 0.48 ? Math.min(1, (p - 0.48) / 0.35) : 0;
          vesselRig.ladlePivot.rotation.z = THREE.MathUtils.lerp(0.24, -1.62, pour);
          const pouringNow = p > 0.52 && p < 0.94;
          vesselRig.ladleScoopFood.visible = p < 0.9;
          vesselRig.ladlePourStream.visible = pouringNow;
          pourDropMesh.visible = pouringNow;

          if (pouringNow) {
            for (let i = 0; i < pourDropCount; i++) {
              const pd = pourDrops[i];
              const lf = (elapsed * 3.8 + pd.phase) % 1;
              _vec3.set(
                1.32 + Math.cos(pd.angle) * pd.radius * lf,
                THREE.MathUtils.lerp(0.75, 0.14, lf),
                0.72 + Math.sin(pd.angle) * pd.radius * lf
              );
              _quat.identity();
              _scaleVec.setScalar(Math.sin(lf * Math.PI) * 1.1);
              _mat4.compose(_vec3, _quat, _scaleVec);
              pourDropMesh.setMatrixAt(i, _mat4);
            }
            pourDropMesh.instanceMatrix.needsUpdate = true;
            if (activePlateKey !== st.mealKey && p > 0.65 && st.servedDishName) {
              clearPlateDish();
              const sculpture = buildPlatedDishSculpture(st.mealKey, mats);
              vesselRig.plateFoodAnchor.add(sculpture);
              activePlateKey = st.mealKey;
            }
          }
        } else if (ladleServeAnim < 1.0) {
          // Phase 4: Return Cho'mich smoothly to rest position
          const p = (ladleServeAnim - 0.82) / 0.18;
          vesselRig.ladleScoopFood.visible = false;
          vesselRig.ladlePourStream.visible = false;
          pourDropMesh.visible = false;
          if (activePlateKey !== st.mealKey && st.servedDishName) {
            clearPlateDish();
            const sculpture = buildPlatedDishSculpture(st.mealKey, mats);
            vesselRig.plateFoodAnchor.add(sculpture);
            activePlateKey = st.mealKey;
          }
          vesselRig.ladlePivot.position.set(
            THREE.MathUtils.lerp(1.32, 0.75, p),
            THREE.MathUtils.lerp(0.86, 0.92, p),
            THREE.MathUtils.lerp(0.82, 0.24, p)
          );
          vesselRig.ladlePivot.rotation.z = THREE.MathUtils.lerp(-1.62, 0, p);
        } else {
          ladleServeAnim = -1;
          vesselRig.ladleScoopFood.visible = false;
          vesselRig.ladlePourStream.visible = false;
          pourDropMesh.visible = false;
        }
      } else {
        // Gentle idle Cho'mich stir dip when Stir button clicked
        const stirDip = stirEnergyRef.current;
        vesselRig.ladlePivot.position.x = THREE.MathUtils.damp(
          vesselRig.ladlePivot.position.x,
          0.75 - stirDip * 0.48,
          5,
          delta
        );
        vesselRig.ladlePivot.position.y = THREE.MathUtils.damp(
          vesselRig.ladlePivot.position.y,
          0.92 - stirDip * 0.26,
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
          stirDip * 0.28,
          5,
          delta
        );
        vesselRig.ladlePourStream.visible = false;
        pourDropMesh.visible = false;
      }

      if (vesselRig.plateFoodAnchor.children.length > 0) {
        const portionScale = Math.min(1.22, 0.88 + Math.max(0, st.servingsCount - 1) * 0.12);
        vesselRig.plateFoodAnchor.scale.setScalar(
          THREE.MathUtils.damp(vesselRig.plateFoodAnchor.scale.x, portionScale, 5, delta)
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
      spiceGeo.dispose();
      spiceMat.dispose();
      pourDropGeo.dispose();
      pourDropMat.dispose();
      mats.dispose();
      envRT.dispose();
      disposeSafeWebGLRenderer(renderer);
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
        <CookingStudio2DFallback
          mealName={mealName}
          ingredients={ingredients}
          addedIngredients={addedIngredients}
          activeBoardIngId={activeBoardIngId}
          activeKnife={activeKnife}
          boardChopStage={boardChopStage}
          maxBoardChopStages={maxBoardChopStages}
          waterLevel={waterLevel}
          pitcherWaterLevel={pitcherWaterLevel}
          pitcherPourTrigger={pitcherPourTrigger}
          faucetOn={faucetOn}
          mixProgress={mixProgress}
          addedSpices={addedSpices}
          spiceBurst={spiceBurst}
          servingsCount={servingsCount}
          serveTriggerCount={serveTriggerCount}
          heatLevel={heatLevel}
          cookingProgress={cookingProgress}
          chopTriggerCount={chopTriggerCount}
          stirTriggerCount={stirTriggerCount}
          servedDishName={servedDishName}
          onBoardChopClick={onBoardChopClick}
          onDropBoardToPot={onDropBoardToPot}
          onToggleFaucet={onToggleFaucet}
          onPourPitcherToPot={onPourPitcherToPot}
        />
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
          Cho‘michda Laganga suzildi: {servedDishName} ({servingsCount || 1} porsiya · +15 XP)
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
                disabled={cookingProgress < 40 && addedIngredients.length === 0}
                onClick={onServeDish}
                className="min-h-[36px] px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Cho‘michda suzish{servingsCount > 0 ? ` (${servingsCount})` : ''}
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

interface CookingStudio2DFallbackProps {
  mealName: string;
  ingredients: CookingIngredientItem[];
  addedIngredients: string[];
  activeBoardIngId: string | null;
  activeKnife: KnifeType;
  boardChopStage: number;
  maxBoardChopStages: number;
  waterLevel: number;
  pitcherWaterLevel: number;
  pitcherPourTrigger: number;
  faucetOn: boolean;
  mixProgress: number;
  addedSpices: string[];
  spiceBurst: SpiceBurstEvent | null;
  servingsCount: number;
  serveTriggerCount: number;
  heatLevel: 0 | 1 | 2 | 3;
  cookingProgress: number;
  chopTriggerCount: number;
  stirTriggerCount: number;
  servedDishName: string | null;
  onBoardChopClick?: () => void;
  onDropBoardToPot?: () => void;
  onToggleFaucet?: () => void;
  onPourPitcherToPot?: () => void;
}

function CookingStudio2DFallback({
  mealName,
  ingredients,
  addedIngredients,
  activeBoardIngId,
  activeKnife,
  boardChopStage,
  maxBoardChopStages,
  waterLevel,
  pitcherWaterLevel,
  pitcherPourTrigger,
  faucetOn,
  mixProgress,
  addedSpices,
  spiceBurst,
  servingsCount,
  serveTriggerCount,
  heatLevel,
  cookingProgress,
  chopTriggerCount,
  stirTriggerCount,
  servedDishName,
  onBoardChopClick,
  onDropBoardToPot,
  onToggleFaucet,
  onPourPitcherToPot,
}: CookingStudio2DFallbackProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({
    mealName,
    ingredients,
    addedIngredients,
    activeBoardIngId,
    activeKnife,
    boardChopStage,
    maxBoardChopStages,
    waterLevel,
    pitcherWaterLevel,
    faucetOn,
    mixProgress,
    addedSpices,
    servingsCount,
    heatLevel,
    cookingProgress,
    servedDishName,
  });
  propsRef.current = {
    mealName,
    ingredients,
    addedIngredients,
    activeBoardIngId,
    activeKnife,
    boardChopStage,
    maxBoardChopStages,
    waterLevel,
    pitcherWaterLevel,
    faucetOn,
    mixProgress,
    addedSpices,
    servingsCount,
    heatLevel,
    cookingProgress,
    servedDishName,
  };

  const chopEnergyRef = useRef(0);
  const stirEnergyRef = useRef(0);
  const serveAnimRef = useRef(-1);
  const pitcherAnimRef = useRef(-1);
  const dragRef = useRef<{ active: boolean; x: number; y: number; startX: number; startY: number }>({
    active: false,
    x: 0,
    y: 0,
    startX: 0,
    startY: 0,
  });
  const flyingArcRef = useRef<{ active: boolean; t: number; color: string }>({
    active: false,
    t: 0,
    color: '#ef4444',
  });
  const spiceParticlesRef = useRef<
    Array<{ x: number; y: number; vx: number; vy: number; life: number; color: string }>
  >([]);

  const prevChopRef = useRef(chopTriggerCount);
  const prevStirRef = useRef(stirTriggerCount);
  const prevServeRef = useRef(serveTriggerCount);
  const prevPitcherPourRef = useRef(pitcherPourTrigger);
  const prevSpiceNonceRef = useRef(0);

  useEffect(() => {
    if (chopTriggerCount > prevChopRef.current) {
      prevChopRef.current = chopTriggerCount;
      chopEnergyRef.current = 1;
    }
  }, [chopTriggerCount]);

  useEffect(() => {
    if (stirTriggerCount > prevStirRef.current) {
      prevStirRef.current = stirTriggerCount;
      stirEnergyRef.current = 1;
    }
  }, [stirTriggerCount]);

  useEffect(() => {
    if (serveTriggerCount > prevServeRef.current) {
      prevServeRef.current = serveTriggerCount;
      serveAnimRef.current = 0;
    }
  }, [serveTriggerCount]);

  useEffect(() => {
    if (pitcherPourTrigger > prevPitcherPourRef.current) {
      prevPitcherPourRef.current = pitcherPourTrigger;
      pitcherAnimRef.current = 0;
    }
  }, [pitcherPourTrigger]);

  useEffect(() => {
    if (spiceBurst && spiceBurst.nonce !== prevSpiceNonceRef.current) {
      prevSpiceNonceRef.current = spiceBurst.nonce;
      const arr = spiceParticlesRef.current;
      for (let i = 0; i < 24; i++) {
        arr.push({
          x: (Math.random() - 0.5) * 60,
          y: -145 - Math.random() * 45,
          vx: (Math.random() - 0.5) * 28,
          vy: 110 + Math.random() * 90,
          life: 1.0,
          color: spiceBurst.color,
        });
      }
    }
  }, [spiceBurst]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let vortex = 0;
    let ripple = 0;
    let smoothWater = waterLevel;
    let smoothMix = mixProgress / 100;

    const steam = Array.from({ length: 18 }, (_, i) => ({
      x: (Math.random() - 0.5) * 90,
      y: Math.random() * 140,
      r: 10 + (i % 5) * 6,
      speed: 24 + Math.random() * 28,
      drift: Math.random() * Math.PI * 2,
    }));

    const drops = Array.from({ length: 14 }, () => ({
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      color: '#ef4444',
    }));
    let lastDropEnergy = 0;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(parent.clientWidth, 320);
      const h = Math.max(parent.clientHeight, 320);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const draw = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
      lastTime = now;
      const t = now * 0.001;
      const p = propsRef.current;

      const w = canvas.clientWidth || 640;
      const h = canvas.clientHeight || 540;

      chopEnergyRef.current = Math.max(0, chopEnergyRef.current - dt * 1.6);
      stirEnergyRef.current = Math.max(0, stirEnergyRef.current - dt * 1.0);
      smoothWater += (p.waterLevel - smoothWater) * Math.min(1, dt * 4);
      smoothMix += (p.mixProgress / 100 - smoothMix) * Math.min(1, dt * 3);
      vortex += dt * (0.5 + stirEnergyRef.current * 5.8 + p.heatLevel * 0.35);

      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#101827');
      bg.addColorStop(0.55, '#1a2335');
      bg.addColorStop(1, '#261e19');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const lamp = ctx.createRadialGradient(w * 0.5, h * 0.14, 10, w * 0.5, h * 0.42, w * 0.55);
      lamp.addColorStop(0, 'rgba(253, 224, 71, 0.22)');
      lamp.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = lamp;
      ctx.fillRect(0, 0, w, h);

      const counterY = h * 0.62;
      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, counterY);
        ctx.stroke();
      }
      for (let y = 0; y < counterY; y += 34) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      const wood = ctx.createLinearGradient(0, counterY, 0, h);
      wood.addColorStop(0, '#6b4226');
      wood.addColorStop(0.25, '#4b2d18');
      wood.addColorStop(1, '#24150c');
      ctx.fillStyle = wood;
      ctx.fillRect(0, counterY, w, h - counterY);
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      ctx.fillRect(0, counterY, w, 2);

      const boardX = w * 0.21;
      const boardY = counterY + 26;
      const boardW = Math.min(185, w * 0.26);
      const boardH = 58;
      const potX = w * 0.52;
      const potBaseY = counterY + 28;
      const potW = Math.min(220, w * 0.34);
      const potWaterTopY = potBaseY - 40 - (smoothWater / 100) * 38;

      // --- Separate Right-Side Sink Station + Chrome Faucet ("Rakovina & Kran") + Water Pitcher ---
      const sinkX = w * 0.89;
      const sinkY = counterY - 12;
      // Stainless sink basin
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.roundRect(sinkX - 42, sinkY, 84, 34, 8);
      ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(sinkX - 34, sinkY + 6, 68, 22, 5);
      ctx.fill();

      // Sink gooseneck chrome faucet
      const fTopY = sinkY - 98;
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sinkX + 26, sinkY + 4);
      ctx.lineTo(sinkX + 26, fTopY + 14);
      ctx.quadraticCurveTo(sinkX + 26, fTopY, sinkX + 8, fTopY);
      ctx.lineTo(sinkX, fTopY);
      ctx.lineTo(sinkX, fTopY + 14);
      ctx.stroke();
      ctx.fillStyle = p.faucetOn ? '#38bdf8' : '#d4a448';
      ctx.fillRect(sinkX - 6, fTopY + 13, 12, 6);

      // Animated water stream pouring from faucet into the Sink / Pitcher!
      if (p.faucetOn) {
        const waveW = 6 + Math.sin(t * 28) * 1.8;
        const streamGrad = ctx.createLinearGradient(sinkX - 4, fTopY + 19, sinkX + 4, sinkY + 14);
        streamGrad.addColorStop(0, 'rgba(125,211,252,0.9)');
        streamGrad.addColorStop(1, 'rgba(56,189,248,0.68)');
        ctx.fillStyle = streamGrad;
        ctx.fillRect(sinkX - waveW / 2, fTopY + 19, waveW, Math.max(8, sinkY + 18 - (fTopY + 19)));
      }

      // Movable Water Pitcher ("Suv idishi"): sits at sink, lifts & arcs to Qozon, tilts & pours!
      let px = sinkX;
      let py = sinkY + 2;
      let pTilt = 0;
      let pFillRatio = p.pitcherWaterLevel / 100;
      let pPouring = false;

      if (pitcherAnimRef.current >= 0) {
        pitcherAnimRef.current += dt * 0.56;
        const pa = pitcherAnimRef.current;
        if (pa < 0.3) {
          const ap = pa / 0.3;
          px = sinkX + (potX + potW * 0.36 - sinkX) * ap;
          py = sinkY - Math.sin(ap * Math.PI) * 95 - ap * 120;
          pTilt = -0.15 * ap;
          pFillRatio = Math.max(0.2, pFillRatio || 0.75);
        } else if (pa < 0.74) {
          const ap = (pa - 0.3) / 0.44;
          px = potX + potW * 0.36;
          py = sinkY - 120;
          pTilt = -1.12 * Math.min(1, ap * 2.2);
          pFillRatio = Math.max(0, 1 - ap);
          pPouring = ap > 0.1 && ap < 0.92;
          ripple = (ripple + dt * 2.2) % 1;
        } else if (pa < 1) {
          const rp = (pa - 0.74) / 0.26;
          px = potX + potW * 0.36 + (sinkX - (potX + potW * 0.36)) * rp;
          py = sinkY - 120 * (1 - rp) - Math.sin(rp * Math.PI) * 55;
          pTilt = -1.12 * (1 - rp);
          pFillRatio = 0;
        } else {
          pitcherAnimRef.current = -1;
        }
      }

      if (pPouring) {
        ctx.fillStyle = 'rgba(56,189,248,0.85)';
        ctx.fillRect(px - 22, py - 8, 7, Math.max(16, potWaterTopY - (py - 8)));
      }

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(pTilt);
      ctx.fillStyle = 'rgba(224,242,254,0.45)';
      ctx.strokeStyle = '#d4a448';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-14, -34, 28, 36, 6);
      ctx.fill();
      ctx.stroke();
      if (pFillRatio > 0.02) {
        const wh = 30 * Math.min(1, pFillRatio);
        ctx.fillStyle = 'rgba(56,189,248,0.82)';
        ctx.fillRect(-11, 0 - wh, 22, wh);
      }
      ctx.restore();

      // --- Left: Wooden Cutting Board + Progressive Sliced Ingredient ---
      ctx.fillStyle = '#9a6536';
      ctx.beginPath();
      ctx.roundRect(boardX - boardW / 2, boardY - boardH / 2, boardW, boardH, 10);
      ctx.fill();
      ctx.strokeStyle = '#d4a373';
      ctx.lineWidth = 2;
      ctx.stroke();

      const boardIng = p.ingredients.find((ing) => ing.id === p.activeBoardIngId);
      if (boardIng) {
        const drawX = dragRef.current.active ? dragRef.current.x : boardX;
        const drawY = dragRef.current.active ? dragRef.current.y : boardY - 12;
        const slices = 5;
        const stageRatio = Math.min(1, p.boardChopStage / Math.max(1, p.maxBoardChopStages));
        const spread = stageRatio * 12;
        const ingColor = boardIng.color || '#ef4444';

        for (let i = 0; i < slices; i++) {
          const sx = drawX + (i - 2) * (6 + spread * 0.65);
          const tilt = i * 0.08 * stageRatio;
          ctx.save();
          ctx.translate(sx, drawY + Math.sin(i + t * 0.5) * 0.8);
          ctx.rotate(tilt);
          ctx.fillStyle = ingColor;
          ctx.beginPath();
          if (boardIng.isMeat) {
            ctx.roundRect(-8, -12, 16, 22, 4);
            ctx.fill();
            ctx.strokeStyle = 'rgba(254,242,242,0.55)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(-5, -5);
            ctx.lineTo(5, 3);
            ctx.stroke();
          } else {
            ctx.ellipse(0, 0, 9, 15, 0, 0, Math.PI * 2);
            ctx.fill();
            if (p.boardChopStage > 0) {
              ctx.strokeStyle = boardIng.id === 'tomato' ? '#fca5a5' : 'rgba(255,255,255,0.45)';
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.ellipse(0, 0, 5.5, 10, 0, 0, Math.PI * 2);
              ctx.stroke();
            }
          }
          ctx.restore();
        }

        if (chopEnergyRef.current > 0.7 && lastDropEnergy <= 0.7) {
          for (const d of drops) {
            d.x = boardX;
            d.y = boardY - 14;
            const a = -Math.PI + Math.random() * Math.PI;
            const s = 45 + Math.random() * 110;
            d.vx = Math.cos(a) * s;
            d.vy = Math.sin(a) * s - 45;
            d.life = 0.75 + Math.random() * 0.35;
            d.color = ingColor;
          }
        }
        lastDropEnergy = chopEnergyRef.current;
      }

      // Swappable Knife Geometry over Cutting Board
      const knifeAngle =
        chopEnergyRef.current > 0
          ? -0.35 + Math.sin(chopEnergyRef.current * Math.PI * 6) * 0.42
          : -0.22 + Math.sin(t * 1.8) * 0.04;
      ctx.save();
      ctx.translate(boardX + 48, boardY - 38);
      ctx.rotate(knifeAngle);
      ctx.fillStyle = p.activeKnife === 'santoku' ? '#e2e8f0' : p.activeKnife === 'cleaver' ? '#94a3b8' : '#cbd5e1';
      ctx.beginPath();
      if (p.activeKnife === 'cleaver') {
        ctx.roundRect(-64, -8, 64, 34, 3);
      } else if (p.activeKnife === 'serrated') {
        ctx.moveTo(0, 4);
        ctx.lineTo(-74, 8);
        for (let sx = -70; sx < -2; sx += 8) {
          ctx.lineTo(sx, 20);
          ctx.lineTo(sx + 4, 15);
        }
        ctx.lineTo(0, 18);
      } else {
        ctx.moveTo(0, 0);
        ctx.lineTo(-70, 10);
        ctx.lineTo(-64, 24);
        ctx.lineTo(0, 18);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = p.activeKnife === 'santoku' ? '#b48a5a' : '#3f2718';
      ctx.beginPath();
      ctx.roundRect(0, 2, 34, 13, 5);
      ctx.fill();
      ctx.restore();

      // Juice droplets
      for (const d of drops) {
        if (d.life <= 0) continue;
        d.life -= dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.vy += 290 * dt;
        ctx.globalAlpha = Math.max(0, d.life);
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.arc(d.x, d.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Flying ingredient arc from board -> qozon
      if (flyingArcRef.current.active) {
        flyingArcRef.current.t += dt * 2.2;
        const ft = flyingArcRef.current.t;
        if (ft >= 1) {
          flyingArcRef.current.active = false;
          ripple = 0.05;
        } else {
          const fx = boardX + (potX - boardX) * ft;
          const fy = boardY - 12 + (potWaterTopY - (boardY - 12)) * ft - Math.sin(ft * Math.PI) * 95;
          ctx.fillStyle = flyingArcRef.current.color;
          ctx.beginPath();
          ctx.arc(fx, fy, 12, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // --- Center: Stove, Flames & Cast-Iron Qozon ---
      ctx.fillStyle = '#1f2937';
      ctx.beginPath();
      ctx.roundRect(potX - potW * 0.62, potBaseY - 4, potW * 1.24, 26, 8);
      ctx.fill();

      if (p.heatLevel > 0) {
        const flameCount = 5 + p.heatLevel * 2;
        const flameH = 10 + p.heatLevel * 9;
        for (let i = 0; i < flameCount; i++) {
          const fx = potX - potW * 0.36 + (i / (flameCount - 1)) * potW * 0.72;
          const flick = Math.sin(t * 16 + i * 2.1) * 4;
          ctx.fillStyle = i % 2 === 0 ? '#f97316' : '#38bdf8';
          ctx.beginPath();
          ctx.moveTo(fx - 7, potBaseY - 2);
          ctx.quadraticCurveTo(fx, potBaseY - flameH + flick, fx + 7, potBaseY - 2);
          ctx.closePath();
          ctx.fill();
        }
      }

      const qGrad = ctx.createLinearGradient(potX - potW / 2, potBaseY - 82, potX + potW / 2, potBaseY - 82);
      qGrad.addColorStop(0, '#0f172a');
      qGrad.addColorStop(0.5, '#334155');
      qGrad.addColorStop(1, '#0b1120');
      ctx.fillStyle = qGrad;
      ctx.beginPath();
      ctx.moveTo(potX - potW * 0.52, potBaseY - 78);
      ctx.quadraticCurveTo(potX - potW * 0.44, potBaseY - 4, potX, potBaseY - 2);
      ctx.quadraticCurveTo(potX + potW * 0.44, potBaseY - 4, potX + potW * 0.52, potBaseY - 78);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#64748b';
      ctx.stroke();

      // Dynamic Broth & Mixed Tomato-Spice Sauce Surface!
      const hasTomato = p.addedIngredients.includes('tomato') || p.addedSpices.includes('paprika');
      const onlyWater = p.addedIngredients.length === 0;
      const rCol = onlyWater ? 96 : hasTomato ? Math.round(220 - smoothMix * 26) : 196;
      const gCol = onlyWater ? 185 : hasTomato ? Math.round(145 - smoothMix * 98) : Math.round(165 - smoothMix * 62);
      const bCol = onlyWater ? 245 : hasTomato ? Math.round(62 - smoothMix * 42) : 34;
      const liveBrothCss = `rgb(${rCol}, ${gCol}, ${bCol})`;

      if (p.addedIngredients.length > 0 || smoothWater > 4) {
        ctx.fillStyle = liveBrothCss;
        ctx.beginPath();
        ctx.ellipse(potX, potWaterTopY, potW * 0.46, 20, 0, 0, Math.PI * 2);
        ctx.fill();

        // Swirling vortex rings as user mixes!
        if (smoothMix > 0.05 || stirEnergyRef.current > 0.08) {
          ctx.strokeStyle = `rgba(255,255,255,${Math.min(0.45, smoothMix * 0.35 + stirEnergyRef.current * 0.25)})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.ellipse(potX, potWaterTopY, potW * 0.28, 11, 0, vortex, vortex + Math.PI * 1.35);
          ctx.stroke();
        }

        if (ripple > 0) {
          ctx.strokeStyle = `rgba(224,242,254,${(1 - ripple) * 0.7})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(potX, potWaterTopY, 10 + ripple * potW * 0.36, 4 + ripple * 14, 0, 0, Math.PI * 2);
          ctx.stroke();
          if (!p.faucetOn) {
            ripple += dt * 1.6;
            if (ripple >= 1) ripple = 0;
          }
        }
      }

      // Swirling ingredients progressively dissolve & COMPLETELY DISAPPEAR into the unified sauce mass!
      const addedList = p.ingredients.filter((i) => p.addedIngredients.includes(i.id));
      addedList.forEach((ing, idx) => {
        const dissolve = Math.max(0, 1 - Math.pow(smoothMix, 0.9));
        if (dissolve <= 0.06) return;
        const pull = Math.max(0.08, 1 - smoothMix * 0.92);
        const a = vortex * (0.75 + smoothMix * 1.4) + (idx * Math.PI * 2) / Math.max(1, addedList.length);
        const ix = potX + Math.cos(a) * (potW * 0.28 * pull);
        const iy = potWaterTopY + Math.sin(a) * (9 * pull);
        ctx.globalAlpha = dissolve;
        ctx.fillStyle = ing.color || '#f59e0b';
        ctx.beginPath();
        ctx.ellipse(ix, iy, 12 * dissolve, 8 * dissolve, a * 0.5, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;

      // Falling colored spice grains rain
      const spArr = spiceParticlesRef.current;
      for (let i = spArr.length - 1; i >= 0; i--) {
        const sp = spArr[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.life -= dt * 0.9;
        if (sp.life <= 0 || potWaterTopY + sp.y > potWaterTopY) {
          if (sp.y > 0) spArr.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.max(0, sp.life);
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(potX + sp.x, potWaterTopY + sp.y, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // --- Right: Serving Plate (Uzbek Laghan) ---
      const plX = w * 0.82;
      const plY = counterY + 24;
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.ellipse(plX, plY, 54, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.stroke();

      if (p.servedDishName || p.servingsCount > 0) {
        const fillScale = Math.min(1.18, 0.72 + p.servingsCount * 0.16);
        ctx.fillStyle = liveBrothCss;
        ctx.beginPath();
        ctx.ellipse(plX, plY - 7, 34 * fillScale, 13 * fillScale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.arc(plX - 10, plY - 14, 4.2, 0, Math.PI * 2);
        ctx.arc(plX + 12, plY - 13, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }

      // --- Cho'mich (Ladle): Stirring OR Full Scoop -> Arc -> Pouring Stream onto Plate! ---
      let lx = potX + Math.sin(t * (stirEnergyRef.current > 0.05 ? 9 : 1.4)) * (stirEnergyRef.current > 0.05 ? 36 : 8);
      let ly = potWaterTopY - 4 + Math.cos(t * (stirEnergyRef.current > 0.05 ? 9 : 1.4)) * (stirEnergyRef.current > 0.05 ? 8 : 3);
      let ladleTilt = 0.15;
      let carryingFood = false;
      let pouring = false;

      if (serveAnimRef.current >= 0) {
        serveAnimRef.current += dt * 0.6;
        const sa = serveAnimRef.current;
        if (sa < 0.25) {
          lx = potX;
          ly = potWaterTopY + 8;
          carryingFood = sa > 0.12;
        } else if (sa < 0.82) {
          const ap = (sa - 0.25) / 0.57;
          lx = potX + (plX - potX) * Math.min(1, ap * 1.12);
          ly = potWaterTopY - Math.sin(ap * Math.PI) * 95 - 24 * ap;
          carryingFood = ap < 0.86;
          if (ap > 0.55) {
            ladleTilt = -1.35 * ((ap - 0.55) / 0.45);
            pouring = ap < 0.92;
          }
        } else if (sa < 1) {
          const rp = (sa - 0.82) / 0.18;
          lx = plX + (potX - plX) * rp;
          ly = potWaterTopY - 30 + rp * 26;
          ladleTilt = -1.35 * (1 - rp);
        } else {
          serveAnimRef.current = -1;
        }
      }

      if (pouring) {
        ctx.fillStyle = liveBrothCss;
        ctx.fillRect(lx - 4, ly + 4, 8, Math.max(12, plY - ly - 8));
      }

      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(ladleTilt);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(44, -92);
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.ellipse(0, 0, 17, 9, 0, 0, Math.PI);
      ctx.fill();
      if (carryingFood) {
        ctx.fillStyle = liveBrothCss;
        ctx.beginPath();
        ctx.ellipse(0, -3, 13, 6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Steam plumes
      const steamFactor = 0.2 + p.heatLevel * 0.26 + (p.cookingProgress > 20 ? 0.2 : 0);
      for (const s of steam) {
        s.y += s.speed * (0.5 + p.heatLevel * 0.45) * dt;
        if (s.y > 165) {
          s.y = 0;
          s.x = (Math.random() - 0.5) * potW * 0.65;
        }
        const progress = s.y / 165;
        const sx = potX + s.x + Math.sin(t * 1.8 + s.drift) * 14;
        const sy = potWaterTopY - 12 - s.y;
        const alpha = (1 - progress) * steamFactor * 0.48;
        ctx.fillStyle = `rgba(226, 232, 240, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, s.r * (0.7 + progress * 0.8), 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    // Separate right-side Sink / Faucet zone -> toggle water filling into pitcher
    if (x > rect.width * 0.8 && y < rect.height * 0.56) {
      onToggleFaucet?.();
      return;
    }
    // Pitcher zone at sink -> carry and pour into qozon
    if (x > rect.width * 0.8 && y >= rect.height * 0.56 && y < rect.height * 0.72) {
      onPourPitcherToPot?.();
      return;
    }
    dragRef.current = { active: x < rect.width * 0.36 && y > rect.height * 0.45, x, y, startX: x, startY: y };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const rect = e.currentTarget.getBoundingClientRect();
    dragRef.current.x = e.clientX - rect.left;
    dragRef.current.y = e.clientY - rect.top;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const dx = x - dragRef.current.startX;
    const wasDragging = dragRef.current.active;
    dragRef.current.active = false;
    if (wasDragging && dx > 60 && activeBoardIngId) {
      const ing = ingredients.find((i) => i.id === activeBoardIngId);
      flyingArcRef.current = { active: true, t: 0, color: ing?.color || '#ef4444' };
      playSplashSound();
      onDropBoardToPot?.();
      return;
    }
    if (Math.hypot(dx, y - dragRef.current.startY) < 12 && x < rect.width * 0.42) {
      onBoardChopClick?.();
    }
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      className="w-full h-full block cursor-pointer touch-none"
      title="Taxtani bosing — to‘g‘rash · O‘ngga torting — qozonga · O‘ngdagi krandan idishga suv olib qozonga quying"
      aria-label="Animatsiyali Oshxona va Taom Pishirish Sahnasi"
    />
  );
}

