import * as T from 'three';
import { std, v3 } from './build';
import { CUT, makeLand, makeLighthouse, makePlants, makeSea, makeSky } from './scenery';
import { uni } from './shaders';
import { canvasTex, makeMaterials } from './textures';

export interface View {
  at: T.Vector3;
  dir: T.Vector3;
  /** Width and height that must stay in sight. */
  size: [number, number];
}
export interface Inset {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
type Updater = (dt: number, now: number) => void;

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The island: renderer, camera, light, tweens and the frame loop. */
export class World {
  readonly scene = new T.Scene();
  readonly camera = new T.PerspectiveCamera(36, 1, 0.5, 2000);
  readonly mat = makeMaterials();
  readonly droneShell = std('#f0541e', 0.32, 0.15);
  /** Called every frame, in order. */
  readonly updaters: Updater[] = [];

  /** Space covered by panels, in px. */
  inset: Inset = { left: 0, right: 0, top: 0, bottom: 0 };
  /** Open the slice of sea in front of the dive station. */
  sliced = false;
  onFrame: (() => void) | null = null;
  /** Pip flew through ring number n. */
  onRing: ((n: number) => void) | null = null;

  private readonly renderer: T.WebGLRenderer;
  private readonly sun = new T.DirectionalLight('#ffe2b8', 3.1);
  private readonly water: ReturnType<typeof makeSea>;
  private readonly lighthouse: ReturnType<typeof makeLighthouse>;
  private readonly dot: T.Texture;
  private readonly ray = new T.Raycaster();

  private t = 0;
  private readonly cam = { pos: v3(70, 40, 110), look: v3(0, 8, 0) };
  private view: View | null = null;
  private orbit = 0.45;
  private camTween: ((dt: number) => void) | null = null;
  private tweens: ((dt: number) => boolean)[] = [];
  private ratio = Math.min(devicePixelRatio || 1, 2);

  constructor(canvas: HTMLCanvasElement) {
    const { scene, sun } = this;
    const renderer = (this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    }));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    scene.fog = new T.Fog('#a9c2c8', 170, 900);

    // reflections come from a small copy of the sky
    const envScene = new T.Scene();
    envScene.add(
      makeSky(),
      new T.Mesh(
        new T.CircleGeometry(800, 32).rotateX(-Math.PI / 2).translate(0, -4, 0),
        new T.MeshBasicMaterial({ color: '#3d5f5c' }),
      ),
    );
    scene.environment = new T.PMREMGenerator(renderer).fromScene(envScene, 0.02, 0.1, 2000).texture;
    scene.add(makeSky());

