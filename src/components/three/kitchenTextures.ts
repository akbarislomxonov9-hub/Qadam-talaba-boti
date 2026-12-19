import * as THREE from 'three';

function createCanvas(size = 512): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Honed dark basalt / terrazzo culinary stone countertop texture
 */
export function createStoneCounterTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createCanvas(size);

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#1f242c');
  grad.addColorStop(0.5, '#262c36');
  grad.addColorStop(1, '#1b2027');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.6 + rand() * 2.1;
    const light = rand() > 0.45;
    ctx.fillStyle = light
      ? `rgba(148, 163, 184, ${0.03 + rand() * 0.08})`
      : `rgba(15, 23, 42, ${0.08 + rand() * 0.14})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(212, 180, 131, 0.07)';
  ctx.lineWidth = 1.4;
  for (let v = 0; v < 7; v++) {
    ctx.beginPath();
    let vx = rand() * size;
    let vy = rand() * size;
    ctx.moveTo(vx, vy);
    for (let s = 0; s < 6; s++) {
      vx += (rand() - 0.35) * 95;
      vy += (rand() - 0.35) * 95;
      ctx.lineTo(vx, vy);
    }
    ctx.stroke();
  }

  return finalizeColorTexture(canvas, anisotropy, 2, 2);
}

/**
 * Rich oiled walnut butcher-block wood texture
 */
export function createWoodGrainTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createCanvas(size);

  ctx.fillStyle = '#5c3820';
  ctx.fillRect(0, 0, size, size);

  const plankHeight = size / 6;
  const tones = ['#6a4227', '#56331c', '#74492c', '#4e2e19', '#674025', '#5d371e'];

  for (let p = 0; p < 6; p++) {
    const y0 = p * plankHeight;
    ctx.fillStyle = tones[p % tones.length];
    ctx.fillRect(0, y0, size, plankHeight - 1);

    for (let f = 0; f < 46; f++) {
      const fy = y0 + (f / 46) * plankHeight;
      ctx.strokeStyle =
        f % 3 === 0 ? 'rgba(32, 16, 6, 0.22)' : 'rgba(180, 120, 72, 0.14)';
      ctx.lineWidth = 1 + (f % 2);
      ctx.beginPath();
      ctx.moveTo(0, fy);
      for (let x = 0; x <= size; x += 32) {
        const wave = Math.sin(x * 0.025 + p * 1.7 + f * 0.4) * 2.2;
        ctx.lineTo(x, fy + wave);
      }
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(20, 10, 4, 0.45)';
    ctx.fillRect(0, y0 + plankHeight - 1.5, size, 1.5);
  }

  return finalizeColorTexture(canvas, anisotropy);
}

/**
 * Light pine market crate wood slats texture
 */
export function createCrateWoodTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size);
  ctx.fillStyle = '#b6895b';
  ctx.fillRect(0, 0, size, size);

  const slats = 4;
  const slatH = size / slats;
  for (let s = 0; s < slats; s++) {
    const y0 = s * slatH;
    ctx.fillStyle = s % 2 === 0 ? '#be9263' : '#a97d4f';
    ctx.fillRect(0, y0, size, slatH - 2);
    for (let g = 0; g < 18; g++) {
      ctx.strokeStyle = g % 2 === 0 ? 'rgba(92, 54, 24, 0.16)' : 'rgba(255, 224, 185, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, y0 + (g / 18) * slatH);
      ctx.lineTo(size, y0 + (g / 18) * slatH + Math.sin(g + s) * 2);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(54, 30, 12, 0.5)';
    ctx.fillRect(0, y0 + slatH - 2, size, 2);
  }
  return finalizeColorTexture(canvas, anisotropy);
}

/**
 * Brushed stainless steel radial/linear texture
 */
export function createBrushedMetalTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size);

  ctx.fillStyle = '#c4cbd4';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    const v = 175 + Math.floor(Math.sin(y * 0.45) * 24 + (y % 5) * 4);
    ctx.fillStyle = `rgb(${v}, ${v + 4}, ${v + 9})`;
    ctx.fillRect(0, y, size, 1.5);
  }

  return finalizeColorTexture(canvas, anisotropy, 2, 2);
}

/**
 * Traditional Uzbek ceramic Laghan/plate glazed pattern
 */
export function createUzbekCeramicTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createCanvas(size);
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#f8f5ec';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#1e3a8a';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.44, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#0f766e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.39, 0, Math.PI * 2);
  ctx.stroke();

  const petals = 24;
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2;
    const px = cx + Math.cos(a) * size * 0.415;
    const py = cy + Math.sin(a) * size * 0.415;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(a);
    ctx.fillStyle = i % 2 === 0 ? '#d97706' : '#0284c7';
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.strokeStyle = 'rgba(30, 58, 138, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.24, 0, Math.PI * 2);
  ctx.stroke();

  return finalizeColorTexture(canvas, anisotropy);
}

/**
 * Warm architectural ceramic tile backsplash texture
 */
export function createTileBacksplashTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createCanvas(size);

  ctx.fillStyle = '#1b222c';
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const tileH = size / rows;
  const tileW = size / cols;
  const grout = 4;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (tileW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * tileW + offset;
      const y = r * tileH;
      const shade = 36 + ((r * 7 + c * 11) % 10);
      const grad = ctx.createLinearGradient(x, y, x + tileW, y + tileH);
      grad.addColorStop(0, `rgb(${shade + 8}, ${shade + 14}, ${shade + 22})`);
      grad.addColorStop(1, `rgb(${shade}, ${shade + 4}, ${shade + 10})`);
      ctx.fillStyle = grad;
      ctx.fillRect(x + grout / 2, y + grout / 2, tileW - grout, tileH - grout);

      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(x + grout / 2, y + grout / 2, tileW - grout, 2);
    }
  }

  return finalizeColorTexture(canvas, anisotropy, 2, 1.5);
}

/**
 * Realistic Tomato Exterior Skin Texture (rich crimson-scarlet gradient + subtle vertical veining + stem blush)
 */
export function createTomatoSkinTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size);

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#c2410c'); // shoulder near stem slightly sun-kissed orange-red
  grad.addColorStop(0.22, '#dc2626');
  grad.addColorStop(0.6, '#b91c1c');
  grad.addColorStop(1, '#991b1b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Faint natural skin mottling & vertical lobe highlights
  for (let i = 0; i < 6; i++) {
    const x = (i / 6) * size + 16;
    const lobeGrad = ctx.createLinearGradient(x - 14, 0, x + 14, 0);
    lobeGrad.addColorStop(0, 'rgba(255,255,255,0)');
    lobeGrad.addColorStop(0.5, 'rgba(254, 202, 202, 0.14)');
    lobeGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = lobeGrad;
    ctx.fillRect(x - 14, 0, 28, size);
  }

  for (let d = 0; d < 280; d++) {
    ctx.fillStyle = d % 2 === 0 ? 'rgba(255,220,180,0.06)' : 'rgba(120,10,10,0.08)';
    ctx.beginPath();
    ctx.arc((d * 73) % size, (d * 139) % size, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeColorTexture(canvas, anisotropy);
}

/**
 * Realistic Sliced Tomato Cross-Section Texture (outer wall, radiating pith septa, wet gel locules & golden seeds)
 */
export function createTomatoSliceTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size);
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.46;

  // Outer crimson skin ring & fleshy pericarp
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.92, 0, Math.PI * 2);
  ctx.fill();

  // 5 juicy seed gel pockets (locules)
  const pockets = 5;
  for (let i = 0; i < pockets; i++) {
    const a = (i / pockets) * Math.PI * 2;
    const px = cx + Math.cos(a) * r * 0.5;
    const py = cy + Math.sin(a) * r * 0.5;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(a);
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.24, r * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(254, 150, 120, 0.35)';
    ctx.beginPath();
    ctx.ellipse(-4, -3, r * 0.16, r * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();

    // Golden tomato seeds nestled in each locule
    ctx.fillStyle = '#fde68a';
    for (let s = -2; s <= 2; s++) {
      ctx.beginPath();
      ctx.ellipse(s * 5, (s % 2) * 5 - 2, 3.6, 2.0, s * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Pale pinkish-cream central pith star
  ctx.fillStyle = '#fca5a5';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.22, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < pockets; i++) {
    const a = ((i + 0.5) / pockets) * Math.PI * 2;
    ctx.strokeStyle = '#f87171';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * r * 0.85, cy + Math.sin(a) * r * 0.85);
    ctx.stroke();
  }

  return finalizeColorTexture(canvas, anisotropy);
}

/**
 * Crisp Cucumber Slice Cross-Section Texture
 */
export function createCucumberSliceTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = createCanvas(size);
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.48;

  ctx.fillStyle = '#14532d';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#dcfce7';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.9, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#bbf7d0';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.52, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f0fdf4';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(cx + Math.cos(a) * r * 0.28, cy + Math.sin(a) * r * 0.28, 4, 2, a, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeColorTexture(canvas, anisotropy);
}

/**
 * Clean 3D Grocery Market Chalkboard / Brass Signboard Texture
 */
export function createMarketSignTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createCanvas(size);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 10;
  ctx.strokeRect(16, 16, size - 32, size - 32);

  ctx.fillStyle = '#fef3c7';
  ctx.font = 'bold 54px Plus Jakarta Sans, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TALABA BOZORI', size / 2, 160);

  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 34px Plus Jakarta Sans, sans-serif';
  ctx.fillText('3D DO‘KON RASTASI', size / 2, 230);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '26px Plus Jakarta Sans, sans-serif';
  ctx.fillText('Masalliq tanlang → To‘g‘rang → Pishiring', size / 2, 320);

  return finalizeColorTexture(canvas, anisotropy);
}

/**
 * Soft circular radial gradient sprite for steam clouds and contact shadows
 */
export function createSoftRadialTexture(
  innerRgba: string,
  midRgba: string,
  outerRgba: string
): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = createCanvas(size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(0.45, midRgba);
  grad.addColorStop(1, outerRgba);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Realistic Raw Meat / Chicken / Sausage Texture with organic fat marbling veins
 */
export function createRawMeatTexture(
  anisotropy: number,
  kind: 'beef' | 'chicken' | 'sausage' = 'beef'
): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size);

  if (kind === 'beef') {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#7f1d1d');
    grad.addColorStop(0.5, '#991b1b');
    grad.addColorStop(1, '#6b1414');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Fine muscle fiber striations
    for (let y = 0; y < size; y += 3) {
      ctx.strokeStyle = y % 6 === 0 ? 'rgba(220, 80, 80, 0.22)' : 'rgba(60, 8, 8, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= size; x += 24) {
        ctx.lineTo(x, y + Math.sin(x * 0.04 + y * 0.08) * 3);
      }
      ctx.stroke();
    }

    // Creamy white marbling veins
    let seed = 101;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    ctx.strokeStyle = 'rgba(254, 242, 242, 0.72)';
    for (let v = 0; v < 14; v++) {
      ctx.lineWidth = 1.4 + rand() * 3.2;
      ctx.beginPath();
      let vx = rand() * size;
      let vy = rand() * size;
      ctx.moveTo(vx, vy);
      for (let s = 0; s < 5; s++) {
        vx += (rand() - 0.35) * 65;
        vy += (rand() - 0.5) * 48;
        ctx.quadraticCurveTo(vx - 12, vy + 8, vx, vy);
      }
      ctx.stroke();
    }
  } else if (kind === 'chicken') {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#fbcfe8');
    grad.addColorStop(0.5, '#f9b8c0');
    grad.addColorStop(1, '#f3a6ae');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 4) {
      ctx.strokeStyle = y % 8 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(219, 112, 128, 0.18)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= size; x += 28) {
        ctx.lineTo(x, y + Math.cos(x * 0.03 + y * 0.06) * 2.5);
      }
      ctx.stroke();
    }
  } else {
    // Smoked sausage / kolbasa cross-section texture with fat specks
    ctx.fillStyle = '#c24148';
    ctx.fillRect(0, 0, size, size);
    let seed = 313;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 241, 242, 0.65)' : 'rgba(159, 18, 57, 0.32)';
      ctx.beginPath();
      ctx.ellipse(
        rand() * size,
        rand() * size,
        3 + rand() * 8,
        2 + rand() * 5,
        rand() * Math.PI,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
  }

  return finalizeColorTexture(canvas, anisotropy);
}

