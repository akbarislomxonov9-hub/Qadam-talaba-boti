import * as THREE from 'three';
import {
  createBrushedMetalTexture,
  createCrateWoodTexture,
  createCucumberSliceTexture,
  createMarketSignTexture,
  createSoftRadialTexture,
  createStoneCounterTexture,
  createTileBacksplashTexture,
  createTomatoSkinTexture,
  createTomatoSliceTexture,
  createUzbekCeramicTexture,
  createWoodGrainTexture,
} from './kitchenTextures';

export interface KitchenMaterialLibrary {
  stoneCounter: THREE.MeshStandardMaterial;
  tileBacksplash: THREE.MeshStandardMaterial;
  walnutWood: THREE.MeshStandardMaterial;
  crateWood: THREE.MeshStandardMaterial;
  beechWood: THREE.MeshStandardMaterial;
  castIron: THREE.MeshStandardMaterial;
  brushedSteel: THREE.MeshStandardMaterial;
  copper: THREE.MeshPhysicalMaterial;
  brass: THREE.MeshStandardMaterial;
  enamelPotOuter: THREE.MeshPhysicalMaterial;
  enamelPotInner: THREE.MeshStandardMaterial;
  ceramicPlate: THREE.MeshPhysicalMaterial;
  broth: THREE.MeshPhysicalMaterial;
  oilGlass: THREE.MeshPhysicalMaterial;
  tomatoSkin: THREE.MeshPhysicalMaterial;
  tomatoSlice: THREE.MeshPhysicalMaterial;
  cucumberSlice: THREE.MeshStandardMaterial;
  marketSign: THREE.MeshStandardMaterial;
  flameBlue: THREE.MeshBasicMaterial;
  flameAmber: THREE.MeshBasicMaterial;
  steamTexture: THREE.CanvasTexture;
  shadowTexture: THREE.CanvasTexture;
  dispose: () => void;
}

export function createKitchenMaterials(
  maxAnisotropy: number,
  isSoftwareGl: boolean
): KitchenMaterialLibrary {
  const stoneTex = createStoneCounterTexture(maxAnisotropy);
  const tileTex = createTileBacksplashTexture(maxAnisotropy);
  const woodTex = createWoodGrainTexture(maxAnisotropy);
  const crateTex = createCrateWoodTexture(maxAnisotropy);
  const metalTex = createBrushedMetalTexture(maxAnisotropy);
  const ceramicTex = createUzbekCeramicTexture(maxAnisotropy);
  const tomatoSkinTex = createTomatoSkinTexture(maxAnisotropy);
  const tomatoSliceTex = createTomatoSliceTexture(maxAnisotropy);
  const cucumberSliceTex = createCucumberSliceTexture(maxAnisotropy);
  const marketSignTex = createMarketSignTexture(maxAnisotropy);

  const steamTexture = createSoftRadialTexture(
    'rgba(255,255,255,0.55)',
    'rgba(235,244,255,0.22)',
    'rgba(255,255,255,0)'
  );
  const shadowTexture = createSoftRadialTexture(
    'rgba(4,8,16,0.72)',
    'rgba(4,8,16,0.28)',
    'rgba(4,8,16,0)'
  );

  const stoneCounter = new THREE.MeshStandardMaterial({
    map: stoneTex,
    roughness: 0.72,
    metalness: 0.08,
  });

  const tileBacksplash = new THREE.MeshStandardMaterial({
    map: tileTex,
    roughness: 0.28,
    metalness: 0.12,
  });

  const walnutWood = new THREE.MeshStandardMaterial({
    map: woodTex,
    roughness: 0.68,
    metalness: 0.04,
  });

  const crateWood = new THREE.MeshStandardMaterial({
    map: crateTex,
    roughness: 0.76,
    metalness: 0.02,
  });

  const beechWood = new THREE.MeshStandardMaterial({
    color: 0xd29c64,
    roughness: 0.58,
    metalness: 0.02,
  });

  const castIron = new THREE.MeshStandardMaterial({
    color: 0x20242b,
    roughness: 0.76,
    metalness: 0.48,
  });

  const brushedSteel = new THREE.MeshStandardMaterial({
    map: metalTex,
    color: 0xe2e8f0,
    roughness: 0.22,
    metalness: 0.94,
  });

  const copper = new THREE.MeshPhysicalMaterial({
    color: 0xd67c49,
    roughness: 0.22,
    metalness: 0.94,
    clearcoat: isSoftwareGl ? 0 : 0.35,
    clearcoatRoughness: 0.18,
  });

  const brass = new THREE.MeshStandardMaterial({
    color: 0xd4a448,
    roughness: 0.32,
    metalness: 0.88,
  });

  const enamelPotOuter = new THREE.MeshPhysicalMaterial({
    color: 0x1c2536,
    roughness: 0.28,
    metalness: 0.25,
    clearcoat: isSoftwareGl ? 0 : 0.75,
    clearcoatRoughness: 0.16,
  });

  const enamelPotInner = new THREE.MeshStandardMaterial({
    color: 0x29303b,
    roughness: 0.55,
    metalness: 0.22,
  });

  const ceramicPlate = new THREE.MeshPhysicalMaterial({
    map: ceramicTex,
    roughness: 0.18,
    metalness: 0.04,
    clearcoat: isSoftwareGl ? 0 : 0.9,
    clearcoatRoughness: 0.12,
  });

  const broth = new THREE.MeshPhysicalMaterial({
    color: 0xd9821e,
    roughness: 0.14,
    metalness: 0.05,
    transparent: true,
    opacity: 0.88,
    clearcoat: isSoftwareGl ? 0 : 0.85,
    clearcoatRoughness: 0.08,
  });

  const oilGlass = new THREE.MeshPhysicalMaterial({
    color: 0xd9f99d,
    roughness: 0.08,
    metalness: 0.02,
    transmission: isSoftwareGl ? 0 : 0.78,
    transparent: true,
    opacity: isSoftwareGl ? 0.55 : 1,
    ior: 1.5,
    thickness: 0.4,
    clearcoat: isSoftwareGl ? 0 : 1.0,
  });

  const tomatoSkin = new THREE.MeshPhysicalMaterial({
    map: tomatoSkinTex,
    roughness: 0.18,
    metalness: 0.02,
    clearcoat: isSoftwareGl ? 0 : 0.92,
    clearcoatRoughness: 0.08,
  });

  const tomatoSlice = new THREE.MeshPhysicalMaterial({
    map: tomatoSliceTex,
    roughness: 0.14,
    metalness: 0.02,
    clearcoat: isSoftwareGl ? 0 : 0.88,
    clearcoatRoughness: 0.06,
  });

  const cucumberSlice = new THREE.MeshStandardMaterial({
    map: cucumberSliceTex,
    roughness: 0.3,
    metalness: 0.02,
  });

  const marketSign = new THREE.MeshStandardMaterial({
    map: marketSignTex,
    roughness: 0.45,
    metalness: 0.15,
  });

  const flameBlue = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const flameAmber = new THREE.MeshBasicMaterial({
    color: 0xfb923c,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const textures = [
    stoneTex,
    tileTex,
    woodTex,
    crateTex,
    metalTex,
    ceramicTex,
    tomatoSkinTex,
    tomatoSliceTex,
    cucumberSliceTex,
    marketSignTex,
    steamTexture,
    shadowTexture,
  ];
  const materials = [
    stoneCounter,
    tileBacksplash,
    walnutWood,
    crateWood,
    beechWood,
    castIron,
    brushedSteel,
    copper,
    brass,
    enamelPotOuter,
    enamelPotInner,
    ceramicPlate,
    broth,
    oilGlass,
    tomatoSkin,
    tomatoSlice,
    cucumberSlice,
    marketSign,
    flameBlue,
    flameAmber,
  ];

  return {
    stoneCounter,
    tileBacksplash,
    walnutWood,
    crateWood,
    beechWood,
    castIron,
    brushedSteel,
    copper,
    brass,
    enamelPotOuter,
    enamelPotInner,
    ceramicPlate,
    broth,
    oilGlass,
    tomatoSkin,
    tomatoSlice,
    cucumberSlice,
    marketSign,
    flameBlue,
    flameAmber,
    steamTexture,
    shadowTexture,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

/**
 * Builds an ultra-realistic multi-part 3D Heirloom Tomato (lobed LatheGeometry, glossy skin, 5-leaf calyx star, curved stem)
 */
export function buildRealisticWholeTomato(
  mats: KitchenMaterialLibrary,
  scale = 1
): THREE.Group {
  const tomatoGroup = new THREE.Group();

  // 1. Dimpled heirloom tomato body profile
  const profile = [
    new THREE.Vector2(0.0, 0.01),
    new THREE.Vector2(0.08, 0.0),
    new THREE.Vector2(0.145, 0.035),
    new THREE.Vector2(0.175, 0.095),
    new THREE.Vector2(0.165, 0.165),
    new THREE.Vector2(0.11, 0.215),
    new THREE.Vector2(0.045, 0.218),
    new THREE.Vector2(0.0, 0.195), // natural stem dimple at top
  ];
  const bodyGeo = new THREE.LatheGeometry(profile, 32);

  // Subtle 5-lobe organic heirloom ribbing
  const posAttr = bodyGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.01) {
      const theta = Math.atan2(z, x);
      const lobeFactor = 1 + 0.068 * Math.cos(5 * theta) * Math.sin(Math.min(1, y / 0.22) * Math.PI);
      posAttr.setX(i, x * lobeFactor);
      posAttr.setZ(i, z * lobeFactor);
    }
  }
  posAttr.needsUpdate = true;
  bodyGeo.computeVertexNormals();

  const bodyMesh = new THREE.Mesh(bodyGeo, mats.tomatoSkin);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  tomatoGroup.add(bodyMesh);

  // 2. 5-pointed star green calyx sepals & curved stem
  const sepalMat = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    roughness: 0.56,
    metalness: 0.02,
  });
  const stemMat = new THREE.MeshStandardMaterial({
    color: 0x365314,
    roughness: 0.72,
  });

  for (let s = 0; s < 5; s++) {
    const a = (s / 5) * Math.PI * 2 + 0.2;
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.019, 0.095, 6), sepalMat);
    leaf.scale.set(1.25, 1, 0.35);
    leaf.position.set(Math.cos(a) * 0.036, 0.205, Math.sin(a) * 0.036);
    leaf.rotation.order = 'YXZ';
    leaf.rotation.y = -a + Math.PI / 2;
    leaf.rotation.x = 1.18;
    leaf.castShadow = true;
    tomatoGroup.add(leaf);
  }

  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.195, 0),
    new THREE.Vector3(0.008, 0.245, 0.004),
    new THREE.Vector3(0.024, 0.275, 0.015),
  ]);
  const stemMesh = new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 8, 0.011, 6, false), stemMat);
  stemMesh.castShadow = true;
  tomatoGroup.add(stemMesh);

  tomatoGroup.scale.setScalar(scale);
  return tomatoGroup;
}

