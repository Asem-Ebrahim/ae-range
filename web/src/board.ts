import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Device, DeviceKind, Lab, Zone } from '../../engine/types';
import inkFrag from './shaders/ink.frag.glsl';
import matFrag from './shaders/mat.frag.glsl';

/** What the table shows of a device. During an exercise this is only what the student knows. */
export interface Look { ink: boolean; locked: boolean; clean: boolean; isolated: boolean; busy: boolean; alarm: boolean }
export interface View {
  looks: Map<string, Look>; selected: string | null; closed: ReadonlySet<string>;
  /** Red threads: how the attacker moved from one device to the next. */
  moves: [string, string][];
  zoneName: (z: Zone) => string;
}

const CELL = 3.4, GAP = 2.2;
const PLASTER = new THREE.Color('#f3f5f1'), INK = new THREE.Color('#d01931'), DARK = new THREE.Color('#5b0d18'), BLUE = new THREE.Color('#2a5bff');
const plain: Look = { ink: false, locked: false, clean: false, isolated: false, busy: false, alarm: false };

interface Piece { root: THREE.Group; body: THREE.MeshStandardMaterial; ink: THREE.ShaderMaterial; dome: THREE.Mesh; tag: HTMLButtonElement; spot: THREE.Vector3; spread: number; lift: number; look: Look }
interface Thread { mesh: THREE.Mesh; material: THREE.ShaderMaterial; grown: number }

const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0, r = 0.06) => new RoundedBoxGeometry(w, h, d, 2, r).translate(x, y + h / 2, z);
const rod = (r: number, h: number, x = 0, y = 0, z = 0, top = r) => new THREE.CylinderGeometry(top, r, h, 40).translate(x, y + h / 2, z);

/** Each kind of device has its own little paper model. */
function parts(kind: DeviceKind): THREE.BufferGeometry[] {
  switch (kind) {
    case 'web': return [box(1.7, 0.16, 0.9), box(1.7, 1.25, 0.14, 0, 0.16, -0.1), box(1.7, 0.2, 0.2, 0, 1.24, -0.08), box(0.6, 0.55, 0.06, -0.4, 0.42, 0), box(0.55, 0.12, 0.06, 0.42, 0.82, 0), box(0.55, 0.12, 0.06, 0.42, 0.56, 0)];
    case 'mail': {
      const flap = new THREE.CylinderGeometry(0.92, 0.92, 0.1, 3).rotateX(Math.PI / 2).rotateZ(Math.PI).scale(1.02, 0.62, 1).translate(0, 0.98, 0.24);
      return [box(1.6, 1.05, 0.42, 0, 0.12), box(1.1, 0.12, 0.8), flap];
    }
    case 'files': return [box(1.05, 1.7, 0.95), ...[0.14, 0.66, 1.18].map((y) => box(0.88, 0.42, 0.1, 0, y, 0.48)), ...[0.33, 0.85, 1.37].map((y) => box(0.3, 0.07, 0.1, 0, y, 0.56, 0.02))];
    case 'database': return [0, 0.54, 1.08].map((y) => rod(0.72, 0.46, 0, y));
    case 'identity': return [box(1.25, 1, 0.6), new THREE.TorusGeometry(0.4, 0.11, 14, 32, Math.PI).translate(0, 1.18, 0), rod(0.11, 0.24, -0.4, 0.95), rod(0.11, 0.24, 0.4, 0.95), new THREE.CylinderGeometry(0.13, 0.13, 0.1, 24).rotateX(Math.PI / 2).translate(0, 0.58, 0.31), box(0.09, 0.28, 0.1, 0, 0.27, 0.3, 0.02)];
    case 'backup': return [box(1.7, 1.05, 0.5), ...[-0.4, 0.4].flatMap((x) => [new THREE.TorusGeometry(0.24, 0.08, 12, 28).translate(x, 0.6, 0.27), new THREE.CylinderGeometry(0.08, 0.08, 0.16, 16).rotateX(Math.PI / 2).translate(x, 0.6, 0.27)]), box(1.1, 0.12, 0.12, 0, 0.1, 0.24, 0.03)];
    case 'computer': return [box(1.35, 0.1, 0.9, 0, 0, 0.12, 0.04), box(1.35, 0.92, 0.08, 0, 0, 0, 0.04).rotateX(-0.24).translate(0, 0.08, -0.32), box(1.0, 0.04, 0.42, 0, 0.09, 0.1, 0.01)];
    case 'camera': return [rod(0.3, 0.1), rod(0.06, 1.05, 0, 0.1), box(0.4, 0.36, 0.72, 0, 0, 0).rotateX(0.25).translate(0, 1.05, 0.12), new THREE.CylinderGeometry(0.15, 0.15, 0.14, 24).rotateX(Math.PI / 2 + 0.25).translate(0, 1.13, 0.52)];
    case 'controller': return [box(1.9, 0.4, 1), rod(0.3, 0.22, -0.45, 0.4), box(0.24, 0.95, 0.24, -0.45, 0.5), box(1.15, 0.2, 0.2, 0.05, 1.32), box(0.16, 0.42, 0.16, 0.55, 0.98), box(0.42, 0.26, 0.42, 0.55, 0.4), box(0.3, 0.34, 0.3, -0.45, 1.24)];
  }
}

