import * as THREE from 'three';

export interface SafeRendererResult {
  renderer: THREE.WebGLRenderer;
  isSoftwareGl: boolean;
}

let cachedWebGL2Unavailable = false;
let hasEverCreatedWebGL2 = false;
let cachedIsSoftwareGl: boolean | null = null;

function readIsSoftwareGl(gl: WebGL2RenderingContext): boolean {
  if (cachedIsSoftwareGl !== null) return cachedIsSoftwareGl;
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    cachedIsSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    cachedIsSoftwareGl = true;
  }
  return cachedIsSoftwareGl;
}

/**
 * Safely creates a Three.js WebGLRenderer using a pre-validated WebGL2 context.
 * Avoids throwing/logging THREE.WebGLRenderer errors on legacy GPUs (e.g. Intel HD D3D9Ex)
 * and eliminates the throwaway probe context that previously consumed an extra GPU slot.
 */
export function createSafeWebGLRenderer(): SafeRendererResult | null {
  if (cachedWebGL2Unavailable || typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  const preventErrorEvent = (e: Event) => {
    e.preventDefault();
  };
  canvas.addEventListener('webglcontextcreationerror', preventErrorEvent, false);

  const attempts: boolean[] =
    cachedIsSoftwareGl === true ? [false] : [true, false];

  let gl: WebGL2RenderingContext | null = null;
  let usedAntialias = false;

  for (const antialias of attempts) {
    try {
      const ctx = canvas.getContext('webgl2', {
        antialias,
        alpha: false,
        depth: true,
        stencil: false,
        preserveDrawingBuffer: false,
        failIfMajorPerformanceCaveat: false,
        powerPreference: 'default',
      });
      if (ctx && !ctx.isContextLost()) {
        gl = ctx;
        usedAntialias = antialias;
        break;
      }
    } catch {
      gl = null;
    }
  }

  canvas.removeEventListener('webglcontextcreationerror', preventErrorEvent, false);

  if (!gl) {
    if (!hasEverCreatedWebGL2) {
      cachedWebGL2Unavailable = true;
    }
    return null;
  }

  hasEverCreatedWebGL2 = true;
  const isSoftwareGl = readIsSoftwareGl(gl);

  try {
    const renderer = new THREE.WebGLRenderer({
      canvas,
      context: gl,
      antialias: !isSoftwareGl && usedAntialias,
      alpha: false,
      powerPreference: 'default',
    });
    return { renderer, isSoftwareGl };
  } catch {
    try {
      if (!gl.isContextLost()) {
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    } catch {
      // Ignore cleanup errors
    }
    return null;
  }
}

export function disposeSafeWebGLRenderer(renderer: THREE.WebGLRenderer): void {
  try {
    renderer.dispose();
  } catch {
    // Ignore dispose errors
  }
  try {
    const gl = renderer.getContext();
    if (gl && !gl.isContextLost()) {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch {
    // Ignore context loss errors
  }
  try {
    renderer.domElement.remove();
  } catch {
    // Ignore DOM detach errors
  }
}
