export const MIN_ZOOM = 0.78;
export const MAX_ZOOM = 1.85;
export const clampZoom = (v: number) =>
  Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(v * 100) / 100));

let cachedWebgl: boolean | null = null;
export function detectWebgl2(): boolean {
  if (cachedWebgl !== null) return cachedWebgl;
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) {
      cachedWebgl = false;
      return false;
    }
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    cachedWebgl = true;
    return true;
  } catch {
    cachedWebgl = false;
    return false;
  }
}

export const noopSubscribe = () => () => {};