/**
 * Builds realistic raw 3D grocery prop (used on 3D Market Shelf AND on Cutting Board before chopping!)
 */
export function buildRawIngredientProp3D(
  ingId: string,
  mats: KitchenMaterialLibrary,
  scale = 1
): THREE.Group {
  const g = new THREE.Group();
  const mat = (color: number, roughness = 0.55, metalness = 0.04) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });

  if (ingId === 'tomato') {
    g.add(buildRealisticWholeTomato(mats, 1.05));
  } else if (ingId === 'carrot' || ingId === 'carrot2') {
    const profile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.016, 0.02),
      new THREE.Vector2(0.042, 0.15),
      new THREE.Vector2(0.062, 0.28),
      new THREE.Vector2(0.052, 0.31),
      new THREE.Vector2(0.0, 0.31),
    ];
    const body = new THREE.Mesh(new THREE.LatheGeometry(profile, 18), mat(0xea580c, 0.44));
    body.rotation.z = Math.PI / 2;
    body.position.set(0.14, 0.055, 0);
    body.castShadow = true;
    g.add(body);

    const leafMat = mat(0x16a34a, 0.55);
    for (let i = 0; i < 3; i++) {
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.09, 6), leafMat);
      frond.position.set(-0.18, 0.065 + (i - 1) * 0.015, (i - 1) * 0.015);
      frond.rotation.z = Math.PI / 2 + 0.35;
      g.add(frond);
    }
  } else if (ingId === 'oil' || ingId === 'onion') {
    // Whole copper-skinned onion bulb
    const onionProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.09, 0.015),
      new THREE.Vector2(0.13, 0.075),
      new THREE.Vector2(0.115, 0.145),
      new THREE.Vector2(0.032, 0.19),
      new THREE.Vector2(0.008, 0.235),
      new THREE.Vector2(0.0, 0.24),
    ];
    const bulb = new THREE.Mesh(new THREE.LatheGeometry(onionProfile, 22), mat(0xd97706, 0.45));
    bulb.castShadow = true;
    g.add(bulb);
  } else if (ingId === 'potato') {
    const pot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), mat(0xc89d66, 0.72));
    pot.scale.set(1.32, 0.85, 0.95);
    pot.position.y = 0.095;
    pot.castShadow = true;
    g.add(pot);
  } else if (ingId === 'cucumber') {
    const cuc = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.24, 8, 16), mat(0x15803d, 0.36));
    cuc.rotation.z = Math.PI / 2;
    cuc.position.y = 0.05;
    cuc.castShadow = true;
    g.add(cuc);
  } else if (ingId === 'meat' || ingId === 'chicken' || ingId === 'fillet') {
    const meat = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.13, 1),
      mat(ingId === 'meat' ? 0x991b1b : 0xfecaca, 0.48)
    );
    meat.scale.set(1.35, 0.55, 0.95);
    meat.position.y = 0.07;
    meat.castShadow = true;
    g.add(meat);
  } else if (ingId === 'egg') {
    const eggProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.052, 0.02),
      new THREE.Vector2(0.068, 0.07),
      new THREE.Vector2(0.052, 0.135),
      new THREE.Vector2(0.0, 0.16),
    ];
    [-0.06, 0.06].forEach((ox) => {
      const egg = new THREE.Mesh(new THREE.LatheGeometry(eggProfile, 18), mat(0xfef3c7, 0.28));
      egg.position.set(ox, 0, 0);
      egg.castShadow = true;
      g.add(egg);
    });
  } else if (ingId === 'cheese' || ingId === 'butter') {
    const block = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.09, 0.15),
      mat(ingId === 'cheese' ? 0xf59e0b : 0xfde047, 0.34)
    );
    block.position.y = 0.045;
    block.castShadow = true;
    g.add(block);
  } else if (ingId === 'banana') {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.15, 0.06, 0),
      new THREE.Vector3(-0.04, 0.035, 0.03),
      new THREE.Vector3(0.07, 0.045, 0.03),
      new THREE.Vector3(0.16, 0.095, 0),
    ]);
    const ban = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.036, 10, false), mat(0xfacc15, 0.38));
    ban.castShadow = true;
    g.add(ban);
  } else if (ingId === 'rice' || ingId === 'buckwheat' || ingId === 'oats') {
    const sackColor = ingId === 'buckwheat' ? 0x78350f : ingId === 'oats' ? 0xfef3c7 : 0xf8fafc;
    const sack = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.22, 16), mat(sackColor, 0.78));
    sack.position.y = 0.11;
    sack.castShadow = true;
    g.add(sack);
  } else if (ingId === 'pasta' || ingId === 'lavash') {
    const roll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 0.3, 18),
      mat(ingId === 'pasta' ? 0xfbbf24 : 0xe8c589, 0.52)
    );
    roll.rotation.z = Math.PI / 2;
    roll.position.y = 0.09;
    roll.castShadow = true;
    g.add(roll);
  } else if (ingId === 'honey') {
    const jar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 0.18, 18),
      new THREE.MeshPhysicalMaterial({ color: 0xd97706, roughness: 0.15, transparent: true, opacity: 0.88 })
    );
    jar.position.y = 0.09;
    g.add(jar);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.03, 18), mats.brass);
    lid.position.y = 0.19;
    g.add(lid);
  } else if (ingId === 'herbs' || ingId === 'greens') {
    const leafMat = mat(0x16a34a, 0.48);
    for (let i = 0; i < 6; i++) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), leafMat);
      leaf.scale.set(1.5, 0.3, 0.85);
      leaf.position.set((i - 2.5) * 0.035, 0.04, Math.sin(i) * 0.04);
      leaf.rotation.y = i * 0.6;
      g.add(leaf);
    }
  } else {
    // Milk / yogurt glass bottle
    const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.24, 18), mat(0xf8fafc, 0.25));
    bottle.position.y = 0.12;
    bottle.castShadow = true;
    g.add(bottle);
  }

  g.scale.setScalar(scale);
  return g;
}

