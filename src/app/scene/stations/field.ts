import * as T from 'three';
import { plain } from '../../maths/text';
import { termTxt } from '../../maths/questions/expanding';
import { FieldLayout, Term } from '../../maths/types';
import { box, clamp, empty, lerp, mesh, std, v3 } from '../build';
import { PADS } from '../land-shape';
import { LabelOptions, canvasTex, label } from '../textures';
import type { World } from '../world';
import { FieldStation, makeGroup, yaw } from './station';

interface Cell {
  i: number;
  j: number;
  m: T.Mesh<T.BufferGeometry, T.Material>;
  l: T.Sprite;
  w: number;
  h: number;
  tag: (txt: string, x: number, z: number, o: LabelOptions) => T.Sprite;
}

/** Station 3: a product of brackets as the area of a field, one plot for each pair of terms. */ export function makeField(
  world: World,
): FieldStation {
  const { mat } = world;
  const P = PADS.field,
    dir = v3(0.28, 1.05, 0.8),
    g = makeGroup(world, P.x, P.h, P.z, yaw(dir)),
    items = new T.Group();
  g.add(items);
  const solar = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#0d2c5e';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const r = c.createLinearGradient(i * 64, j * 64, i * 64 + 64, j * 64 + 64);
        r.addColorStop(0, '#1b4f97');
        r.addColorStop(1, '#0a2149');
        c.fillStyle = r;
        c.fillRect(i * 64 + 3, j * 64 + 3, 58, 58);
        c.fillStyle = 'rgba(220,235,255,.35)';
        c.fillRect(i * 64 + 20, j * 64 + 3, 1.5, 58);
        c.fillRect(i * 64 + 42, j * 64 + 3, 1.5, 58);
      }
  });
  const crop = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#4a3620';
    c.fillRect(0, 0, w, h);
    for (let r = 0; r < 6; r++)
      for (let i = 0; i < 260; i++) {
        c.fillStyle = `hsl(${85 + Math.random() * 30},${50 + Math.random() * 25}%,${22 + Math.random() * 26}%)`;
        c.beginPath();
        c.ellipse(
          Math.random() * w,
          r * 43 + 21 + (Math.random() - 0.5) * 26,
          5,
          3,
          Math.random() * 3,
          0,
          7,
        );
        c.fill();
      }
  });
  const wheat = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#b98a2e';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = `hsl(${38 + Math.random() * 12},${60 + Math.random() * 20}%,${40 + Math.random() * 30}%)`;
      c.fillRect(Math.random() * w, Math.random() * h, 2, 8);
    }
  });
  const look = [
      std('#fff', 0.8, 0, { map: wheat }),
      std('#fff', 0.85, 0, { map: crop }),
      std('#fff', 0.22, 0.35, { map: solar }),
    ],
    soil = std('#8a6c4a', 0.95),
    pit = std('#7d2418', 0.9),
    hot = new T.MeshBasicMaterial({ color: '#ff7a3c', toneMapped: false });
  const len = (t: Term) =>
    t.p === 1 ? 5.2 + (Math.abs(t.c) - 1) * 1.3 : clamp(Math.abs(t.c) * 0.85, 2.3, 5.5);
  const wall = mesh(box(1, 1, 1), mat.concrete);
  g.add(wall);
  let sides: { row: T.Sprite[]; col: T.Sprite[] } = { row: [], col: [] };
  let cells: Cell[] = [],
    frame: T.Group | null = null;
  const layOut = (q: FieldLayout) => {
    empty(items);
    cells = [];
    sides = { row: [], col: [] };
    const colW = q.cols.map(len),
      rowH = q.rows.map((r) => (q.rows.length === 1 ? 4.6 : len(r))),
      tw = colW.reduce((a, b) => a + b) + 0.3 * (colW.length - 1),
      th = rowH.reduce((a, b) => a + b) + 0.3 * (rowH.length - 1),
      k = Math.min(1.5, 13.5 / tw, 9.6 / th);
    items.scale.set(k, 1, k);
    wall.scale.set(tw * k + 0.9, 0.7, th * k + 0.9);
    wall.position.y = -0.25;
    const tag: Cell['tag'] = (txt, x, z, o) => {
      const l = label(txt, { size: 1.55, ...o });
      l.position.set(x, 1.9, z);
      l.scale.x /= k;
      items.add(l);
      return l;
    };
    let z = -th / 2;
    q.rows.forEach((r, i) => {
      let x = -tw / 2;
      sides.row.push(
        tag(plain(termTxt(r)), x - 1.5 / k, z + rowH[i] / 2, {
          bg: r.c < 0 ? '#a5301b' : '#073b45',
          front: true,
        }),
      );
      q.cols.forEach((c, j) => {
        if (!i)
          sides.col.push(
            tag(plain(termTxt(c)), x + colW[j] / 2, z - 1.35 / k, {
              bg: c.c < 0 ? '#a5301b' : '#073b45',
              front: true,
            }),
          );
        const m = mesh(
            box(colW[j], 1.2, rowH[i]),
            soil.clone() as T.Material,
            x + colW[j] / 2,
            0.36,
            z + rowH[i] / 2,
          ),
          l = tag('?', m.position.x, m.position.z, { front: true });
        m.userData['cell'] = cells.length;
        items.add(m);
        cells.push({ i, j, m, l, w: colW[j], h: rowH[i], tag });
        x += colW[j] + 0.3;
      });
      z += rowH[i] + 0.3;
    });
    frame = new T.Group();
    items.add(frame);
    focus(0);
  };
  const focus = (n: number) => {
    if (!frame) return;
    empty(frame);
    const c = cells[n];
    // the two sides that make this plot stand out, the others fade
    sides.row.forEach((l, i) => (l.material.opacity = !c || c.i === i ? 1 : 0.35));
    sides.col.forEach((l, j) => (l.material.opacity = !c || c.j === j ? 1 : 0.35));
    if (!c) return;
    const y = 1.05;
    for (const s of [-1, 1]) {
      const a = new T.Mesh(box(c.w + 0.2, 0.14, 0.18), hot),
        b = new T.Mesh(box(0.18, 0.14, c.h + 0.2), hot);
      a.position.set(c.m.position.x, y, c.m.position.z + (s * c.h) / 2);
      b.position.set(c.m.position.x + (s * c.w) / 2, y, c.m.position.z);
      frame.add(a, b);
    }
  };
  /** Between levels the field shows a finished crop. */
  const idle = () => {
    layOut({
      rows: [
        { c: 1, p: 1 },
        { c: 2, p: 0 },
      ],
      cols: [
        { c: 1, p: 1 },
        { c: 3, p: 0 },
      ],
    });
    if (frame) empty(frame);
    frame = null;
    cells.forEach(({ i, j, m }) => {
      m.material = look[2 - i - j];
      m.position.y = 0.7;
    });
    items.children.slice().forEach((o) => {
      if (o instanceof T.Sprite) items.remove(o);
    });
  };
  idle();
  return {
    group: g,
    view: { at: v3(P.x, P.h + 0.4, P.z), dir, size: [20, 17] },
    setup: layOut,
    focus,
    async fillCell(n, t) {
      const c = cells[n],
        neg = t.c < 0;
      c.m.material = neg ? pit : look[t.p];
      if (look[t.p] === c.m.material) {
        const u = c.m.geometry.attributes['uv'];
        for (let i = 0; i < u.count; i++)
          u.setXY(
            i,
            u.getX(i) * Math.max(1, Math.round(c.w / 2.4)),
            u.getY(i) * Math.max(1, Math.round(c.h / 2.4)),
          );
      }
      items.remove(c.l);
      c.l = c.tag(plain(termTxt(t)), c.m.position.x, c.m.position.z, {
        front: true,
        color: neg ? '#ffd9cc' : '#fff',
      });
      if (neg) {
        const rim = mesh(
          box(c.w, 0.1, c.h),
          std('#3c0f0a', 1),
          c.m.position.x,
          0.4,
          c.m.position.z,
        );
        rim.visible = false;
        items.add(rim);
      }
      await world.tween(0.5, (k) => {
        c.m.position.y = lerp(0.36, neg ? -0.35 : 1.0, 1 - Math.pow(1 - k, 3));
        c.l.position.y = neg ? 1.2 : 2.6;
      });
    },
    async wrongCell(n) {
      const m = cells[n].m;
      await world.tween(
        0.4,
        (k) => (m.position.y = 0.36 + Math.sin(k * 20) * 0.14 * (1 - k)),
        (k) => k,
      );
      m.position.y = 0.36;
    },
    hit(clientX, clientY) {
      const ray = world.aim(clientX, clientY);
      const h = ray.intersectObjects(cells.map((c) => c.m))[0];
      return h ? h.object.userData['cell'] : -1;
    },
    preview() {},
    async play(v, ok) {
      if (ok) {
        world.sparks(v3(P.x, P.h + 3, P.z), '#ffe08a', 110, 11);
        await world.tween(0.8, (k) => (items.position.y = Math.sin(k * Math.PI) * 0.7));
      } else await world.shake(items);
    },
    async reveal() {
      await world.wait(0.2);
    },
    clear: idle,
  };
}
