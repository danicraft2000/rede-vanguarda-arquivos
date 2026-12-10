// Câmera: voo aéreo (dedos: girar, pinça, arrastar), passeio a pé (joystick + olhar arrastando),
// voo suave até cada área e tour cinematográfico.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { clamp, lerp, smooth } from './util.js';

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const _v = new THREE.Vector3(), _w = new THREE.Vector3();

export class CameraRig {
  constructor(camera, dom, { floorAt, colliders, bounds }) {
    this.cam = camera; this.dom = dom; this.floorAt = floorAt; this.colliders = colliders; this.bounds = bounds;
    const o = (this.orbit = new OrbitControls(camera, dom));
    o.enableDamping = true; o.dampingFactor = 0.075;
    o.minDistance = 8; o.maxDistance = 1100; o.maxPolarAngle = 1.48; o.minPolarAngle = 0.05;
    o.rotateSpeed = 0.55; o.zoomSpeed = 0.9; o.panSpeed = 0.9; o.screenSpacePanning = false;
    o.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    o.addEventListener('start', () => { this.fly = null; this.onUser?.(); });
    this.mode = 'aerea'; this.fly = null; this.tour = null; this.onUser = null; this.onCaption = null; this.idle = 0;
    // passeio a pé
    this.walk = { pos: new THREE.Vector3(), yaw: 0, pitch: -0.05, y: 1.65, keys: new Set(), joy: { x: 0, y: 0 }, run: false, bob: 0 };
    this._look = null;
    dom.addEventListener('pointerdown', (e) => this._down(e));
    addEventListener('pointermove', (e) => this._move(e));
    addEventListener('pointerup', (e) => this._up(e));
    addEventListener('pointercancel', (e) => this._up(e));
    addEventListener('keydown', (e) => { if (e.target.closest?.('input,textarea,select')) return; this.walk.keys.add(e.code); });
    addEventListener('keyup', (e) => this.walk.keys.delete(e.code));
    addEventListener('blur', () => this.walk.keys.clear());
  }

  _down(e) {
    if (this.mode !== 'pe' || this._look) return;
    this._look = { id: e.pointerId, x: e.clientX, y: e.clientY };
    this.dom.setPointerCapture?.(e.pointerId);
  }
  _move(e) {
    const l = this._look; if (!l || l.id !== e.pointerId) return;
    const k = e.pointerType === 'touch' ? 0.0042 : 0.0032;
    this.walk.yaw -= (e.clientX - l.x) * k; this.walk.pitch = clamp(this.walk.pitch - (e.clientY - l.y) * k, -1.2, 1.2);
    l.x = e.clientX; l.y = e.clientY;
  }
  _up(e) { if (this._look && this._look.id === e.pointerId) this._look = null; }

  get target() { return this.mode === 'pe' ? this.walk.pos : this.orbit.target; }
  distance() { return this.mode === 'pe' ? 18 : this.cam.position.distanceTo(this.orbit.target); }

  setMode(mode) {
    const prev = this.mode; this.mode = mode; this.tour = null;
    this.orbit.enabled = mode !== 'pe' && mode !== 'tour';
    if (mode === 'pe') {
      this.fly = null;   // um voo em andamento não pode segurar o pedestre no alto
      const t = prev === 'pe' ? this.walk.pos : this.orbit.target;
      this.walk.pos.set(t.x, 0, t.z);
      const d = _v.subVectors(this.orbit.target, this.cam.position);
      this.walk.yaw = Math.atan2(-d.x, -d.z); this.walk.pitch = -0.04;
      this._resolve(this.walk.pos);
      this.walk.y = this.floorAt(this.walk.pos.x, this.walk.pos.z) + 1.65;
      this.cam.fov = 62;
    } else {
      if (prev === 'pe') {
        const p = this.walk.pos, dir = _v.set(-Math.sin(this.walk.yaw), 0, -Math.cos(this.walk.yaw));
        this.orbit.target.set(p.x + dir.x * 25, 0, p.z + dir.z * 25);
        this.cam.position.set(p.x - dir.x * 40, 45, p.z - dir.z * 40);
      }
      this.cam.fov = 45;
    }
    this.cam.updateProjectionMatrix();
  }

  // Coloca o pedestre num ponto (olhando para "look").
  placeWalker(x, z, lx, lz) {
    this.fly = null;
    this.walk.pos.set(x, 0, z); this._resolve(this.walk.pos);
    this.walk.yaw = Math.atan2(-(lx - x), -(lz - z)); this.walk.pitch = -0.04;
    this.walk.y = this.floorAt(x, z) + 1.65;
  }

  flyTo(pos, target, dur) {
    const from = { p: this.cam.position.clone(), t: this.orbit.target.clone() };
    const dist = from.p.distanceTo(pos) + from.t.distanceTo(target);
    this.fly = { from, to: { p: pos.clone(), t: target.clone() }, t: 0, dur: dur ?? clamp(0.9 + dist / 420, 1.1, 3.2), lift: clamp(dist * 0.12, 0, 160) };
  }

  playTour(stops) {
    this.setMode('tour');
    this.tour = { stops, i: -1, t: 0, phase: 'next' };
  }
  tourStep(d) { const T = this.tour; if (!T) return; T.i = clamp(T.i + d - 1, -1, T.stops.length - 2); T.phase = 'next'; }
  pauseTour(p) { if (this.tour) this.tour.paused = p; }