export interface MarketShelfRig {
  group: THREE.Group;
  clickableTargets: THREE.Object3D[];
}

/**
 * Architectural 3D Grocery Market Display Rack ("TALABA BOZORI · 3D DO'KON") stocked with clickable 3D produce
 */
export function createMarketShelfRig(mats: KitchenMaterialLibrary): MarketShelfRig {
  const group = new THREE.Group();
  group.position.set(-2.35, 0, -1.28);
  group.rotation.y = 0.26;

  // 1. Stepped pine market counter frame + brass signboard
  const frameBase = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.14, 0.92), mats.crateWood);
  frameBase.position.set(0, 0.07, 0);
  frameBase.castShadow = true;
  frameBase.receiveShadow = true;
  group.add(frameBase);

  const upperTier = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.24, 0.44), mats.crateWood);
  upperTier.position.set(0, 0.24, -0.22);
  upperTier.castShadow = true;
  upperTier.receiveShadow = true;
  group.add(upperTier);

  // Market Signboard Posts & Brass-trimmed Plaque
  [-0.68, 0.68].forEach((px) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.72, 10), mats.brass);
    post.position.set(px, 0.72, -0.38);
    group.add(post);
  });

  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.44, 0.04), mats.marketSign);
  signBoard.position.set(0, 0.94, -0.38);
  group.add(signBoard);

  // Two wooden crates resting on lower and upper shelves
  const crateSpecs: Array<{
    ingId: string;
    x: number;
    y: number;
    z: number;
    label: string;
  }> = [
    { ingId: 'tomato', x: -0.48, y: 0.36, z: -0.22, label: 'Pomidor' },
    { ingId: 'carrot', x: 0.0, y: 0.36, z: -0.22, label: 'Sabzi' },
    { ingId: 'onion', x: 0.48, y: 0.36, z: -0.22, label: 'Piyoz' },
    { ingId: 'potato', x: -0.48, y: 0.14, z: 0.22, label: 'Kartoshka' },
    { ingId: 'meat', x: 0.0, y: 0.14, z: 0.22, label: 'Go‘sht' },
    { ingId: 'egg', x: 0.48, y: 0.14, z: 0.22, label: 'Tuxum' },
  ];

  const clickableTargets: THREE.Object3D[] = [];

  crateSpecs.forEach((spec) => {
    const slotGroup = new THREE.Group();
    slotGroup.position.set(spec.x, spec.y, spec.z);

    // Individual mini wooden basket tray
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.055, 0.34), mats.walnutWood);
    tray.position.y = 0.028;
    tray.receiveShadow = true;
    slotGroup.add(tray);

    // 3D produce prop inside crate (2 tomatoes / carrots / etc.)
    const prop = buildRawIngredientProp3D(spec.ingId, mats, 0.92);
    prop.position.set(-0.04, 0.055, 0);
    slotGroup.add(prop);

    if (spec.ingId === 'tomato' || spec.ingId === 'onion') {
      const second = buildRawIngredientProp3D(spec.ingId, mats, 0.78);
      second.position.set(0.11, 0.055, 0.04);
      slotGroup.add(second);
    }

    // Invisible simplified raycast target proxy tagged with marketIngredientId
    const hitProxy = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.32, 0.36),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitProxy.position.y = 0.16;
    hitProxy.userData.marketIngId = spec.ingId;
    hitProxy.userData.marketLabel = spec.label;
    slotGroup.add(hitProxy);
    clickableTargets.push(hitProxy);

    group.add(slotGroup);
  });

  return { group, clickableTargets };
}