export class Board {
  onPick: (id: string | null) => void = () => {};
  private canvas: HTMLCanvasElement;
  private labels: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -200, 400);
  private controls: OrbitControls;
  private content = new THREE.Group();
  private threads = new Map<string, Thread>();
  private ways = new Map<string, { road: THREE.MeshBasicMaterial; bar: THREE.Object3D }>();
  private pieces = new Map<string, Piece>();
  private zoneTags: { tag: HTMLElement; spot: THREE.Vector3; zone: Zone }[] = [];
  private bounds = new THREE.Box3();
  private corners: THREE.Vector3[] = [];
  private ring: THREE.Mesh;
  private sun = new THREE.DirectionalLight('#fff4e2', 2.9);
  private awake = 0;
  private last = 0;
  private key = '';
  private view: View | null = null;
  private calm = matchMedia('(prefers-reduced-motion: reduce)');
  private watcher: ResizeObserver;

  constructor(canvas: HTMLCanvasElement, labels: HTMLElement) {
    this.canvas = canvas;
    this.labels = labels;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.camera.position.set(36, 45, 43);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.minPolarAngle = 0.35;
    this.controls.maxPolarAngle = 1.2;
    this.controls.minAzimuthAngle = 0.05;
    this.controls.maxAzimuthAngle = 1.25;
    this.controls.minZoom = 0.6;
    this.controls.maxZoom = 3;
    this.controls.enablePan = false;
    // One finger scrolls the page past the table on a phone. Two fingers zoom.
    if (matchMedia('(pointer: coarse)').matches) canvas.style.touchAction = 'pan-y';
    this.controls.addEventListener('change', () => this.wake());

    this.scene.add(new THREE.HemisphereLight('#eefaf4', '#2c6152', 1.35), this.sun, this.sun.target, this.content);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.radius = 5;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.04;

    const mat = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: matFrag,
    }));
    mat.position.y = -0.02;
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(160, 160).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ color: '#04211a', opacity: 0.42 }));
    shade.receiveShadow = true;
    this.scene.add(mat, shade);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(1.52, 1.68, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: BLUE }));
    this.ring.visible = false;
    this.scene.add(this.ring);

    let down = [0, 0];
    canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
    canvas.addEventListener('pointerup', (e) => { if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) this.onPick(this.at(e.clientX, e.clientY)); });
    this.watcher = new ResizeObserver(() => this.resize());
    this.watcher.observe(canvas.parentElement!);
    addEventListener('resize', this.refit);
    this.renderer.setAnimationLoop((now) => this.frame(now));
  }

  destroy(): void {
    this.watcher.disconnect();
    removeEventListener('resize', this.refit);
    this.renderer.setAnimationLoop(null);
    this.controls.dispose();
    this.renderer.dispose();
    this.labels.replaceChildren();
  }

  private at(x: number, y: number): string | null {
    const r = this.canvas.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), this.camera);
    for (const hit of ray.intersectObjects([...this.pieces.values()].map((p) => p.root), true)) {
      for (let o: THREE.Object3D | null = hit.object; o; o = o.parent) if (o.userData.id) return o.userData.id;
    }
    return null;
  }

  show(lab: Lab, view: View): void {
    const key = JSON.stringify([lab.zones.map((z) => [z.id, z.kind, view.zoneName(z)]), lab.devices.map((d) => [d.id, d.name, d.zone, d.kind]), lab.rules]);
    if (key !== this.key) { this.key = key; this.build(lab, view); }
    this.view = view;
    for (const [id, p] of this.pieces) {
      const look = view.looks.get(id) ?? plain;
      p.look = look;
      p.tag.classList.toggle('bad', look.ink || look.locked);
      p.tag.classList.toggle('alarm', look.alarm);
      p.tag.classList.toggle('chosen', view.selected === id);
    }
    for (const [way, x] of this.ways) {
      const closed = view.closed.has(way);
      x.road.opacity = closed ? 0.16 : 0.5;
      x.bar.visible = closed;
    }
    const wanted = new Set(view.moves.map((m) => m.join('>')));
    for (const [id, x] of this.threads) if (!wanted.has(id)) { this.content.remove(x.mesh); x.mesh.geometry.dispose(); x.material.dispose(); this.threads.delete(id); }
    for (const [from, to] of view.moves) if (!this.threads.has(`${from}>${to}`)) this.thread(from, to);
    const chosen = view.selected ? this.pieces.get(view.selected) : undefined;
    this.ring.visible = !!chosen;
    if (chosen) this.ring.position.copy(chosen.spot).setY(0.37);
    this.wake(1.4);
  }

  private wake(seconds = 0.4): void { this.awake = Math.max(this.awake, seconds); }

  private build(lab: Lab, view: View): void {
    this.content.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
    this.content.clear();
    this.labels.replaceChildren();
    this.pieces.clear(); this.threads.clear(); this.ways.clear();
    this.zoneTags = [];
    this.bounds.makeEmpty();
    this.corners = [];

    // Rows from the back wall to the street: production, then servers and office, then what the public sees.
    const row = { plant: 0, servers: 1, office: 1, public: 2, guests: 2 };
    const rows: { zone: Zone; list: Device[]; cols: number; w: number; d: number }[][] = [[], [], []];
    for (const zone of lab.zones) {
      const list = lab.devices.filter((x) => x.zone === zone.id);
      const cols = Math.max(2, Math.ceil(Math.sqrt(list.length * 1.7)));
      rows[row[zone.kind]].push({ zone, list, cols, w: cols * CELL + 0.7, d: Math.max(1, Math.ceil(list.length / cols)) * CELL + 0.9 });
    }
    const centers = new Map<string, THREE.Vector3>();
    const sizes = new Map<string, [number, number]>();
    let z = 0;
    for (const line of rows.filter((r) => r.length)) {
      const depth = Math.max(...line.map((p) => p.d));
      let x = -(line.reduce((a, p) => a + p.w, 0) + GAP * (line.length - 1)) / 2;
      for (const p of line) {
        this.zone(p, x + p.w / 2, z + p.d / 2, view);
        centers.set(p.zone.id, new THREE.Vector3(x + p.w / 2, 0, z + p.d / 2));
        sizes.set(p.zone.id, [p.w, p.d]);
        for (const [cx, cz] of [[x, z], [x + p.w, z], [x, z + p.d], [x + p.w, z + p.d]]) this.corners.push(new THREE.Vector3(cx, 0, cz), new THREE.Vector3(cx, 1.6, cz));
        x += p.w + GAP;
      }
      z += depth + GAP;
    }
    const street = centers.get(lab.rules.find(([a]) => a === 'internet')?.[1] ?? '') ?? new THREE.Vector3();
    centers.set('internet', new THREE.Vector3(street.x, 0, z + 0.6));
    sizes.set('internet', [3, 1]);
    this.corners.push(new THREE.Vector3(street.x, 0, z + 1.6));
    this.bounds.setFromPoints(this.corners);
    this.tagZone({ id: 'internet', kind: 'public', name: 'internet' }, new THREE.Vector3(street.x, 0, z + 0.7), view);
    lab.rules.forEach(([a, b]) => this.way(a, b, centers, sizes, lab.rules.some(([x, y]) => x === b && y === a)));
    this.resize();
  }

  private zone({ zone, list, cols, w, d }: { zone: Zone; list: Device[]; cols: number; w: number; d: number }, x: number, z: number, view: View): void {
    const slab = new THREE.Mesh(new RoundedBoxGeometry(w, 0.36, d, 3, 0.14), new THREE.MeshStandardMaterial({ color: '#b9cbc1', roughness: 0.95 }));
    slab.position.set(x, 0.17, z);
    slab.castShadow = slab.receiveShadow = true;
    this.content.add(slab);
    this.tagZone(zone, new THREE.Vector3(x + w / 2, 0, z + d / 2), view);
    list.forEach((device, i) => {
      const spot = new THREE.Vector3(x - w / 2 + 0.35 + CELL * ((i % cols) + 0.5), 0.35, z - d / 2 + 0.15 + CELL * (Math.floor(i / cols) + 0.5));
      this.piece(device, spot, zone.id.length + i);
    });
  }

  private piece(device: Device, spot: THREE.Vector3, seed: number): void {
    const root = new THREE.Group();
    root.position.copy(spot);
    root.userData.id = device.id;
    const body = new THREE.MeshStandardMaterial({ color: PLASTER, roughness: 0.82 });
    for (const g of parts(device.kind)) {
      const m = new THREE.Mesh(g, body);
      m.castShadow = m.receiveShadow = true;
      m.scale.setScalar(1.3);
      root.add(m);
    }
    const ink = new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: inkFrag, transparent: true, depthWrite: false,
      uniforms: { uSpread: { value: 0 }, uSeed: { value: seed * 7.3 + spot.x }, uColor: { value: INK } },
    });
    const stain = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6).rotateX(-Math.PI / 2), ink);
    stain.position.y = 0.012;
    // A glass cover stands over what is cut off.
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 2.7, 64).translate(0, 1.35, 0), new THREE.MeshStandardMaterial({ color: '#7fa0ff', transparent: true, opacity: 0.3, roughness: 0.1, depthWrite: false }));
    dome.visible = false;
    root.add(stain, dome);
    this.content.add(root);
    const tag = document.createElement('button');
    tag.type = 'button';
    tag.className = 'tag';
    tag.tabIndex = -1;
    tag.dir = 'ltr';
    tag.textContent = device.name;
    tag.addEventListener('click', () => this.onPick(device.id));
    this.labels.append(tag);
    this.pieces.set(device.id, { root, body, ink, dome, tag, spot, spread: 0, lift: 0, look: plain });
  }

  private tagZone(zone: Zone, spot: THREE.Vector3, view: View): void {
    const tag = document.createElement('span');
    tag.className = 'zone';
    tag.textContent = view.zoneName(zone);
    this.labels.append(tag);
    this.zoneTags.push({ tag, spot, zone });
  }

  /** A strip of white tape on the mat. */
  private way(from: string, to: string, centers: Map<string, THREE.Vector3>, sizes: Map<string, [number, number]>, both: boolean): void {
    const a = centers.get(from), b = centers.get(to);
    if (!a || !b) return;
    const edge = (c: THREE.Vector3, [w, d]: [number, number], other: THREE.Vector3) => {
      const dir = other.clone().sub(c);
      const k = Math.min(w / 2 / (Math.abs(dir.x) || 1e-6), d / 2 / (Math.abs(dir.z) || 1e-6), 1);
      return c.clone().add(dir.multiplyScalar(k));
    };
    const p = edge(a, sizes.get(from)!, b), q = edge(b, sizes.get(to)!, a);
    const side = new THREE.Vector3(q.z - p.z, 0, p.x - q.x).normalize().multiplyScalar(both ? 0.32 : 0);
    p.add(side); q.add(side);
    const length = p.distanceTo(q);
    if (length < 0.2) return;
    const road = new THREE.MeshBasicMaterial({ color: '#e9f4ee', transparent: true, opacity: 0.5 });
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.16, length).rotateX(-Math.PI / 2), road);
    const head = new THREE.Mesh(new THREE.CircleGeometry(0.34, 3, Math.PI / 2).rotateX(-Math.PI / 2), road);
    const group = new THREE.Group();
    head.position.z = -length / 2 + 0.32;
    const bar = new THREE.Mesh(box(1.3, 0.55, 0.22), new THREE.MeshStandardMaterial({ color: BLUE, roughness: 0.6 }));
    bar.castShadow = true;
    bar.visible = false;
    group.add(strip, head, bar);
    group.position.copy(p).lerp(q, 0.5).setY(0.01);
    group.lookAt(p.clone().setY(0.01));
    this.content.add(group);
    this.ways.set(`${from}>${to}`, { road, bar });
  }

  private thread(from: string, to: string): void {
    const a = this.pieces.get(from)?.spot, b = this.pieces.get(to)?.spot;
    if (!a || !b) return;
    const top = a.clone().lerp(b, 0.5).setY(1.6 + a.distanceTo(b) * 0.22);
    const material = new THREE.ShaderMaterial({
      vertexShader: 'varying float vAlong; void main() { vAlong = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float uGrown; uniform vec3 uColor; varying float vAlong; void main() { if (vAlong > uGrown) discard; gl_FragColor = vec4(uColor, 1.0); \n#include <colorspace_fragment>\n }',
      uniforms: { uGrown: { value: 0 }, uColor: { value: INK } },
    });
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a.clone().setY(0.6), top, b.clone().setY(0.6)), 48, 0.055, 8), material);
    this.content.add(mesh);
    this.threads.set(`${from}>${to}`, { mesh, material, grown: 0 });
  }

  /** Another screen covers other parts of the table. */
  private refit = (): void => { requestAnimationFrame(() => this.resize()); };

  /** Fits the model into the part of the screen that no panel covers. The padding of the stage says which part that is. */
  private resize(): void {
    const stage = this.canvas.parentElement!;
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h || this.bounds.isEmpty()) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(w, h, false);
    const css = getComputedStyle(stage);
    const [left, right, top, bottom] = [css.paddingLeft, css.paddingRight, css.paddingTop, css.paddingBottom].map(parseFloat);
    const center = this.bounds.getCenter(new THREE.Vector3());
    this.camera.position.add(center).sub(this.controls.target);
    this.controls.target.copy(center);
    this.camera.updateMatrixWorld();
    const inverse = this.camera.matrixWorld.clone().invert();
    const flat = new THREE.Box3();
    for (const p of this.corners) flat.expandByPoint(p.clone().applyMatrix4(inverse));
    const free = [Math.max(120, w - left - right), Math.max(120, h - top - bottom)];
    const unit = Math.max((flat.max.x - flat.min.x + 1.5) / free[0], (flat.max.y - flat.min.y + 1.5) / free[1]);
    const cx = (flat.min.x + flat.max.x) / 2 + ((right - left) / 2) * unit, cy = (flat.min.y + flat.max.y) / 2 + ((top - bottom) / 2) * unit;
    Object.assign(this.camera, { left: cx - (w / 2) * unit, right: cx + (w / 2) * unit, top: cy + (h / 2) * unit, bottom: cy - (h / 2) * unit });
    this.camera.updateProjectionMatrix();
    const r = this.bounds.getSize(new THREE.Vector3()).length() / 2 + 2;
    this.sun.position.copy(center).add(new THREE.Vector3(-16, 30, 10));
    this.sun.target.position.copy(center);
    Object.assign(this.sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 80 });
    this.sun.shadow.camera.updateProjectionMatrix();
    this.wake(0.6);
  }

  private frame(now: number): void {
    const delta = Math.min(0.2, (now - this.last) / 1000);
    this.last = now;
    this.controls.update();
    const moving = [...this.pieces.values()].some((p) => p.look.busy);
    if (this.awake <= 0 && !(moving && !this.calm.matches)) return;
    this.awake -= delta;
    const ease = this.calm.matches ? 1 : 1 - Math.exp(-delta * 4);
    for (const p of this.pieces.values()) {
      const l = p.look;
      p.spread += ((l.ink || l.locked ? 1 : 0) - p.spread) * (this.calm.matches ? 1 : 1 - Math.exp(-delta * 1.7));
      p.ink.uniforms.uSpread.value = p.spread;
      p.body.color.copy(PLASTER).lerp(l.locked ? DARK : INK, Math.min(1, p.spread * 1.1));
      p.dome.visible = l.isolated;
      p.lift += ((this.view?.selected === p.root.userData.id ? 0.22 : 0) - p.lift) * ease;
      p.root.position.y = p.spot.y + p.lift + (l.busy && !this.calm.matches ? Math.abs(Math.sin(now / 260)) * 0.09 : 0);
    }
    for (const x of this.threads.values()) { x.grown = this.calm.matches ? 1.01 : Math.min(1.01, x.grown + delta * 1.4); x.material.uniforms.uGrown.value = x.grown; }
    this.renderer.render(this.scene, this.camera);
    this.place();
  }

  private place(): void {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    const v = new THREE.Vector3();
    const put = (el: HTMLElement, spot: THREE.Vector3, dy: number, center: boolean) => {
      v.copy(spot).project(this.camera);
      el.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h + dy}px)${center ? ' translate(-50%, 0)' : ''}`;
    };
    for (const p of this.pieces.values()) put(p.tag, v.clone().copy(p.spot).add(new THREE.Vector3(0.95, 0, 0.95)), 5, true);
    for (const z of this.zoneTags) put(z.tag, z.spot, 5, true);
  }
}
