// Owned by platform. Can this device show a live world well? Asked once per page, before any scene code is loaded.

let answer: boolean | null = null;

/** WebGL 2 on a real GPU. A software renderer (SwiftShader, llvmpipe: no graphics acceleration) would draw the world slowly, so it keeps the 2D scene. */
function hardwareWebGL2(): boolean {
  if (typeof WebGL2RenderingContext === 'undefined') return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext(); // a probe only: give the context back at once
    return !/swiftshader|llvmpipe|software|basic render/i.test(renderer);
  } catch { return false; }
}

/**
 * True when the live world should be shown: motion is allowed and the device has WebGL 2 on a GPU.
 * `localStorage sz-world` overrides it on this device: "2d" keeps the 2D scene, "live" forces the live world (even on a software renderer).
 */
export function liveWorldSupported(): boolean {
  if (answer !== null) return answer;
  try {
    const forced = localStorage.getItem('sz-world');
    if (forced === '2d') answer = false;
    else if (matchMedia('(prefers-reduced-motion: reduce)').matches) answer = false;
    else if (forced === 'live') answer = typeof WebGL2RenderingContext !== 'undefined';
    else answer = hardwareWebGL2();
  } catch { answer = false; }
  return answer;
}