export interface KitchenRangeRig {
  group: THREE.Group;
  burnerKnob: THREE.Group;
  knifePivot: THREE.Group;
  boardWholeAnchor: THREE.Group;
  boardChoppedAnchor: THREE.Group;
  boardHitProxy: THREE.Mesh;
  flameTips: THREE.Mesh[];
  flameInnerRing: THREE.Mesh;
  burnerCenterY: number;
}

/**
 * Architectural Culinary Countertop + Recessed Gas Burner Rig + Animated Chopping Station + Spice Mill
 */
export function createKitchenRangeRig(mats: KitchenMaterialLibrary): KitchenRangeRig {
  const group = new THREE.Group();

  // 1. Stone countertop slab (top surface sits at y = 0)
  const counterGeo = new THREE.BoxGeometry(7.2, 0.34, 4.6);
  const counter = new THREE.Mesh(counterGeo, mats.stoneCounter);
  counter.position.set(0, -0.17, 0);
  counter.receiveShadow = true;
  group.add(counter);

  // 2. Walnut wood front bevel & inlay apron
  const apronGeo = new THREE.BoxGeometry(7.24, 0.14, 0.14);
  const apron = new THREE.Mesh(apronGeo, mats.walnutWood);
  apron.position.set(0, -0.11, 2.31);
  apron.castShadow = true;
  apron.receiveShadow = true;
  group.add(apron);

  const stripGeo = new THREE.BoxGeometry(7.25, 0.022, 0.03);
  const strip = new THREE.Mesh(stripGeo, mats.brass);
  strip.position.set(0, -0.05, 2.375);
  group.add(strip);

  // 3. Recessed black glass stove plate (y = 0.02)
  const stoveBezel = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.045, 2.45), mats.brushedSteel);
  stoveBezel.position.set(0, 0.0225, -0.08);
  stoveBezel.receiveShadow = true;
  group.add(stoveBezel);

  const stoveGlass = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.05, 2.28), mats.castIron);
  stoveGlass.position.set(0, 0.026, -0.08);
  stoveGlass.receiveShadow = true;
  group.add(stoveGlass);

  // 4. Brass gas burner crown & cast-iron diffuser cap
  const burnerPan = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.62, 0.04, 36),
    mats.castIron
  );
  burnerPan.position.set(0, 0.06, -0.1);
  burnerPan.receiveShadow = true;
  group.add(burnerPan);

  const brassCrown = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.4, 0.075, 32),
    mats.brass
  );
  brassCrown.position.set(0, 0.1, -0.1);
  brassCrown.castShadow = true;
  group.add(brassCrown);

  const burnerCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.39, 0.37, 0.035, 32),
    mats.castIron
  );
  burnerCap.position.set(0, 0.15, -0.1);
  burnerCap.castShadow = true;
  group.add(burnerCap);

  // 5. Cast-iron trivet grate
  const grateRing = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.036, 12, 48), mats.castIron);
  grateRing.rotation.x = Math.PI / 2;
  grateRing.position.set(0, 0.17, -0.1);
  grateRing.castShadow = true;
  group.add(grateRing);

  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.46, 0.11, 0),
      new THREE.Vector3(0.66, 0.21, 0),
      new THREE.Vector3(0.92, 0.21, 0),
      new THREE.Vector3(1.06, 0.11, 0),
    ]);
    const armGeo = new THREE.TubeGeometry(armCurve, 16, 0.032, 8, false);
    const arm = new THREE.Mesh(armGeo, mats.castIron);
    arm.position.set(0, 0, -0.1);
    arm.rotation.y = angle;
    arm.castShadow = true;
    group.add(arm);
  }

  // 6. Front knurled gas control dial
  const burnerKnob = new THREE.Group();
  burnerKnob.position.set(0.92, 0.065, 0.86);

  const dialCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.17, 0.03, 28),
    mats.brass
  );
  burnerKnob.add(dialCollar);

  const dialBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.12, 0.09, 24),
    mats.brushedSteel
  );
  dialBody.position.y = 0.055;
  dialBody.castShadow = true;
  burnerKnob.add(dialBody);

  const dialPointer = new THREE.Mesh(
    new THREE.BoxGeometry(0.024, 0.02, 0.11),
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.3, metalness: 0.2 })
  );
  dialPointer.position.set(0, 0.105, -0.025);
  burnerKnob.add(dialPointer);
  group.add(burnerKnob);

  // 7. 3D Gas Flame Ring
  const flameTips: THREE.Mesh[] = [];
  const flameCount = 14;
  const coneGeo = new THREE.ConeGeometry(0.048, 0.22, 10);
  coneGeo.translate(0, 0.11, 0);

  for (let i = 0; i < flameCount; i++) {
    const a = (i / flameCount) * Math.PI * 2;
    const isOuter = i % 2 === 0;
    const tip = new THREE.Mesh(coneGeo, isOuter ? mats.flameBlue : mats.flameAmber);
    const radius = isOuter ? 0.41 : 0.37;
    tip.position.set(Math.cos(a) * radius, 0.125, -0.1 + Math.sin(a) * radius);
    tip.rotation.z = -Math.cos(a) * 0.42;
    tip.rotation.x = Math.sin(a) * 0.42;
    group.add(tip);
    flameTips.push(tip);
  }

  const flameInnerRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.39, 0.024, 10, 36),
    mats.flameBlue
  );
  flameInnerRing.rotation.x = Math.PI / 2;
  flameInnerRing.position.set(0, 0.145, -0.1);
  group.add(flameInnerRing);

  // 8. Interactive Oiled Walnut Cutting Board & Animated Chef Knife Station (front-left)
  const boardGroup = new THREE.Group();
  boardGroup.position.set(-2.05, 0.045, 0.62);
  boardGroup.rotation.y = 0.16;

  const boardSlab = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.085, 1.56), mats.walnutWood);
  boardSlab.castShadow = true;
  boardSlab.receiveShadow = true;
  boardGroup.add(boardSlab);

  const boardInlay = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.088, 0.03), mats.brass);
  boardInlay.position.set(0, 0.002, 0.62);
  boardGroup.add(boardInlay);

  const boardWholeAnchor = new THREE.Group();
  boardWholeAnchor.position.set(-0.08, 0.045, -0.08);
  boardGroup.add(boardWholeAnchor);

  const boardChoppedAnchor = new THREE.Group();
  boardChoppedAnchor.position.set(0.08, 0.045, -0.08);
  boardGroup.add(boardChoppedAnchor);

  // Animated Pivot for Chef Knife (pivots at handle butt so blade chops onto the board center!)
  const knifePivot = new THREE.Group();
  knifePivot.position.set(0.32, 0.11, 0.32);

  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, 0);
  bladeShape.lineTo(0, 0.16);
  bladeShape.lineTo(-0.56, 0.12);
  bladeShape.quadraticCurveTo(-0.72, 0.08, -0.76, 0.0);
  bladeShape.lineTo(0, 0);

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
  const bladeMesh = new THREE.Mesh(bladeGeo, mats.brushedSteel);
  bladeMesh.position.set(-0.02, -0.01, -0.006);
  bladeMesh.rotation.y = Math.PI / 2;
  bladeMesh.castShadow = true;
  knifePivot.add(bladeMesh);

  const knifeBolster = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.06, 0.045), mats.brass);
  knifeBolster.position.set(0, 0.055, 0.01);
  knifePivot.add(knifeBolster);

  const knifeHandle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.038, 0.32, 14),
    mats.castIron
  );
  knifeHandle.rotation.x = Math.PI / 2;
  knifeHandle.position.set(0, 0.065, 0.17);
  knifeHandle.castShadow = true;
  knifePivot.add(knifeHandle);

  // Resting angle on board
  knifePivot.rotation.set(0, -0.22, -1.45);
  boardGroup.add(knifePivot);

  const boardHitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 0.38, 1.6),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  boardHitProxy.position.y = 0.18;
  boardHitProxy.userData.action = 'chop';
  boardGroup.add(boardHitProxy);

  group.add(boardGroup);

  // Copper pepper/cumin mill on right
  const millGroup = new THREE.Group();
  millGroup.position.set(2.12, 0, -0.45);
  const millProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.16, 0.0),
    new THREE.Vector2(0.17, 0.08),
    new THREE.Vector2(0.11, 0.32),
    new THREE.Vector2(0.13, 0.54),
    new THREE.Vector2(0.15, 0.62),
    new THREE.Vector2(0.09, 0.72),
    new THREE.Vector2(0.0, 0.74),
  ];
  const millMesh = new THREE.Mesh(new THREE.LatheGeometry(millProfile, 24), mats.copper);
  millMesh.castShadow = true;
  millGroup.add(millMesh);
  const millFinial = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 16), mats.brass);
  millFinial.position.y = 0.77;
  millGroup.add(millFinial);
  group.add(millGroup);

  // Glass olive oil bottle with golden oil + cork stopper
  const oilGroup = new THREE.Group();
  oilGroup.position.set(2.48, 0, -0.92);
  const bottleProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.18, 0.0),
    new THREE.Vector2(0.19, 0.52),
    new THREE.Vector2(0.075, 0.72),
    new THREE.Vector2(0.068, 0.94),
    new THREE.Vector2(0.082, 0.97),
    new THREE.Vector2(0.06, 0.97),
  ];
  const bottleGlass = new THREE.Mesh(new THREE.LatheGeometry(bottleProfile, 24), mats.oilGlass);
  bottleGlass.castShadow = true;
  oilGroup.add(bottleGlass);

  const goldenOil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.155, 0.16, 0.42, 20),
    new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.2, metalness: 0.05 })
  );
  goldenOil.position.y = 0.23;
  oilGroup.add(goldenOil);

  const cork = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.046, 0.12, 16),
    mats.beechWood
  );
  cork.position.y = 1.0;
  oilGroup.add(cork);
  group.add(oilGroup);

  // 9. Architectural Ceramic Tile Backsplash Wall + Stainless Range Hood + Brass Utensil Rail
  const backsplash = new THREE.Mesh(new THREE.BoxGeometry(7.4, 3.6, 0.16), mats.tileBacksplash);
  backsplash.position.set(0, 1.55, -2.28);
  backsplash.receiveShadow = true;
  group.add(backsplash);

  const wallLedge = new THREE.Mesh(new THREE.BoxGeometry(7.42, 0.09, 0.24), mats.walnutWood);
  wallLedge.position.set(0, 0.045, -2.16);
  wallLedge.receiveShadow = true;
  group.add(wallLedge);

  // Brass hanging rail & mounting brackets
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 2.8, 16), mats.brass);
  rail.rotation.z = Math.PI / 2;
  rail.position.set(1.55, 1.72, -2.12);
  group.add(rail);

  [0.35, 2.75].forEach((bx) => {
    const bracket = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.14, 12), mats.brass);
    bracket.rotation.x = Math.PI / 2;
    bracket.position.set(bx, 1.72, -2.18);
    group.add(bracket);
  });

  [1.05, 1.65, 2.25].forEach((ux, idx) => {
    const hanger = new THREE.Group();
    hanger.position.set(ux, 1.72, -2.1);
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.016, 0.65, 10),
      idx === 1 ? mats.brushedSteel : mats.copper
    );
    stem.position.y = -0.32;
    hanger.add(stem);
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 16, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
      idx === 1 ? mats.brushedSteel : mats.copper
    );
    head.position.y = -0.66;
    hanger.add(head);
    group.add(hanger);
  });

  // Stainless Chimney Range Hood Overhead
  const hoodGroup = new THREE.Group();
  hoodGroup.position.set(0, 2.88, -1.22);

  const hoodCanopy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.65, 1.48, 0.42, 4),
    mats.brushedSteel
  );
  hoodCanopy.rotation.y = Math.PI / 4;
  hoodCanopy.scale.set(1.25, 1, 0.88);
  hoodGroup.add(hoodCanopy);

  const hoodChimney = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.25, 0.64), mats.brushedSteel);
  hoodChimney.position.set(0, 0.78, -0.32);
  hoodGroup.add(hoodChimney);

  const underLightBar = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.03, 0.14),
    new THREE.MeshBasicMaterial({ color: 0xffedd5 })
  );
  underLightBar.position.set(0, -0.21, 0.1);
  hoodGroup.add(underLightBar);
  group.add(hoodGroup);

  return {
    group,
    burnerKnob,
    knifePivot,
    boardWholeAnchor,
    boardChoppedAnchor,
    boardHitProxy,
    flameTips,
    flameInnerRing,
    burnerCenterY: 0.22,
  };
}

