import * as T from 'three';

/** Shorthand used all over the 3D code. */
export const v3 = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const std = (
  color: string,
  roughness = 0.5,
  metalness = 0,
  more: T.MeshStandardMaterialParameters = {},
) => new T.MeshStandardMaterial({ color, roughness, metalness, ...more });
export function mesh<M extends T.Material>(g: T.BufferGeometry, m: M, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  return o;
}
export const box = (w: number, h: number, d: number) => new T.BoxGeometry(w, h, d);
export const cyl = (a: number, b: number, h: number, n = 28) => new T.CylinderGeometry(a, b, h, n);

/** Remove and free everything inside a group. */
export function empty(g: T.Object3D) {
  for (const o of g.children.slice()) {
    g.remove(o);
    o.traverse((c) => {
      if (c instanceof T.Sprite) {
        c.material.map?.dispose();
        c.material.dispose();
      } else if (c instanceof T.Mesh) c.geometry.dispose();
    });
  }
}
