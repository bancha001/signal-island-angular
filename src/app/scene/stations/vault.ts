import * as T from 'three';
import { num, plain, signed } from '../../maths/text';
import { FactorQuestion, Values } from '../../maths/types';
import { clamp, cyl, empty, mesh, std, v3 } from '../build';
import { PADS } from '../land-shape';
import { canvasTex, label } from '../textures';
import type { World } from '../world';
import { AnswerStation, makeGroup } from './station';

/** How far a dial turns for each 1. */
const STEP = 0.314;

interface Dial {
  g: T.Group;
  knob: T.Group;
  /** Angle the knob is turning towards. */
  to: number;
  v?: number;
  l?: T.Sprite;
}

/** Station 4: a vault door. The dials are the missing numbers in the brackets. */ export function makeVault(
  world: World,
): AnswerStation<FactorQuestion> {
  const { mat } = world;
  const P = PADS.vault,
    g = makeGroup(world, P.x, P.h, P.z - 6),
    items = new T.Group(),
    R = 3.7,
    cy = 5.4;
  const sh = new T.Shape();
  sh.moveTo(-9, -1);
  sh.lineTo(9, -1);
  sh.lineTo(9, 9.5);
  sh.lineTo(7.4, 11.6);
  sh.lineTo(-7.4, 11.6);
  sh.lineTo(-9, 9.5);
  const hole = new T.Path();
  hole.absarc(0, cy, R + 0.12, 0, Math.PI * 2, true);
  sh.holes.push(hole);
  g.add(
    mesh(
      new T.ExtrudeGeometry(sh, {
        depth: 2.4,
        bevelEnabled: true,
        bevelSize: 0.18,
        bevelThickness: 0.18,
        curveSegments: 60,
      }).translate(0, 0, -2.4),
      mat.concrete,
    ),
  );
  const rim = mesh(new T.TorusGeometry(R + 0.3, 0.3, 16, 72), mat.dark, 0, cy, 0.15);
  g.add(rim);
  for (let i = 0; i < 16; i++)
    g.add(
      mesh(
        new T.SphereGeometry(0.13, 10, 8),
        mat.steel,
        Math.cos(i * 0.3927) * (R + 0.3),
        cy + Math.sin(i * 0.3927) * (R + 0.3),
        0.45,
      ),
    );
  const cave = new T.Mesh(
    cyl(R, R * 0.8, 7, 48).rotateX(Math.PI / 2),
    new T.MeshStandardMaterial({
      color: '#3a2c1c',
      side: T.BackSide,
      roughness: 0.8,
      emissive: '#ff9a3a',
      emissiveIntensity: 0.35,
    }),
  );
  cave.position.set(0, cy, -4.5);
  g.add(cave);
  const core = mesh(
    new T.OctahedronGeometry(1.25, 0),
    new T.MeshStandardMaterial({
      color: '#ffd98a',
      emissive: '#ffae3c',
      emissiveIntensity: 2.4,
      roughness: 0.15,
      metalness: 0.1,
    }),
    0,
    cy,
    -3,
  );
  core.scale.y = 1.5;
  g.add(core);
  const glow = new T.PointLight('#ffb457', 0, 40, 1.3);
  glow.position.set(0, cy, -1);
  g.add(glow);
  for (const [x, y, z, s] of [
    [-10.5, 2, -1, 4],
    [10.7, 1.6, -1.4, 4.3],
    [-11, 7, -4, 4.4],
    [11, 7.5, -4.4, 4.6],
    [0, 15.4, -6, 6],
    [-7.6, 13, -5, 4.6],
    [7.5, 13.2, -5, 4.7],
  ]) {
    const r = new T.SphereGeometry(s, 40, 28),
      p = r.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const f =
        1 +
        Math.sin(p.getX(i) * 1.3 + x) * 0.07 +
        Math.sin(p.getY(i) * 1.9 + p.getZ(i) * 1.1) * 0.08;
      p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f);
    }
    r.computeVertexNormals();
    g.add(mesh(r, std('#7d7466', 0.97, 0, { bumpMap: mat.concrete.map, bumpScale: 3 }), x, y, z));
  }
  const hinge = new T.Group();
  hinge.position.set(-R, cy, 0);
  g.add(hinge);
  const door = new T.Group();
  door.position.x = R;
  hinge.add(door);
  door.add(
    mesh(cyl(R, R - 0.15, 1.1, 72).rotateX(Math.PI / 2), mat.steel, 0, 0, -0.4),
    mesh(new T.TorusGeometry(R - 0.35, 0.13, 12, 72), mat.dark, 0, 0, 0.18),
    mesh(
      cyl(R - 0.75, R - 0.75, 0.16, 72).rotateX(Math.PI / 2),
      std('#5d6c70', 0.42, 0.9),
      0,
      0,
      0.2,
    ),
  );
  for (let i = 0; i < 12; i++)
    door.add(
      mesh(
        cyl(0.16, 0.16, 0.3, 12).rotateX(Math.PI / 2),
        mat.brass,
        Math.cos(i * 0.5236) * (R - 0.35),
        Math.sin(i * 0.5236) * (R - 0.35),
        0.25,
      ),
    );
  door.add(items);
  const face = canvasTex(256, 256, (c, w) => {
    c.fillStyle = '#17262b';
    c.fillRect(0, 0, w, w);
    c.translate(128, 128);
    for (let i = 0; i < 40; i++) {
      c.rotate(Math.PI / 20);
      c.fillStyle = i % 5 ? '#c9d4d4' : '#ff8a4c';
      c.fillRect(-1.5, -120, 3, i % 5 ? 14 : 26);
    }
  });
  let dials: Dial[] = [],
    keys: string[] = [],
    open = 0;
  const sign = new T.Group();
  g.add(sign);
  const setOpen = (k: number) => {
    open = k;
    hinge.rotation.y = -k * 1.95;
    glow.intensity = k * 70;
  };
  world.updaters.push((dt, t) => {
    if (g.visible) {
      core.rotation.y += dt * 0.9;
      core.position.y = cy + Math.sin(t * 1.4) * 0.2;
    }
  });
  const setDial = (d: Dial, v: number) => {
    if (d.v === v) return;
    d.v = v;
    if (d.l) {
      d.g.remove(d.l);
      d.l.material.map?.dispose();
    }
    d.l = label(num(v), { size: 1.05 });
    d.l.position.set(0, 0, 0.75);
    d.g.add(d.l);
    d.to = -v * STEP;
  };
  world.updaters.push((dt) =>
    dials.forEach((d) => (d.knob.rotation.z += (d.to - d.knob.rotation.z) * Math.min(1, dt * 9))),
  );
  let asked: FactorQuestion | null = null;
  const written = new T.Group();
  g.add(written);
  /** The brackets as they stand, written on the door above the dials. */
  const write = (v: Values) => {
    empty(written);
    if (!asked) return;
    const { fields, template } = asked;
    const text = template.replace(/\{(\w+)\}/g, (_, key: string) =>
      fields.find((f) => f.key === key)?.sign ? signed(v[key]) : num(v[key]),
    );
    const l = label(plain(text), { size: 1.15, bg: '#e8501c' });
    l.position.set(0, cy + 2.15, 1);
    written.add(l);
  };
  const show = (v: Values) => {
    keys.forEach((k, i) => setDial(dials[i], v[k]));
    write(v);
  };
  const depth = P.z - 6 + 0.6;
  /** The dial at a point on screen, and the angle of that point around it. */
  const around = (clientX: number, clientY: number, i?: number) => {
    const p = world.pointAt(clientX, clientY, depth);
    if (!p) return null;
    const at = (d: Dial) => ({
      x: p.x - P.x - d.g.position.x,
      y: p.y - P.h - cy - d.g.position.y,
    });
    const n =
      i ?? dials.findIndex((d) => Math.hypot(at(d).x, at(d).y) < (dials.length > 2 ? 0.98 : 1.25));
    if (n < 0) return null;
    const { x, y } = at(dials[n]);
    return { n, angle: Math.atan2(y, x) };
  };
  /** The dial being turned: last angle, and turn not yet used up. */
  let grip: { n: number; angle: number; left: number } | null = null;
  const unlock = async () => {
    await world.tween(1.5, setOpen);
    world.sparks(v3(P.x, P.h + cy, P.z - 5), '#ffc34d', 90, 9);
    await world.wait(0.5);
  };
  return {
    group: g,
    view: { at: v3(P.x, P.h + 5.7, P.z - 6), dir: v3(0.06, 0.04, 1), size: [17, 13.6] },
    setup(q) {
      asked = q;
      grip = null;
      empty(items);
      keys = q.fields.map((f) => f.key);
      const n = keys.length,
        r = n > 2 ? 0.92 : 1.2;
      dials = keys.map((_, i) => {
        const d: Dial = { g: new T.Group(), knob: new T.Group(), to: 0 };
        d.g.position.set((i - (n - 1) / 2) * (r * 2 + 0.12), -0.1, 0.3);
        d.knob.add(
          mesh(cyl(r, r, 0.4, 40).rotateX(Math.PI / 2), mat.brass),
          new T.Mesh(
            new T.CircleGeometry(r * 0.9, 40).translate(0, 0, 0.215),
            std('#fff', 0.5, 0.3, { map: face }),
          ),
        );
        d.g.add(d.knob);
        items.add(d.g);
        return d;
      });
      show(Object.fromEntries(q.fields.map((f) => [f.key, f.start])));
      if (open) world.tween(0.8, (k) => setOpen(1 - k));
      const s = label(plain(q.prompt), { size: 1.35, bg: '#073b45' });
      s.position.set(0, 10.35, 1);
      empty(sign);
      sign.add(s);
    },
    preview: show,
    pick(clientX, clientY) {
      const at = around(clientX, clientY);
      return at && keys[at.n];
    },
    drag(clientX, clientY, q, now, moving) {
      if (!moving) {
        const at = around(clientX, clientY);
        grip = at && { ...at, left: 0 };
        return null;
      }
      const at = grip && around(clientX, clientY, grip.n);
      if (!grip || !at) return null;
      // clockwise is up, one step for each fat mark on the dial
      let turn = grip.angle - at.angle;
      if (turn > Math.PI) turn -= 2 * Math.PI;
      if (turn < -Math.PI) turn += 2 * Math.PI;
      grip.angle = at.angle;
      grip.left += turn;
      const steps = Math.trunc(grip.left / STEP);
      if (!steps) return null;
      grip.left -= steps * STEP;
      const f = q.fields[grip.n];
      return { [f.key]: clamp(now[f.key] + steps, f.min, f.max) };
    },
    async play(v, ok) {
      if (ok) {
        empty(written);
        await unlock();
      } else {
        await world.tween(
          0.5,
          (k) => (door.rotation.z = Math.sin(k * 24) * 0.05 * (1 - k)),
          (k) => k,
        );
        door.rotation.z = 0;
      }
    },
    async reveal(q) {
      show(q.ans);
      await world.wait(0.9);
      empty(written);
      await unlock();
    },
    clear() {
      asked = null;
      grip = null;
      empty(written);
      empty(items);
      dials = [];
      keys = [];
      setOpen(0);
      empty(sign);
    },
  };
}