export interface CookingVesselRig {
  potGroup: THREE.Group;
  brothSurface: THREE.Mesh;
  spoonPivot: THREE.Group;
  ladlePivot: THREE.Group;
  ladleScoopFood: THREE.Mesh;
  plateGroup: THREE.Group;
  plateFoodAnchor: THREE.Group;
  interiorAnchor: THREE.Group;
}

/**
 * Heavy Cast-Iron Qozon + Wooden Stirrer + Shiny Steel & Brass Cho'mich (Scooping Ladle) + Uzbek Laghan Plate
 */
export function createCookingVessel(mats: KitchenMaterialLibrary): CookingVesselRig {
  const potGroup = new THREE.Group();
  potGroup.position.set(0, 0.22, -0.1);

  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.3, 2.3),
    new THREE.MeshBasicMaterial({
      map: mats.shadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = -0.155;
  potGroup.add(contactShadow);

  const outerProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.66, 0.0),
    new THREE.Vector2(0.84, 0.14),
    new THREE.Vector2(0.98, 0.42),
    new THREE.Vector2(1.03, 0.72),
    new THREE.Vector2(1.09, 0.76),
    new THREE.Vector2(1.09, 0.81),
    new THREE.Vector2(0.98, 0.81),
    new THREE.Vector2(0.93, 0.72),
    new THREE.Vector2(0.86, 0.38),
    new THREE.Vector2(0.7, 0.12),
    new THREE.Vector2(0.0, 0.07),
  ];
  const potLathe = new THREE.Mesh(new THREE.LatheGeometry(outerProfile, 48), mats.enamelPotOuter);
  potLathe.castShadow = true;
  potLathe.receiveShadow = true;
  potGroup.add(potLathe);

  const copperRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.74, 0.67, 0.065, 42),
    mats.copper
  );
  copperRing.position.y = 0.035;
  potGroup.add(copperRing);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.035, 0.034, 14, 48), mats.brushedSteel);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.79;
  potGroup.add(rim);

  [-1, 1].forEach((side) => {
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 1.0, 0.62, -0.18),
      new THREE.Vector3(side * 1.24, 0.67, -0.12),
      new THREE.Vector3(side * 1.26, 0.67, 0.12),
      new THREE.Vector3(side * 1.0, 0.62, 0.18),
    ]);
    const handleMesh = new THREE.Mesh(
      new THREE.TubeGeometry(handleCurve, 20, 0.038, 10, false),
      mats.brushedSteel
    );
    handleMesh.castShadow = true;
    potGroup.add(handleMesh);

    const mount = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.44), mats.brass);
    mount.position.set(side * 1.01, 0.62, 0);
    potGroup.add(mount);
  });

  const brothGeo = new THREE.CircleGeometry(0.86, 40);
  brothGeo.rotateX(-Math.PI / 2);
  const brothSurface = new THREE.Mesh(brothGeo, mats.broth);
  brothSurface.position.y = 0.34;
  brothSurface.receiveShadow = true;
  potGroup.add(brothSurface);

  const interiorAnchor = new THREE.Group();
  interiorAnchor.position.y = 0.36;
  potGroup.add(interiorAnchor);

  // Wooden Chef Spoon (pivots inside pot for gentle stirring)
  const spoonPivot = new THREE.Group();
  spoonPivot.position.set(-0.34, 0.74, 0.14);
  spoonPivot.rotation.z = 0.42;
  spoonPivot.rotation.x = 0.14;

  const spoonShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.03, 1.32, 14),
    mats.beechWood
  );
  spoonShaft.position.y = 0.24;
  spoonShaft.castShadow = true;
  spoonPivot.add(spoonShaft);

  const spoonBowl = new THREE.Mesh(
    new THREE.SphereGeometry(0.135, 18, 14),
    mats.beechWood
  );
  spoonBowl.scale.set(0.82, 0.32, 1.25);
  spoonBowl.position.y = -0.4;
  spoonBowl.rotation.x = 0.45;
  spoonBowl.castShadow = true;
  spoonPivot.add(spoonBowl);
  potGroup.add(spoonPivot);

  // 7b. Genuine Deep Steel & Brass Uzbek Cho'mich (Scooping Ladle)
  const ladlePivot = new THREE.Group();
  ladlePivot.position.set(0.75, 0.92, 0.24);

  const ladleCupGroup = new THREE.Group();
  const ladleBowl = new THREE.Mesh(
    new THREE.SphereGeometry(0.21, 22, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    mats.brushedSteel
  );
  ladleBowl.material.side = THREE.DoubleSide;
  ladleBowl.castShadow = true;
  ladleCupGroup.add(ladleBowl);

  const ladleRim = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.015, 8, 28), mats.brass);
  ladleRim.rotation.x = Math.PI / 2;
  ladleCupGroup.add(ladleRim);

  // Hot food mound carried inside the Cho'mich when scooping to the plate!
  const ladleScoopFood = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 })
  );
  ladleScoopFood.scale.set(1, 0.65, 1);
  ladleScoopFood.position.y = -0.02;
  ladleScoopFood.visible = false;
  ladleCupGroup.add(ladleScoopFood);

  ladlePivot.add(ladleCupGroup);

  // Long angled Cho'mich stem + walnut grip
  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.18, -0.01, 0),
    new THREE.Vector3(0.26, 0.25, 0),
    new THREE.Vector3(0.38, 0.85, 0),
    new THREE.Vector3(0.42, 1.15, 0),
  ]);
  const ladleStem = new THREE.Mesh(
    new THREE.TubeGeometry(neckCurve, 18, 0.019, 8, false),
    mats.brushedSteel
  );
  ladleStem.castShadow = true;
  ladlePivot.add(ladleStem);

  const ladleGrip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.028, 0.34, 14),
    mats.walnutWood
  );
  ladleGrip.position.set(0.42, 1.12, 0);
  ladleGrip.rotation.z = -0.14;
  ladlePivot.add(ladleGrip);

  potGroup.add(ladlePivot);

  // 8. Uzbek Glazed Ceramic Serving Laghan Plate
  const plateGroup = new THREE.Group();
  plateGroup.position.set(1.75, 0.01, 0.88);
  plateGroup.scale.setScalar(0.92);

  const plateProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.54, 0.0),
    new THREE.Vector2(0.76, 0.08),
    new THREE.Vector2(0.95, 0.22),
    new THREE.Vector2(0.98, 0.24),
    new THREE.Vector2(0.94, 0.26),
    new THREE.Vector2(0.73, 0.12),
    new THREE.Vector2(0.48, 0.055),
    new THREE.Vector2(0.0, 0.05),
  ];
  const plateMesh = new THREE.Mesh(new THREE.LatheGeometry(plateProfile, 44), mats.ceramicPlate);
  plateMesh.castShadow = true;
  plateMesh.receiveShadow = true;
  plateGroup.add(plateMesh);

  const plateFoodAnchor = new THREE.Group();
  plateFoodAnchor.position.y = 0.07;
  plateGroup.add(plateFoodAnchor);

  return {
    potGroup,
    brothSurface,
    spoonPivot,
    ladlePivot,
    ladleScoopFood,
    plateGroup,
    plateFoodAnchor,
    interiorAnchor,
  };
}

