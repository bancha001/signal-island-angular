import * as T from 'three';
import { Part, fval, ftxt, sideTxt, weigh } from '../../maths/equation';
import { num, plain, poly } from '../../maths/text';
import { Equation, Side } from '../../maths/types';
import { box, clamp, cyl, empty, mesh, std, v3 } from '../build';
import { PADS } from '../land-shape';
import { canvasTex, label } from '../textures';
import type { World } from '../world';
import { BalanceStation, makeGroup, yaw } from './station';

/** Station 2: both sides of an equation in the pans. Crates are x, weights are 1, balloons are negative. */
export function makeBalance(world: World): BalanceStation {
  const { mat } = world;
  const P = PADS.balance,
    dir = v3(-0.62, 0.34, 0.8),
    g = makeGroup(world, P.x, P.h, P.z, yaw(dir));
  g.add(
    mesh(cyl(4.2, 4.6, 0.6, 48), mat.concrete, 0, 0.1),
    mesh(cyl(1.3, 1.9, 0.9), mat.dark, 0, 0.8),
    mesh(cyl(0.32, 0.5, 8, 20), mat.brass, 0, 5),
    mesh(new T.SphereGeometry(0.6, 24, 16), mat.brass, 0, 9.2),
  );
  const beam = new T.Group();
  beam.position.set(0, 8.6, 0.3);
  g.add(beam);
  beam.add(
    mesh(box(11.6, 0.42, 0.36), mat.steel),
    mesh(cyl(0.62, 0.62, 0.7).rotateX(Math.PI / 2), mat.brass, 0, 0, 0.05),
  );
  const needle = mesh(
    new T.ConeGeometry(0.14, 2.2, 10).rotateX(Math.PI),
    mat.orange,
    0,
    -1.2,
    0.35,
  );
  beam.add(needle);
  const pans = [-1, 1].map((s) => {
    const p = new T.Group();
    g.add(p);
    p.add(mesh(box(5, 0.22, 3.6), mat.dark), mesh(box(5.2, 0.12, 3.8), mat.brass, 0, -0.14));
    for (const [x, z] of [
      [-2.4, -1.7],
      [2.4, -1.7],
      [-2.4, 1.7],
      [2.4, 1.7],
    ]) {
      const a = v3(x, 0.1, z),
        b = v3(0, 5.6, 0),
        l = a.distanceTo(b),
        c = mesh(cyl(0.035, 0.035, l, 6), mat.steel);
      c.position.copy(a).add(b).multiplyScalar(0.5);
      c.quaternion.setFromUnitVectors(v3(0, 1, 0), b.clone().sub(a).normalize());
      p.add(c);
    }
    const items = new T.Group();
    items.position.y = 0.11;
    p.add(items);
    return { p, s, items };
  });
  const place = (a: number) => {
    beam.rotation.z = a;
    for (const { p, s } of pans)
      p.position.set(s * 5.6 * Math.cos(a), 8.5 - 5.6 + s * 5.6 * Math.sin(a), 0.3);
  };
  place(0);
  const balloons: { b: T.Group; x: number }[] = [];
  world.updaters.push((dt, t) =>
    balloons.forEach(({ b, x }, i) => {
      b.position.x = x + Math.sin(t * 0.9 + i * 2) * 0.1;
    }),
  );
  const xCrate = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#c88f4b';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 120; i++) {
      c.strokeStyle = `rgba(90,50,15,${Math.random() * 0.3})`;
      const y = Math.random() * h;
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(w, y + 4);
      c.stroke();
    }
    c.lineWidth = 26;
    c.strokeStyle = '#8f5e2b';
    c.strokeRect(0, 0, w, h);
    c.fillStyle = '#fff8e8';
    c.font = 'italic 500 190px "STIX Two Text",Georgia,serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('x', w / 2, h / 2 + 2);
  });
  const teal = std('#0f7f86', 0.35, 0.1);
  const crateMat = std('#ffffff', 0.7, 0, { map: xCrate });
  function balloon(items: T.Group, text: string, x: number, n: number, colour: string) {
    const r = Math.min(1.05, 0.62 + n * 0.035),
      b = new T.Group(),
      y = 2.6;
    const s = mesh(new T.SphereGeometry(r, 28, 20), std(colour, 0.18, 0.05));
    s.scale.y = 1.18;
    s.position.y = y;
    const l = label(text, { size: 0.92, front: true });
    l.position.set(0, y, r);
    b.add(
      s,
      l,
      mesh(new T.ConeGeometry(0.12, 0.2, 8), s.material, 0, y - r * 1.2),
      mesh(cyl(0.018, 0.018, y - r * 1.2, 5), mat.white, 0, (y - r * 1.2) / 2),
    );
    b.position.set(x, 0, 0.9);
    balloons.push({ b, x });
    items.add(b);
  }
  /** Easy to hit, never drawn. */
  const target = (it: T.Group, part: Part, w: number, h: number, d: number, at: T.Vector3) => {
    const m = new T.Mesh(box(w, h, d));
    m.visible = false;
    m.position.copy(at);
    m.userData['part'] = part;
    it.add(m);
  };
  /** A bracket: k equal lots, each on its own tray. */
  function lots(it: T.Group, { k, x, c }: Side) {
    const n = Math.abs(k),
      per = n > 3 ? 2 : 1,
      sc = n > 3 ? 0.92 : 1;
    for (let i = 0; i < n; i++) {
      const lot = new T.Group(),
        row = Math.floor(i / per),
        wide = per === 1 ? 4.2 : 2.3;
      // a last lot on its own sits in the middle
      const col = i === n - 1 && n % per ? 0 : (i % per) - (per - 1) / 2;
      lot.position.set(col * 2.45, row * 1.3, 0);
      lot.scale.setScalar(sc);
      const s = 0.92,
        out = per === 1 ? 1 : 0.58;
      lot.add(
        mesh(box(wide, 0.1, 1.7), mat.wood, 0, 0.05),
        mesh(box(s, s, s), crateMat, -out, 0.1 + s / 2),
        mesh(box(1.05, 0.62, 0.7), c[0] < 0 ? teal : mat.brass, out, 0.41),
      );
      const l = label((c[0] < 0 ? '−' : '+') + ftxt([Math.abs(c[0]), c[1]]), {
        size: 0.85,
        front: true,
      });
      l.position.set(out, 0.41, 0.5);
      lot.add(l);
      it.add(lot);
      if (fval(x) !== 1) throw new Error('Lots hold a single x');
    }
    target(
      it,
      'lot',
      5,
      Math.ceil(n / per) * 1.3 + 0.2,
      2.6,
      v3(0, (Math.ceil(n / per) * 1.3) / 2, 0),
    );
  }
  function fill(it: T.Group, side: Side) {
    empty(it);
    if (side.k !== 1) lots(it, side);
    else pieces(it, side);
    const l = label(plain(sideTxt(side)), { size: 1.35, bg: '#073b45', front: true });
    l.position.set(0, -1.15, 1.9);
    it.add(l);
  }
  function pieces(it: T.Group, side: Side) {
    const x = fval(side.x),
      c = fval(side.c);
    if (x > 0) {
      const n = Math.ceil(x),
        per = n > 9 ? 4 : 3,
        s = n > 9 ? 0.98 : 1.12;
      for (let i = 0; i < n; i++) {
        const part = i === n - 1 && x % 1 ? x % 1 : 1,
          m = mesh(box(s, s * part, s), crateMat);
        m.position.set(
          ((i % per) - (Math.min(n, per) - 1) / 2) * (s + 0.12),
          (s * part) / 2 + Math.floor(i / per) * (s + 0.02),
          -0.85,
        );
        m.rotation.y = Math.sin(i * 7) * 0.05;
        it.add(m);
      }
    }
    if (c > 0) {
      const whole = Math.floor(c),
        tens = whole > 12 ? Math.floor(whole / 10) : 0,
        ones = whole - tens * 10;
      for (let i = 0; i < tens; i++) {
        const m = mesh(
          box(1.35, 0.5, 0.6),
          mat.brass,
          ((i % 3) - (Math.min(tens, 3) - 1) / 2) * 1.5,
          0.25 + Math.floor(i / 3) * 0.54,
          0.28,
        );
        it.add(m);
        const l = label('10', {
          size: 0.56,
          sign: true,
          color: '#3a2405',
          halo: 'rgba(255,225,150,.6)',
        });
        l.position.set(m.position.x, m.position.y, 0.64);
        it.add(l);
      }
      for (let i = 0; i < ones; i++)
        it.add(
          mesh(
            cyl(0.25, 0.27, 0.46, 18),
            mat.brass,
            ((i % 6) - (Math.min(ones, 6) - 1) / 2) * 0.66,
            0.23,
            1.02 + Math.floor(i / 6) * 0.56,
          ),
        );
      if (c % 1) it.add(mesh(cyl(0.25, 0.27, 0.46 * (c % 1), 18), mat.steel, 2.15, 0.1, 1.3));
    }
    if (x < 0)
      balloon(
        it,
        plain(poly([side.x[0], 0])) + (side.x[1] > 1 ? '/' + side.x[1] : ''),
        -1.5,
        -x * 2,
        '#d9481c',
      );
    if (c < 0) balloon(it, ftxt(side.c), 1.45, -c, '#0f7f86');
    // The plain number sits in front of the crates, so its target does too.
    if (x > 0) {
      const high = Math.ceil(Math.ceil(x) / (x > 9 ? 4 : 3)) * 1.14;
      target(it, 'x', 4.6, high, 1.3, v3(0, high / 2, -0.85));
    } else if (x < 0) target(it, 'x', 2.4, 3.8, 1.6, v3(-1.5, 1.9, 0.9));
    if (c > 0) target(it, 'c', 4.8, 0.7, 1.9, v3(0, 0.35, 1.1));
    else if (c < 0) target(it, 'c', 2.4, 3.8, 1.6, v3(1.45, 1.9, 0.9));
  }
  /** How far the beam leans while the sides differ. */
  let lean = 0;
  const tags = new T.Group();
  g.add(tags);
  let tagText = '',
    move = '';
  const hang = (text: string, only?: 'L' | 'R') => {
    if (text + only === tagText) return;
    tagText = text + only;
    move = text;
    empty(tags);
    if (!text) return;
    for (const { s } of pans) {
      if (only && (only === 'L') !== s < 0) continue;
      const l = label(text, { size: 1.5, bg: '#e8501c', front: true });
      l.position.set(s * 5.6, 10.1, 1.2); // above the beam, clear of the tallest stack
      tags.add(l);
    }
  };
  const show = (eq: Equation) => {
    balloons.length = 0;
    fill(pans[0].items, eq.L);
    fill(pans[1].items, eq.R);
  };
  return {
    group: g,
    view: { at: v3(P.x, P.h + 4.9, P.z), dir, size: [19.5, 13.5] },
    setup(q) {
      show(q.eq);
      hang('');
      lean = 0;
      place(0);
    },
    show(eq) {
      show(eq);
      hang('');
    },
    preview: hang,
    async tip(from, to, x, first) {
      const l = first === 'L' ? to.L : from.L,
        r = first === 'R' ? to.R : from.R;
      show({ L: l, R: r });
      hang(move, first === 'L' ? 'R' : 'L'); // still to do
      // expanding changes no weights, so nothing tips
      const extra = weigh(l, x) - weigh(r, x);
      lean = extra && Math.sign(extra) * clamp(Math.abs(extra) * 0.02, 0.07, 0.16);
      if (!lean) return;
      await world.tween(0.4, (k) => place(lean * k));
      await world.wait(0.3);
    },
    async level(to) {
      show(to);
      hang('');
      await world.tween(
        lean ? 0.7 : 0.35,
        (k) => place(lean * Math.cos(k * 11) * (1 - k) * (1 - k)),
        (k) => k,
      );
      lean = 0;
      place(0);
    },
    async win(x) {
      const l = label(`x = ${num(x)}`, { size: 2.2, bg: '#e8501c', front: true });
      l.position.set(0, 6.2, 2.4);
      empty(tags);
      tagText = 'x';
      tags.add(l);
      world.sparks(g.localToWorld(v3(0, 6, 2)), '#ffd27a', 90, 9);
      await world.wait(0.8);
    },
    hit(clientX, clientY) {
      const ray = world.aim(clientX, clientY);
      const seen = pans.flatMap(({ items }, i) =>
        ray
          .intersectObjects(items.children.filter((o) => o.userData['part']))
          .map(({ distance, object }) => ({
            distance,
            on: i ? ('R' as const) : ('L' as const),
            part: object.userData['part'] as Part,
          })),
      );
      return seen.sort((a, b) => a.distance - b.distance)[0] ?? null;
    },
    clear() {
      hang('');
      balloons.length = 0;
      pans.forEach((p) => empty(p.items));
    },
  };
}
