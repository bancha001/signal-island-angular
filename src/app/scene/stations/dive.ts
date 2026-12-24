import * as T from 'three';
import { num } from '../../maths/text';
import { DiveQuestion } from '../../maths/types';
import { box, clamp, cyl, empty, lerp, mesh, std, v3 } from '../build';
import { makeDrone } from '../drone';
import { CUT } from '../scenery';
import { label } from '../textures';
import type { World } from '../world';
import { AnswerStation, makeGroup } from './station';

/** Station 1: a scale through sea level. Pip moves up and down it. */ export function makeDive(
  world: World,
): AnswerStation<DiveQuestion> {
  const { mat } = world;
  const g = makeGroup(world, 0, 0, CUT + 4),
    items = new T.Group();
  g.add(items);
  const gx = -8;
  const rod = mesh(cyl(0.16, 0.16, 42, 12), mat.steel, gx, 0, -0.5);
  g.add(rod);
  for (let y = -20; y <= 20; y++) {
    const big = y % 5 === 0;
    g.add(
      mesh(
        box(big ? 1.5 : 0.7, big ? 0.13 : 0.07, 0.1),
        big ? mat.white : mat.steel,
        gx + (big ? 0.75 : 0.35),
        y,
        -0.4,
      ),
    );
    if (big) {
      const l = label(num(y), {
        size: y ? 1.75 : 2.1,
        color: y > 0 ? '#ffd27a' : y < 0 ? '#9ff0e4' : '#fff',
      });
      l.position.set(gx - 1.7, y, 0);
      g.add(l);
    }
  }
  const buoy = mesh(cyl(1.25, 0.9, 0.9), mat.orange, gx, 0, -0.5);
  g.add(
    buoy,
    mesh(new T.TorusGeometry(1.22, 0.16, 10, 30).rotateX(Math.PI / 2), mat.white, gx, 0.15, -0.5),
  );
  const drone = makeDrone(world);
  drone.scale.setScalar(1.15);
  g.add(drone);
  const lamp = new T.PointLight('#9ff5e6', 0, 16, 1.4);
  lamp.position.set(1, 0, 3.5);
  g.add(lamp);
  const beam = new T.Mesh(
    box(15, 0.07, 0.07),
    new T.MeshBasicMaterial({
      color: '#ff8a4c',
      toneMapped: false,
      transparent: true,
      opacity: 0.95,
    }),
  );
  beam.position.set(-0.5, 0, -0.2);
  g.add(beam);
  const fish: { f: T.Group; y: number; sp: number; x: number }[] = [];
  const fg = new T.SphereGeometry(0.42, 12, 8).scale(1.5, 0.75, 0.35),
    tail = new T.ConeGeometry(0.3, 0.55, 4)
      .scale(1, 1, 0.3)
      .rotateZ(-Math.PI / 2)
      .translate(-0.8, 0, 0);
  for (let i = 0; i < 16; i++) {
    const f = new T.Group(),
      m = i % 3 ? std('#9ec7c4', 0.3, 0.5) : std('#e8a23c', 0.4, 0.2);
    f.add(new T.Mesh(fg, m), new T.Mesh(tail, m));
    f.scale.setScalar(0.6 + ((i * 0.23) % 0.5));
    g.add(f);
    fish.push({ f, y: -3 - ((i * 5.3) % 17), sp: 1 + ((i * 0.37) % 1.2), x: i * 7.1 });
  }
  // from where Pip starts to where the marker is
  const arrow = new T.Group(),
    arrowMat = new T.MeshBasicMaterial({ color: '#ffd27a', toneMapped: false }),
    shaft = new T.Mesh(box(0.2, 1, 0.2), arrowMat),
    head = new T.Mesh(new T.ConeGeometry(0.55, 1, 16), arrowMat),
    startTag = new T.Group();
  arrow.add(shaft, head);
  arrow.position.set(-3.6, 0, 0.4);
  g.add(arrow, startTag);
  const setArrow = (from: number, to: number) => {
    const way = Math.sign(to - from),
      size = Math.abs(to - from);
    arrow.visible = size > 0;
    if (!size) return;
    const body = Math.max(0.01, size - 1);
    shaft.scale.y = body;
    shaft.position.y = from + (way * body) / 2;
    head.position.y = to - way * 0.5;
    head.rotation.z = way > 0 ? 0 : Math.PI;
  };
  const setStart = (v: number) => {
    empty(startTag);
    const l = label(`start ${num(v)}`, { size: 1.35, bg: '#073b45', front: true });
    l.position.set(-3.6, v, 1);
    startTag.add(l);
  };
  let base = 0;
  world.updaters.push((dt, t) => {
    if (!g.visible) return;
    drone.position.y = base + drone.userData['y'] * 1.5;
    lamp.position.y = base;
    lamp.intensity = base < -1 ? 60 : 0;
    for (const u of fish) {
      const x = ((u.x + t * u.sp) % 60) - 30;
      u.f.position.set(x, u.y + Math.sin(t * 0.7 + u.x) * 0.4, -3);
      u.f.rotation.y = Math.sin(t * 5 * u.sp + u.x) * 0.18;
    }
  });
  const chest = new T.Group();
  chest.add(
    mesh(box(2.4, 1.3, 1.5), mat.wood),
    mesh(cyl(0.75, 0.75, 2.4, 20).rotateZ(Math.PI / 2), mat.wood, 0, 0.65),
    mesh(box(0.3, 2.1, 1.6), mat.brass, -0.7, 0.3),
    mesh(box(0.3, 2.1, 1.6), mat.brass, 0.7, 0.3),
    mesh(box(0.5, 0.5, 0.2), mat.glow, 0, 0.5, 0.8),
  );
  chest.position.x = 5.2;
  g.add(chest);
  const move = async (a: number, b: number) => {
    await world.tween(clamp(Math.abs(b - a) * 0.11, 0.35, 1.8), (k) => {
      base = lerp(a, b, k);
      drone.rotation.x = Math.sin(k * Math.PI) * 0.12 * Math.sign(a - b);
    });
    await world.wait(0.12);
  };
  const setTag = (v: number) => {
    empty(items);
    const tag = label(num(v), { size: 1.7, bg: '#e8501c', front: true });
    tag.position.set(8.3, v, 1);
    items.add(tag);
  };
  const run = async (p: number[]) => {
    base = p[0];
    for (let i = 1; i < p.length; i++) await move(p[i - 1], p[i]);
  };
  const found = (q: DiveQuestion) => {
    chest.visible = true;
    chest.position.y = q.ans['v'];
    world.sparks(v3(5.2, q.ans['v'], CUT + 5), '#ffd27a');
  };
  return {
    group: g,
    sliced: true,
    view: { at: v3(-0.5, 0, CUT + 4), dir: v3(0, 0.0, 1), size: [25, 45] },
    setup(q) {
      chest.visible = false;
      base = q.path[0];
      drone.position.x = 0;
      setStart(q.path[0]);
      setTag(0);
      beam.position.y = 0;
      setArrow(q.path[0], 0);
    },
    preview(v, q) {
      setArrow(q.path[0], v['v']);
      beam.position.y = v['v'];
      setTag(v['v']);
    },
    async play(v, ok, q) {
      if (ok) {
        await run(q.path);
        found(q);
        await world.wait(0.5);
      } else {
        await move(base, v['v']);
        await world.shake(drone);
        await move(v['v'], q.path[0]);
      }
    },
    async reveal(q) {
      setArrow(q.path[0], q.ans['v']);
      beam.position.y = q.ans['v'];
      setTag(q.ans['v']);
      await run(q.path);
      found(q);
      await world.wait(0.4);
    },
    drag(clientX, clientY) {
      const p = world.pointAt(clientX, clientY, CUT + 4);
      return p && { v: clamp(Math.round(p.y), -20, 20) };
    },
    clear() {
      empty(items);
      empty(startTag);
      arrow.visible = false;
      chest.visible = false;
    },
  };
}