/**
 * Builds rich chopped/sliced 3D ingredient pieces (used both on Cutting Board after chopping & inside the Qozon!)
 */
export function buildIngredient3DMesh(
  mealKey: string,
  ingId: string,
  indexOffset: number,
  mats?: KitchenMaterialLibrary
): THREE.Group {
  const g = new THREE.Group();
  const angle = indexOffset * 1.65;
  const dist = 0.22 + (indexOffset % 3) * 0.14;
  const targetX = Math.cos(angle) * dist;
  const targetZ = Math.sin(angle) * dist;

  g.userData.targetPos = new THREE.Vector3(targetX, 0.04 + (indexOffset % 2) * 0.04, targetZ);
  g.userData.phase = indexOffset * 1.3;

  const mat = (color: number, roughness = 0.55, metalness = 0.04) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });

  if (ingId === 'carrot' || ingId === 'carrot2') {
    const carrotMat = mat(0xea580c, 0.45);
    for (let i = 0; i < 6; i++) {
      const piece =
        ingId === 'carrot2'
          ? new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.035, 16), carrotMat)
          : new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.04, 0.22), carrotMat);
      piece.position.set(
        (i - 2.5) * 0.055,
        (i % 2) * 0.03,
        Math.sin(i * 1.7) * 0.08
      );
      piece.rotation.set(0.3 * i, 0.7 * i, 0.2);
      piece.castShadow = true;
      g.add(piece);
    }
  } else if (ingId === 'oil' || ingId === 'onion') {
    const onionMat = new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      roughness: 0.35,
      transparent: true,
      opacity: 0.9,
    });
    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.018, 10, 22), onionMat);
      ring.rotation.set(Math.PI / 2 + (i - 1.5) * 0.25, i * 0.5, 0);
      ring.position.set((i - 1.5) * 0.06, i * 0.025, Math.cos(i) * 0.05);
      ring.castShadow = true;
      g.add(ring);
    }
  } else if (ingId === 'meat' || ingId === 'chicken' || ingId === 'fillet') {
    const meatMat = mat(0x9a491c, 0.52);
    const searMat = mat(0x6b2f10, 0.68);
    for (let i = 0; i < 4; i++) {
      const chunk = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.11, 1),
        i % 2 === 0 ? meatMat : searMat
      );
      chunk.scale.set(1.2, 0.75, 0.95);
      chunk.position.set((i - 1.5) * 0.11, (i % 2) * 0.04, Math.sin(i * 2) * 0.08);
      chunk.rotation.set(i * 0.4, i * 0.9, 0.2);
      chunk.castShadow = true;
      g.add(chunk);
    }
  } else if (ingId === 'rice' || ingId === 'buckwheat' || ingId === 'oats') {
    const domeColor =
      ingId === 'buckwheat' ? 0x7c4a26 : ingId === 'oats' ? 0xf3e8d2 : 0xfdf5e2;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      mat(domeColor, 0.72)
    );
    dome.scale.set(1.15, 0.65, 1.15);
    dome.castShadow = true;
    g.add(dome);

    const accentMat = mat(ingId === 'rice' ? 0x5c3a21 : 0xd97706, 0.5);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const speck = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.025, 4, 8), accentMat);
      speck.position.set(Math.cos(a) * 0.18, 0.14 + (i % 3) * 0.02, Math.sin(a) * 0.18);
      speck.rotation.set(a, i, 0.6);
      g.add(speck);
    }
    if (mealKey === 'osh' && ingId === 'rice') {
      const garlic = new THREE.Mesh(
        new THREE.SphereGeometry(0.095, 16, 14),
        mat(0xf5ead8, 0.62)
      );
      garlic.scale.set(1, 0.88, 1);
      garlic.position.set(0, 0.22, 0);
      garlic.castShadow = true;
      g.add(garlic);
    }
  } else if (ingId === 'pasta') {
    const pastaMat = mat(0xf6c453, 0.48);
    for (let i = 0; i < 6; i++) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.08, 0, 0),
        new THREE.Vector3(0, 0.06, 0.04),
        new THREE.Vector3(0.08, 0, 0),
      ]);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.028, 10, false), pastaMat);
      tube.position.set((i - 2.5) * 0.06, (i % 2) * 0.04, Math.cos(i * 1.4) * 0.1);
      tube.rotation.set(i * 0.5, i * 1.1, i * 0.3);
      tube.castShadow = true;
      g.add(tube);
    }
  } else if (ingId === 'egg') {
    const white = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.22, 0.032, 22),
      mat(0xf8fafc, 0.3)
    );
    white.scale.set(1.15, 1, 0.92);
    g.add(white);
    const yolk = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 18, 14),
      mat(0xf59e0b, 0.18)
    );
    yolk.scale.set(1, 0.65, 1);
    yolk.position.y = 0.025;
    g.add(yolk);
  } else if (ingId === 'cheese' || ingId === 'butter') {
    const cheeseMat = mat(0xfbbf24, 0.35);
    for (let i = 0; i < (ingId === 'butter' ? 1 : 4); i++) {
      const piece = new THREE.Mesh(
        new THREE.BoxGeometry(ingId === 'butter' ? 0.18 : 0.14, 0.055, 0.12),
        cheeseMat
      );
      piece.position.set((i - 1.5) * 0.07, i * 0.02, Math.sin(i) * 0.06);
      piece.rotation.y = i * 0.6;
      piece.castShadow = true;
      g.add(piece);
    }
  } else if (ingId === 'tomato') {
    // Detailed cross-section juicy tomato slices WITH seeded locules texture!
    const skinMat = mats ? mats.tomatoSkin : mat(0xdc2626, 0.25);
    const sliceTopMat = mats ? mats.tomatoSlice : mat(0xef4444, 0.2);
    for (let i = 0; i < 4; i++) {
      const slice = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.032, 24), [
        skinMat,
        sliceTopMat,
        sliceTopMat,
      ]);
      slice.position.set((i - 1.5) * 0.09, i * 0.024, Math.sin(i * 1.6) * 0.06);
      slice.rotation.x = 0.22 * (i - 1);
      slice.castShadow = true;
      g.add(slice);
    }
  } else if (ingId === 'cucumber') {
    const rimMat = mat(0x14532d, 0.38);
    const sliceFace = mats ? mats.cucumberSlice : mat(0xbbf7d0, 0.32);
    for (let i = 0; i < 5; i++) {
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.026, 20), [
        rimMat,
        sliceFace,
        sliceFace,
      ]);
      coin.position.set((i - 2) * 0.065, i * 0.02, Math.cos(i) * 0.07);
      coin.rotation.set(0.25, i * 0.8, 0.18);
      g.add(coin);
    }
  } else if (ingId === 'herbs' || ingId === 'greens') {
    const greenMat = mat(0x22c55e, 0.48);
    for (let i = 0; i < 5; i++) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), greenMat);
      leaf.scale.set(1.5, 0.3, 0.8);
      leaf.position.set((i - 2) * 0.065, i * 0.02, Math.cos(i) * 0.08);
      leaf.rotation.set(0.3, i * 0.8, 0.2);
      g.add(leaf);
    }
  } else if (ingId === 'lavash') {
    const wrapMat = mat(0xe8c589, 0.65);
    const grillMat = mat(0x78350f, 0.8);
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.105, 0.48, 20), wrapMat);
    wrap.rotation.z = Math.PI / 2;
    wrap.rotation.y = 0.3;
    wrap.castShadow = true;
    g.add(wrap);
    for (let s = -1; s <= 1; s++) {
      const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.111, 0.008, 6, 20), grillMat);
      stripe.rotation.y = Math.PI / 2 + 0.3;
      stripe.position.x = s * 0.11;
      g.add(stripe);
    }
  } else if (ingId === 'banana') {
    const banMat = mat(0xfef08a, 0.38);
    const rindMat = mat(0xeab308, 0.5);
    for (let i = 0; i < 5; i++) {
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.032, 18), banMat);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.008, 6, 18), rindMat);
      rim.rotation.x = Math.PI / 2;
      coin.add(rim);
      coin.position.set((i - 2) * 0.07, i * 0.02, Math.sin(i * 1.3) * 0.07);
      coin.rotation.x = 0.35;
      g.add(coin);
    }
  } else if (ingId === 'honey') {
    const honeyMat = new THREE.MeshPhysicalMaterial({
      color: 0xd97706,
      roughness: 0.12,
      metalness: 0.05,
      transparent: true,
      opacity: 0.88,
    });
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.18, 0.08, -0.05),
      new THREE.Vector3(-0.04, 0.11, 0.1),
      new THREE.Vector3(0.1, 0.09, -0.08),
      new THREE.Vector3(0.18, 0.07, 0.06),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.022, 8, false), honeyMat));
  } else if (ingId === 'potato') {
    const potMat = mat(0xe3c28d, 0.65);
    for (let i = 0; i < 4; i++) {
      const cube = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.11), potMat);
      cube.position.set((i - 1.5) * 0.09, (i % 2) * 0.03, Math.sin(i * 1.5) * 0.08);
      cube.rotation.set(i * 0.4, i * 0.7, 0.2);
      cube.castShadow = true;
      g.add(cube);
    }
  } else {
    const cream = new THREE.Mesh(
      new THREE.TorusGeometry(0.16, 0.035, 10, 24),
      mat(0xf8fafc, 0.22)
    );
    cream.rotation.x = Math.PI / 2;
    g.add(cream);
  }

  return g;
}

