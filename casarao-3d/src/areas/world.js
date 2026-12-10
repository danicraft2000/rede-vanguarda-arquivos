// Registro do mundo: colisões e pisos para o passeio a pé, alturas dos pinos,
// pontos de partida a pé, animações por quadro e reações à hora do dia.
export const world = {
  colliders: [],   // {x0,z0,x1,z1} ou {x,z,r}
  floors: [],      // pisos elevados {x0,z0,x1,z1,h} ou {x,z,r,h}
  pinY: {},
  walkStart: {},
  labels: [],      // rótulos fixos {x,y,z,text,sub,maxDist} (carros da galeria etc.)
  updaters: [],
  hourFns: [],
  qualityFns: [],
  showInteriors: null,
  solid(x0, z0, x1, z1) { this.colliders.push({ x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1) }); },
  solidBox(x, z, w, d) { this.solid(x - w / 2, z - d / 2, x + w / 2, z + d / 2); },
  round(x, z, r) { this.colliders.push({ x, z, r }); },
  floor(x0, z0, x1, z1, h) { this.floors.push({ x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), h }); },
  floorAt(x, z, base) {
    let h = base(x, z);
    for (const f of this.floors) {
      if (f.r != null ? Math.hypot(x - f.x, z - f.z) < f.r : x >= f.x0 && x <= f.x1 && z >= f.z0 && z <= f.z1) h = Math.max(h, typeof f.h === 'function' ? f.h(x, z) : f.h);
    }
    return h;
  },
  update(dt, t, cam) { for (const f of this.updaters) f(dt, t, cam); },
  night: 0,
  onHour(h, n) { this.night = n; for (const f of this.hourFns) f(h, n); },
  onQuality(k) { for (const f of this.qualityFns) f(k); },
};
