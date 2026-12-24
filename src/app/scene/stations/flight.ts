import * as T from 'three';
import { num } from '../../maths/text';
import { FlightQuestion, Values } from '../../maths/types';
import { box, clamp, empty, mesh, std, v3 } from '../build';
import { makeDrone } from '../drone';
import { label } from '../textures';
import type { World } from '../world';
import { AnswerStation, makeGroup } from './station';

/** World units for one square of the board. */
const SQUARE = 1.25;
type Ring = T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
type Path = (x: number) => number;

/** Station 5: Pip flies along the parabola, through the rings if it is right. */ export function makeFlight(
  world: World,
): AnswerStation<FlightQuestion> {
  const { mat } = world;
  const U = SQUARE,
    C = v3(112, 19, -6),
    g = makeGroup(world, C.x, C.y, C.z),
    items = new T.Group(),
    trails = new T.Group(),
    draft = new T.Group();
  g.add(items, trails, draft);
  const back = new T.Mesh(
    new T.PlaneGeometry(20 * U, 20 * U),
    new T.MeshBasicMaterial({
      color: '#04303b',
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      fog: false,
    }),
  );
  back.position.z = -0.6;
  back.renderOrder = 1;
  g.add(back);
  const pts: T.Vector3[] = [];
  for (let i = -10; i <= 10; i++)
    pts.push(
      v3(i * U, -10 * U, -0.5),
      v3(i * U, 10 * U, -0.5),
      v3(-10 * U, i * U, -0.5),
      v3(10 * U, i * U, -0.5),
    );
  const grid = new T.LineSegments(
    new T.BufferGeometry().setFromPoints(pts),
    new T.LineBasicMaterial({ color: '#8fd6d2', transparent: true, opacity: 0.3, fog: false }),
  );
  grid.renderOrder = 2;
  g.add(grid);
  const ax = new T.MeshBasicMaterial({ color: '#f4fbf6', toneMapped: false, fog: false });
  g.add(new T.Mesh(box(20.6 * U, 0.09, 0.09), ax), new T.Mesh(box(0.09, 20.6 * U, 0.09), ax));
  for (let i = -8; i <= 8; i += 2)
    if (i) {
      const a = label(num(i), { size: 0.92 }),
        b = label(num(i), { size: 0.92 });
      a.position.set(i * U, -0.75, 0);
      b.position.set(-0.85, i * U, 0);
      g.add(a, b);
    }
  const lx = label('x', { size: 1.5 }),
    ly = label('y', { size: 1.5 });
  lx.position.set(10.7 * U, 0, 0);
  ly.position.set(0, 10.8 * U, 0);
  g.add(lx, ly);
  // sea stacks on the horizon
  for (const [x, z, s, h] of [
    [62, -120, 8, 20],
    [84, -150, 6, 13],
    [168, -135, 9, 24],
    [184, -170, 7, 15],
    [196, -120, 6, 10],
  ]) {
    const r = new T.CylinderGeometry(s * 0.55, s, h + 8, 26, 14),
      p = r.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const f =
        1 + Math.sin(p.getY(i) * 0.9 + x) * 0.1 + Math.sin(p.getX(i) * 1.1 + p.getZ(i) * 0.9) * 0.1;
      p.setX(i, p.getX(i) * f);
      p.setZ(i, p.getZ(i) * f);
    }
    r.computeVertexNormals();
    const m = mesh(
      r,
      std('#7c7263', 0.95, 0, { bumpMap: mat.concrete.map, bumpScale: 3 }),
      x,
      h / 2 - 4,
      z,
    );
    world.scene.add(m);
    const top = mesh(
      new T.SphereGeometry(s * 0.62, 18, 10).scale(1, 0.35, 1),
      std('#4e6e33', 0.95),
      x,
      h - 0.2,
      z,
    );
    world.scene.add(top);
  }
  const drone = makeDrone(world);
  drone.scale.setScalar(0.62);
  g.add(drone);
  const home = v3(-11.2 * U, 0, 0.4);
  let flying = false,
    rings: Ring[] = [],
    beacon: T.Group | null = null;
  const trailMats: T.Material[] = [];
  world.updaters.push((dt, t) => {
    if (!flying) drone.position.set(home.x, home.y + drone.userData['y'] * 3, home.z);
    rings.forEach((r, i) => {
      r.rotation.y = 0.75 + Math.sin(t * 0.8 + i) * 0.2;
    });
  });
  const gold = () =>
      new T.MeshStandardMaterial({
        color: '#ffc13d',
        emissive: '#c97a00',
        emissiveIntensity: 0.55,
        metalness: 0.7,
        roughness: 0.25,
        fog: false,
      }),
    silver = () =>
      new T.MeshStandardMaterial({
        color: '#dfeeee',
        emissive: '#4f8f90',
        emissiveIntensity: 0.5,
        metalness: 0.7,
        roughness: 0.25,
        fog: false,
      });
  function pathOf(f: Path) {
    let best: T.Vector3[] = [],
      cur: T.Vector3[] = [];
    for (let x = -9.9; x <= 9.9; x += 0.06) {
      const y = f(x);
      if (Math.abs(y) <= 9.9) cur.push(v3(x * U, y * U, 0.4));
      else {
        if (cur.length > best.length) best = cur;
        cur = [];
      }
    }
    return cur.length > best.length ? cur : best;
  }
  async function fly(f: Path, good: boolean) {
    const p = pathOf(f);
    if (p.length < 4) {
      flying = true;
      await world.shake(drone);
      flying = false;
      return;
    }
    const curve = new T.CatmullRomCurve3(p),
      geo = new T.TubeGeometry(curve, 260, 0.1, 8),
      m = new T.MeshBasicMaterial({
        color: good ? '#ffd257' : '#ff7a3c',
        toneMapped: false,
        transparent: true,
        fog: false,
      }),
      tube = new T.Mesh(geo, m),
      total = geo.index!.count;
    geo.setDrawRange(0, 0);
    trails.add(tube);
    trailMats.push(m);
    flying = true;
    const lit = new Set<number>(),
      a = drone.position.clone();
    await world.tween(0.55, (k) => drone.position.lerpVectors(a, p[0], k));
    await world.tween(
      2.3,
      (k) => {
        const u = clamp(k, 0, 1);
        curve.getPointAt(u, drone.position);
        const d = curve.getTangentAt(u);
        drone.rotation.z = clamp(d.y * 0.55, -0.6, 0.6);
        geo.setDrawRange(0, Math.floor(u * 260) * 48);
        rings.forEach((r, i) => {
          if (!lit.has(i) && r.position.distanceTo(drone.position) < 0.55) {
            lit.add(i);
            r.material.emissiveIntensity = 2.6;
            world.onRing?.(lit.size);
            world.sparks(g.localToWorld(r.position.clone()), '#ffd257', 26, 4);
          }
        });
      },
      (k) => k,
    );
    geo.setDrawRange(0, total);
    const end = drone.position.clone();
    drone.rotation.z = 0;
    await world.wait(0.35);
    if (!good) {
      rings.forEach((r) => (r.material.emissiveIntensity = 0.55));
      m.opacity = 0.4;
      await world.tween(0.7, (k) => drone.position.lerpVectors(end, home, k));
      flying = false;
    }
  }
  const clearTrails = () => {
    empty(trails);
    trailMats.length = 0;
  };
  /** The curve for the numbers as they stand, before Pip flies it. */
  const draftMat = new T.MeshBasicMaterial({
    color: '#ff9a62',
    toneMapped: false,
    transparent: true,
    opacity: 0.75,
    fog: false,
  });
  const sketch = (f: Path) => {
    empty(draft);
    const p = pathOf(f);
    if (p.length < 4) return;
    draft.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(p), 160, 0.07, 6), draftMat));
  };
  const setBeacon = (v: Values) => {
    if (!beacon) {
      beacon = new T.Group();
      beacon.add(
        mesh(
          new T.SphereGeometry(0.34, 20, 14),
          new T.MeshStandardMaterial({
            color: '#ff7a3c',
            emissive: '#ff5a1c',
            emissiveIntensity: 2.2,
          }),
        ),
        mesh(
          new T.TorusGeometry(0.7, 0.06, 8, 30),
          new T.MeshBasicMaterial({ color: '#ffd9c4', toneMapped: false }),
        ),
      );
      items.add(beacon);
    }
    beacon.position.set(v['h'] * U, v['k'] * U, 0.4);
  };
  return {
    group: g,
    view: { at: C.clone(), dir: v3(0, 0.02, 1), size: [31, 30] },
    setup(q) {
      empty(items);
      clearTrails();
      empty(draft);
      beacon = null;
      flying = false;
      drone.rotation.z = 0;
      // the gold label goes on the far side of the turning point from the silver rings
      const [turn, side] = q.rings;
      const below = !!turn && (side[1] > turn[1] ? turn[1] > -8 : turn[1] > 7);
      rings = q.rings.map(([x, y], i) => {
        const r = mesh(
          new T.TorusGeometry(i ? 0.78 : 0.92, 0.13, 14, 40),
          i ? silver() : gold(),
          x * U,
          y * U,
          0.4,
        );
        items.add(r);
        if (q.beacon !== true) {
          const l = label(`(${num(x)}, ${num(y)})`, {
            size: 0.95,
            color: i ? '#e6fbf8' : '#ffdf8a',
            front: true,
          });
          l.position.set(x * U + (i === 1 ? -2 : 2), y * U + (i ? 0.3 : below ? -1.5 : 1.5), 1);
          if (!i) l.position.x = x * U;
          items.add(l);
        }
        return r;
      });
      if (q.beacon) setBeacon({ h: 0, k: 0 });
    },
    preview(v, q) {
      if (q.beacon) setBeacon(v);
      else if (q.live) sketch(q.fn(v));
    },
    async play(v, ok, q) {
      trailMats.forEach((m) => (m.opacity = 0.18));
      if (q.beacon && beacon && !ok) return world.shake(beacon);
      await fly(q.fn(v), ok);
      if (ok) {
        world.sparks(g.localToWorld(v3(0, 0, 1)), '#ffd257', 90, 12);
        await world.wait(0.5);
      }
    },
    async reveal(q) {
      if (q.beacon) setBeacon(q.ans);
      clearTrails();
      empty(draft);
      await fly(q.fn(q.ans), true);
      await world.wait(0.4);
    },
    drag(clientX, clientY, q) {
      const p = q.beacon && world.pointAt(clientX, clientY, C.z);
      if (!p) return null;
      const h = Math.round((p.x - C.x) / U),
        k = Math.round((p.y - C.y) / U);
      return Math.abs(h) < 10 && Math.abs(k) < 10 ? { h, k } : null;
    },
    clear() {
      empty(items);
      clearTrails();
      empty(draft);
      rings = [];
      beacon = null;
      flying = false;
    },
  };
}
