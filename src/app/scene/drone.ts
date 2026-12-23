import * as T from 'three';
import { box, cyl, mesh, std } from './build';
import type { World } from './world';

/** Pip, the player's drone. `userData.y` is a gentle bob for the station to use. */
export function makeDrone(world: World) {
  const g = new T.Group(),
    { mat, droneShell: shell } = world;
  const body = mesh(new T.SphereGeometry(1, 32, 20), shell);
  body.scale.set(1.15, 0.72, 0.95);
  g.add(body);
  const belly = mesh(new T.SphereGeometry(0.98, 28, 16), mat.dark, 0, -0.13);
  belly.scale.set(1.1, 0.68, 0.92);
  g.add(belly);
  const eye = mesh(new T.SphereGeometry(0.46, 24, 16), std('#071518', 0.06, 0.4), 0.28, 0.06, 0.66),
    iris = mesh(
      new T.SphereGeometry(0.2, 16, 12),
      new T.MeshStandardMaterial({ color: '#c9fff4', emissive: '#7ff5de', emissiveIntensity: 2.6 }),
      0.36,
      0.1,
      0.98,
    );
  const ring = mesh(new T.TorusGeometry(0.47, 0.07, 10, 28), mat.steel, 0.3, 0.06, 0.74);
  ring.rotation.y = 0.28;
  g.add(eye, iris, ring);
  const props: T.Group[] = [];
  for (const [x, z] of [
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ]) {
    const arm = mesh(cyl(0.07, 0.1, 1.35, 8), mat.dark, x * 0.98, 0.28, z * 0.7);
    arm.rotation.set(z * 0.9, 0, -x * 1.15);
    g.add(arm);
    g.add(mesh(cyl(0.17, 0.19, 0.3, 14), mat.steel, x * 1.5, 0.55, z * 1.05));
    const guard = mesh(new T.TorusGeometry(0.68, 0.05, 8, 30), shell, x * 1.5, 0.68, z * 1.05);
    guard.rotation.x = Math.PI / 2;
    g.add(guard);
    const p = new T.Group();
    p.position.set(x * 1.5, 0.74, z * 1.05);
    p.add(mesh(box(1.2, 0.025, 0.12), mat.dark));
    g.add(p);
    props.push(p);
  }
  const bob = Math.random() * 6;
  world.updaters.push((dt, now) => {
    props.forEach((p, i) => (p.rotation.y += dt * (i % 2 ? 17 : -17)));
    g.userData['y'] = Math.sin(now * 1.8 + bob) * 0.09;
  });
  return g;
}
