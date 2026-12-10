// Qualidade gráfica: presets e ajuste automático pelo FPS (tablet primeiro).
export const PRESETS = {
  eco: { nome: 'Econômico', pr: 0.8, shadow: 0, bloom: false, fps: 30, aniso: 2, msaa: 0 },
  med: { nome: 'Equilibrado', pr: 1, shadow: 1024, bloom: false, fps: 60, aniso: 4, msaa: 0 },
  high: { nome: 'Alto', pr: 1.5, shadow: 2048, bloom: true, fps: 60, aniso: 8, msaa: 4 },
  ultra: { nome: 'Máximo', pr: 2, shadow: 4096, bloom: true, fps: 60, aniso: 16, msaa: 4 },
};
export const ORDER = ['eco', 'med', 'high', 'ultra'];

// Palpite inicial pelo aparelho (sem medir nada ainda).
export function guessPreset(renderer) {
  const gl = renderer.getContext();
  let gpu = '';
  try { const ext = gl.getExtension('WEBGL_debug_renderer_info'); if (ext) gpu = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)); } catch (e) { /* sem info */ }
  const touch = matchMedia('(pointer: coarse)').matches;
  const mem = navigator.deviceMemory || 4, cores = navigator.hardwareConcurrency || 4;
  if (/swiftshader|llvmpipe|software/i.test(gpu)) return 'eco';
  if (/Apple/i.test(gpu) && touch) return cores >= 6 ? 'high' : 'med';  // iPad
  if (touch) return mem >= 6 && cores >= 8 ? 'high' : 'med';
  return cores >= 8 ? 'high' : 'med';
}

// Mede o FPS e desce um degrau se ficar lento por alguns segundos (só no modo Auto).
export class AutoQuality {
  constructor(apply) { this.apply = apply; this.auto = true; this.level = 'med'; this.t = 0; this.frames = 0; this.slow = 0; this.grace = 4; }
  set(level, auto = this.auto) { this.level = level; this.auto = auto; this.slow = 0; this.grace = 3; this.apply(level); }
  tick(dt) {
    this.t += dt; this.frames++;
    if (this.t < 1) return;
    const fps = this.frames / this.t; this.t = 0; this.frames = 0;
    this.fps = fps;
    if (this.grace > 0) { this.grace--; return; }
    if (!this.auto) return;
    const target = PRESETS[this.level].fps;
    if (fps < target * 0.55) this.slow++; else this.slow = Math.max(0, this.slow - 1);
    if (this.slow >= 3) {
      const i = ORDER.indexOf(this.level);
      if (i > 0) this.set(ORDER[i - 1], true);
      this.slow = 0;
    }
  }
}