  _resolve(p) {
    const R = 0.45;
    for (let iter = 0; iter < 3; iter++) {
      for (const c of this.colliders) {
        if (c.r != null) {
          const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz);
          if (d < c.r + R) { const k = (c.r + R) / (d || 1); p.x = c.x + (d ? dx * k : c.r + R); p.z = c.z + dz * k; }
          continue;
        }
        if (p.x > c.x0 - R && p.x < c.x1 + R && p.z > c.z0 - R && p.z < c.z1 + R) {
          const l = p.x - (c.x0 - R), r = c.x1 + R - p.x, t = p.z - (c.z0 - R), b = c.z1 + R - p.z, m = Math.min(l, r, t, b);
          if (m === l) p.x = c.x0 - R; else if (m === r) p.x = c.x1 + R; else if (m === t) p.z = c.z0 - R; else p.z = c.z1 + R;
        }
      }
    }
    const B = this.bounds;
    p.x = clamp(p.x, B.minX + 1, B.maxX - 1); p.z = clamp(p.z, B.minZ + 1, B.maxZ + 30);
  }

  update(dt) {
    const cam = this.cam;
    if (this.mode === 'tour' && this.tour) this._tour(dt);
    if (this.fly) {
      const f = this.fly; f.t += dt / f.dur;
      const k = ease(Math.min(1, f.t));
      cam.position.lerpVectors(f.from.p, f.to.p, k); cam.position.y += Math.sin(Math.PI * k) * f.lift;
      this.orbit.target.lerpVectors(f.from.t, f.to.t, k);
      cam.lookAt(this.orbit.target);
      if (f.t >= 1) { this.fly = null; if (this.mode !== 'tour') this.orbit.update(); }
    } else if (this.mode === 'pe') {
      this._walk(dt);
    } else if (this.mode !== 'tour') {
      this.orbit.update();
      const t = this.orbit.target, B = this.bounds;
      t.x = clamp(t.x, B.minX - 150, B.maxX + 150); t.z = clamp(t.z, B.minZ - 150, B.maxZ + 150); t.y = clamp(t.y, -20, 60);
      if (cam.position.y < 1.5) cam.position.y = 1.5;
    }
    // plano próximo adaptativo: menos "piscar" de longe
    const d = this.mode === 'pe' ? 0 : cam.position.distanceTo(this.orbit.target);
    const near = this.mode === 'pe' ? 0.08 : clamp(d * 0.004, 0.25, 3);
    if (Math.abs(near - cam.near) > 0.02) { cam.near = near; cam.updateProjectionMatrix(); }
  }

  _walk(dt) {
    const w = this.walk, k = w.keys;
    let fx = w.joy.y, fz = w.joy.x;
    if (k.has('KeyW') || k.has('ArrowUp')) fx += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) fx -= 1;
    if (k.has('KeyA')) fz -= 1;
    if (k.has('KeyD')) fz += 1;
    if (k.has('ArrowLeft')) w.yaw += dt * 1.8;
    if (k.has('ArrowRight')) w.yaw -= dt * 1.8;
    const len = Math.hypot(fx, fz);
    if (len > 1) { fx /= len; fz /= len; }
    const speed = (w.run || k.has('ShiftLeft') || k.has('ShiftRight') ? 9 : 4.2) * dt;
    const sy = Math.sin(w.yaw), cy = Math.cos(w.yaw);
    w.pos.x += (-sy * fx + cy * fz) * speed;
    w.pos.z += (-cy * fx - sy * fz) * speed;
    this._resolve(w.pos);
    const ground = this.floorAt(w.pos.x, w.pos.z) + 1.65;
    w.y = lerp(w.y, ground, 1 - Math.exp(-dt * (ground > w.y ? 14 : 9)));
    const moving = Math.min(1, len);
    w.bob += dt * moving * (w.run ? 12 : 8.5);
    this.cam.position.set(w.pos.x, w.y + Math.sin(w.bob) * 0.035 * moving, w.pos.z);
    _w.set(-Math.sin(w.yaw) * Math.cos(w.pitch), Math.sin(w.pitch), -Math.cos(w.yaw) * Math.cos(w.pitch));
    this.cam.lookAt(_v.copy(this.cam.position).add(_w));
    this.orbit.target.set(w.pos.x + _w.x * 20, 0, w.pos.z + _w.z * 20);
  }

  _tour(dt) {
    const T = this.tour;
    if (T.paused) return;
    if (T.phase === 'next') {
      T.i++;
      if (T.i >= T.stops.length) { T.i = 0; }
      const s = T.stops[T.i];
      this.flyTo(s.pos, s.target, s.fly ?? 3.6);
      T.phase = 'fly'; T.t = 0; this.onCaption?.(s, T.i, T.stops.length);
      return;
    }
    if (T.phase === 'fly' && !this.fly) { T.phase = 'hold'; T.t = 0; T.base = this.cam.position.clone(); }
    if (T.phase === 'hold') {
      const s = T.stops[T.i];
      T.t += dt;
      const hold = s.hold ?? 5.5, a = smooth(0, hold, T.t) * (s.orbit ?? 0.22);
      const tg = this.orbit.target, b = T.base;
      const dx = b.x - tg.x, dz = b.z - tg.z, ca = Math.cos(a), sa = Math.sin(a);
      this.cam.position.set(tg.x + dx * ca - dz * sa, b.y, tg.z + dx * sa + dz * ca);
      this.cam.lookAt(tg);
      if (T.t >= hold) T.phase = 'next';
    }
  }
}