    sun.position.copy(uni.uSun.value).multiplyScalar(130);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, {
      left: -62,
      right: 62,
      top: 55,
      bottom: -55,
      near: 20,
      far: 260,
    });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.12;
    scene.add(sun, sun.target, new T.HemisphereLight('#bfe0ea', '#6b5d3f', 0.55));

    this.dot = canvasTex(64, 64, (g, w) => {
      const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      r.addColorStop(0, '#fff');
      r.addColorStop(0.35, 'rgba(255,255,255,.7)');
      r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r;
      g.fillRect(0, 0, w, w);
    });
    makeLand(scene);
    this.water = makeSea(scene);
    makePlants(scene);
    this.lighthouse = makeLighthouse(scene, this.mat);
    this.resize();
    addEventListener('resize', this.resize);
  }

  /** Start drawing. */
  run() {
    let last = performance.now();
    let slow = 0;
    this.renderer.setAnimationLoop(() => {
      const now = performance.now();
      const raw = (now - last) / 1000;
      last = now;
      // On a slow computer, draw fewer pixels instead of stuttering
      if (raw > 0.034 && raw < 0.5) {
        if (++slow > 70 && this.ratio > 0.7) {
          this.ratio *= 0.8;
          slow = 0;
          this.resize();
        }
      } else slow = Math.max(0, slow - 0.5);
      this.step(Math.min(raw, 0.1));
    });
  }

  step(dt: number) {
    this.t += dt;
    uni.uT.value = this.t;
    this.tweens = this.tweens.filter((f) => !f(dt));
    for (const f of this.updaters.slice()) f(dt, this.t);
    const { lampBeam } = this.lighthouse;
    if (lampBeam.visible) lampBeam.rotation.y += dt * 0.45;
    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);
    this.onFrame?.();
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    removeEventListener('resize', this.resize);
    this.stopTweens();
    this.renderer.dispose();
  }

  private readonly resize = () => {
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
  };

  /* ---- camera ---- */

  /** Fly the camera to a station, or back to circling the island with null. */
  goTo(view: View | null, dur = 2.2) {
    const { cam } = this;
    const from = { pos: cam.pos.clone(), look: cam.look.clone() };
    const D = calm ? 0.01 : dur;
    let k = 0;
    this.view = view;
    this.camTween = (dt) => {
      k = Math.min(1, k + dt / D);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      const to = this.placeFor(this.view);
      cam.pos.lerpVectors(from.pos, to.pos, e);
      cam.look.lerpVectors(from.look, to.look, e);
      cam.pos.y += Math.sin(e * Math.PI) * Math.min(26, from.pos.distanceTo(to.pos) * 0.22);
      if (k >= 1) this.camTween = null;
    };
  }

  private placeFor(v: View | null) {
    const i = this.inset;
    const w = innerWidth;
    const h = innerHeight;
    const fw = Math.max(200, w - i.right - i.left);
    const fh = Math.max(160, h - i.bottom - i.top);
    const k = Math.tan((this.camera.fov * Math.PI) / 360);
    if (!v) {
      const r = Math.max(118, (62 / (k * (fw / h))) * 0.62);
      return { pos: v3(Math.sin(this.orbit) * r, 40, Math.cos(this.orbit) * r), look: v3(0, 9, 0) };
    }
    const d = Math.max((v.size[1] / 2 / k) * (h / fh), (v.size[0] / 2 / ((k * w) / h)) * (w / fw));
    return { pos: v.at.clone().addScaledVector(v.dir.clone().normalize(), d), look: v.at.clone() };
  }

  private updateCamera(dt: number) {
    const { cam, camera, t } = this;
    if (!this.view && !calm) this.orbit = 0.45 + Math.sin(t * 0.045) * 0.55;
    if (this.camTween) this.camTween(dt);
    else {
      const p = this.placeFor(this.view);
      cam.pos.copy(p.pos);
      cam.look.copy(p.look);
    }
    camera.position.copy(cam.pos);
    if (this.view && !this.camTween && !calm) camera.position.x += Math.sin(t * 0.4) * 0.12;
    camera.lookAt(cam.look);
    const i = this.inset;
    const w = innerWidth;
    const h = innerHeight;
    camera.setViewOffset(w, h, (i.right - i.left) / 2, (i.bottom - i.top) / 2, w, h);
    // open the slice of sea only when the camera is in front of it, low down
    const cut = this.sliced && camera.position.z > CUT + 4 && camera.position.y < 22;
    this.water.sea.material.uniforms['uCut'].value = cut ? CUT : 1e4;
    this.water.section.visible = cut;
  }

  /** Where a point in the world is on screen, in px. */
  project(p: T.Vector3) {
    const q = p.clone().project(this.camera);
    return { x: ((q.x + 1) / 2) * innerWidth, y: ((1 - q.y) / 2) * innerHeight, front: q.z < 1 };
  }

  /** A ray from the camera through a point on screen. */
  aim(clientX: number, clientY: number) {
    this.ray.setFromCamera(
      new T.Vector2((clientX / innerWidth) * 2 - 1, 1 - (clientY / innerHeight) * 2),
      this.camera,
    );
    return this.ray;
  }

  /** Where a point on screen lands on the upright plane at depth z. */
  pointAt(clientX: number, clientY: number, z: number) {
    const plane = new T.Plane(v3(0, 0, 1), -z);
    return this.aim(clientX, clientY).ray.intersectPlane(plane, v3(0, 0, 0));
  }

  /* ---- light ---- */

  /** Move the shadow area to wherever the action is. */
  sunAt(p = v3(0, 0, 0), r = 62) {
    const { sun } = this;
    sun.target.position.copy(p);
    sun.position.copy(p).addScaledVector(uni.uSun.value, 130);
    Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r });
    sun.shadow.camera.updateProjectionMatrix();
  }

  setLighthouse(on: boolean) {
    this.lighthouse.lampBeam.visible = on;
    this.lighthouse.lampMat.emissiveIntensity = on ? 6 : 0.3;
  }

  /* ---- movement ---- */

  /** Run fn with 0 to 1 over `dur` seconds. Never resolves if stopTweens is called first. */
  tween(dur: number, fn: (k: number) => void, ease = (k: number) => k * k * (3 - 2 * k)) {
    return new Promise<void>((done) => {
      let k = 0;
      this.tweens.push((dt) => {
        k = Math.min(1, k + dt / dur);
        fn(ease(k));
        if (k >= 1) done();
        return k >= 1;
      });
    });
  }

  wait(seconds: number) {
    return this.tween(seconds, () => {});
  }

  stopTweens() {
    this.tweens = [];
  }

  /** Shake something to say "not that". */
  async shake(o: T.Object3D) {
    const x = o.position.x;
    await this.tween(
      0.45,
      (k) => (o.position.x = x + Math.sin(k * 26) * 0.28 * (1 - k)),
      (k) => k,
    );
    o.position.x = x;
  }

  sparks(at: T.Vector3, color = '#ffc34d', n = 70, spread = 7) {
    const p = new Float32Array(n * 3);
    const v: T.Vector3[] = [];
    for (let i = 0; i < n; i++) {
      p.set([at.x, at.y, at.z], i * 3);
      v.push(
        v3(Math.random() - 0.5, Math.random() - 0.25, Math.random() - 0.5)
          .normalize()
          .multiplyScalar(spread * (0.4 + Math.random())),
      );
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(p, 3));
    const m = new T.PointsMaterial({
      color,
      size: 0.34,
      map: this.dot,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });
    const o = new T.Points(g, m);
    o.frustumCulled = false;
    this.scene.add(o);
    let life = 0;
    const up: Updater = (dt) => {
      life += dt;
      for (let i = 0; i < n; i++) {
        v[i].y -= dt * 5;
        v[i].multiplyScalar(1 - dt * 1.1);
        p[i * 3] += v[i].x * dt;
        p[i * 3 + 1] += v[i].y * dt;
        p[i * 3 + 2] += v[i].z * dt;
      }
      g.attributes['position'].needsUpdate = true;
      m.opacity = Math.max(0, 1 - life / 1.5);
      if (life > 1.5) {
        this.scene.remove(o);
        g.dispose();
        m.dispose();
        this.updaters.splice(this.updaters.indexOf(up), 1);
      }
    };
    this.updaters.push(up);
  }
}