/**
 * Builds rich finished 3D culinary plating presentation on the Uzbek Laghan for all 6 meals
 */
export function buildPlatedDishSculpture(
  mealKey: string,
  mats?: KitchenMaterialLibrary
): THREE.Group {
  const g = new THREE.Group();
  const m = (c: number, r = 0.5) => new THREE.MeshStandardMaterial({ color: c, roughness: r });

  if (mealKey === 'osh') {
    const mound = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 28, 18, 0, Math.PI * 2, 0, Math.PI / 2),
      m(0xf7e1a8, 0.68)
    );
    mound.scale.set(1.15, 0.68, 1.15);
    mound.castShadow = true;
    g.add(mound);

    const carrotMat = m(0xea580c, 0.48);
    const meatMat = m(0x7c2d12, 0.58);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.085, 1), meatMat);
      chunk.position.set(Math.cos(a) * 0.28, 0.21, Math.sin(a) * 0.28);
      chunk.castShadow = true;
      g.add(chunk);

      const baton = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.025, 0.16), carrotMat);
      baton.position.set(Math.cos(a + 0.3) * 0.34, 0.17, Math.sin(a + 0.3) * 0.34);
      baton.rotation.y = a;
      g.add(baton);
    }

    const garlic = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 14), m(0xf8efe0, 0.55));
    garlic.position.y = 0.38;
    garlic.castShadow = true;
    g.add(garlic);

    // Side sliced tomatoes (Achichuk garnish)
    if (mats) {
      for (let t = 0; t < 3; t++) {
        const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.024, 20), [
          mats.tomatoSkin,
          mats.tomatoSlice,
          mats.tomatoSlice,
        ]);
        sl.position.set(-0.42 + t * 0.11, 0.08 + t * 0.012, 0.34);
        sl.rotation.x = 0.32;
        g.add(sl);
      }
    }
  } else if (mealKey === 'lavash') {
    const wrapMat = m(0xe6be7e, 0.62);
    const charMat = m(0x6b2f10, 0.8);
    [-0.14, 0.14].forEach((zOff, idx) => {
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.13, 0.72, 24), wrapMat);
      roll.rotation.z = Math.PI / 2;
      roll.rotation.y = idx === 0 ? 0.25 : -0.18;
      roll.position.set(0, 0.14, zOff);
      roll.castShadow = true;
      g.add(roll);
      for (let s = -2; s <= 2; s++) {
        const mark = new THREE.Mesh(new THREE.TorusGeometry(0.141, 0.009, 6, 22), charMat);
        mark.rotation.y = Math.PI / 2 + (idx === 0 ? 0.25 : -0.18);
        mark.position.set(s * 0.11, 0.14, zOff);
        g.add(mark);
      }
    });
    // Fresh realistic tomato & cucumber slices beside the lavash!
    if (mats) {
      const tom = buildRealisticWholeTomato(mats, 0.85);
      tom.position.set(0.36, 0.04, 0.24);
      g.add(tom);

      const cuc = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.025, 18), [
        m(0x14532d, 0.4),
        mats.cucumberSlice,
        mats.cucumberSlice,
      ]);
      cuc.position.set(-0.34, 0.06, 0.28);
      cuc.rotation.x = 0.2;
      g.add(cuc);
    }
  } else if (mealKey === 'makaron') {
    const pastaMat = m(0xf6c453, 0.46);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const r = (i % 3) * 0.15;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.08, 0, 0),
        new THREE.Vector3(0, 0.06, 0.04),
        new THREE.Vector3(0.08, 0, 0),
      ]);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.03, 10, false), pastaMat);
      tube.position.set(Math.cos(a) * r, 0.09 + (i % 2) * 0.045, Math.sin(a) * r);
      tube.rotation.set(i * 0.4, a, i * 0.2);
      tube.castShadow = true;
      g.add(tube);
    }
    const white = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.028, 22), m(0xf8fafc, 0.28));
    white.position.y = 0.16;
    g.add(white);
    const yolk = new THREE.Mesh(new THREE.SphereGeometry(0.09, 18, 14), m(0xf59e0b, 0.18));
    yolk.scale.set(1, 0.6, 1);
    yolk.position.y = 0.19;
    g.add(yolk);
  } else {
    const baseColor =
      mealKey === 'grechka'
        ? 0x7c4a26
        : mealKey === 'shorva'
        ? 0xeab308
        : 0xf4ebd9;
    const base = new THREE.Mesh(
      new THREE.SphereGeometry(0.52, 26, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      m(baseColor, mealKey === 'shorva' ? 0.2 : 0.62)
    );
    base.scale.set(1.12, mealKey === 'shorva' ? 0.35 : 0.6, 1.12);
    base.castShadow = true;
    g.add(base);

    const garnishMat = m(mealKey === 'ovsiyanka' ? 0xfacc15 : 0x16a34a, 0.42);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const gMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.028, 14), garnishMat);
      gMesh.position.set(Math.cos(a) * 0.24, 0.2, Math.sin(a) * 0.24);
      gMesh.rotation.x = 0.25;
      g.add(gMesh);
    }
    if (mealKey === 'grechka') {
      const fillet = new THREE.Mesh(new THREE.DodecahedronGeometry(0.12, 1), m(0xb45309, 0.5));
      fillet.scale.set(1.4, 0.55, 1.0);
      fillet.position.set(0, 0.26, 0);
      g.add(fillet);
    }
  }

  return g;
}
