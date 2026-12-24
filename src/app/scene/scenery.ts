import * as T from 'three';
import { box, clamp, cyl, mesh, smooth, std, v3 } from './build';
import { PADS, TOP, fbm, land, noise } from './land-shape';
import { GL, OUT, uni } from './shaders';
import { Materials, canvasTex, grain } from './textures';

export const CUT = 74; // the sea is sliced open here so you can see underwater

export function makeSky() {
  return new T.Mesh(
    new T.SphereGeometry(900, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: uni,
      vertexShader:
        'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        GL +
        'varying vec3 vD;void main(){vec3 d=normalize(vD);vec3 c=skyCol(d,1.);c+=vec3(1.,.9,.7)*smoothstep(.9994,.9998,dot(d,uSun))*6.;gl_FragColor=vec4(c,1.);' +
        OUT +
        '}',
    }),
  );
}

/** The sea, and the glassy slice of it seen from the dive station. */
export function makeSea(scene: T.Scene) {
  const N = 192,
    S = 160,
    data = new Uint8Array(N * N * 4); // land height, so the shallows and foam follow the shore
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++)
      data[(j * N + i) * 4] = clamp(
        (land((i / (N - 1) - 0.5) * S, (j / (N - 1) - 0.5) * S) + 10) * 12.75,
        0,
        255,
      );
  const tex = new T.DataTexture(data, N, N);
  tex.magFilter = tex.minFilter = T.LinearFilter;
  tex.needsUpdate = true;
  const g = new T.PlaneGeometry(1700, 1700, 340, 340).rotateX(-Math.PI / 2);
  const sea = new T.Mesh(
    g,
    new T.ShaderMaterial({
      uniforms: { ...uni, uH: { value: tex }, uCut: { value: 1e4 } },
      vertexShader:
        GL +
        'varying vec3 vP;void main(){vec4 p=modelMatrix*vec4(position,1.);p.y+=wave(p.xz);vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader:
        GL +
        `varying vec3 vP;uniform sampler2D uH;uniform float uCut;
      float hh(vec2 p){return fb(p*.35+vec2(uT*.13,uT*.09))*1.1+fb(p*.9-vec2(uT*.2,-uT*.12))*.5+vn(p*3.2+uT*.6)*.09;}
      void main(){ if(vP.z>uCut) discard;
        vec3 V=normalize(cameraPosition-vP);float dist=length(cameraPosition-vP);
        float e=.12+dist*.004,k=1./(1.+dist*.012);vec2 p=vP.xz;float a=hh(p);
        vec3 n=normalize(vec3((a-hh(p+vec2(e,0)))/e*k*.8,1.,(a-hh(p+vec2(0,e)))/e*k*.8));
        float fr=.02+.98*pow(1.-max(dot(n,V),0.),5.);
        vec3 R=reflect(-V,n);R.y=abs(R.y);
        vec2 uv=p/${S.toFixed(1)}+.5;float land=-10.;
        if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.) land=texture2D(uH,uv).r*20.-10.;
        float depth=max(-land,0.);
        vec3 body=mix(vec3(.16,.62,.58),vec3(.012,.16,.22),smoothstep(.2,8.5,depth));
        body+=vec3(.02,.12,.11)*max(vP.y+.2,0.)*1.5;
        vec3 c=mix(body,skyCol(R,0.),clamp(fr,0.,.85));
        c+=vec3(1.,.8,.55)*pow(max(dot(R,uSun),0.),220.)*2.2*k;
        float f=smoothstep(1.5,.05,depth+(fb(p*.8+uT*.1)-.5)*1.6+sin(uT*.8+depth*4.)*.22)*step(-9.8,land);
        c=mix(c,vec3(.93,.96,.94),clamp(f*(.45+.6*vn(p*2.3-uT*.2)),0.,.9));
        c=mix(c,skyCol(normalize(vec3(-V.x,.02,-V.z)),0.),smoothstep(160.,800.,dist));
        gl_FragColor=vec4(c,1.);${OUT}}`,
    }),
  );
  // the glassy slice of water in front of the island
  const section = new T.Mesh(
    new T.PlaneGeometry(900, 74, 300, 1),
    new T.ShaderMaterial({
      uniforms: uni,
      vertexShader:
        GL +
        'varying vec3 vP;void main(){vec3 p=position;p.y-=37.;p.z=' +
        CUT +
        '.;if(position.y>0.)p.y=wave(p.xz)+.05;vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
      fragmentShader:
        GL +
        `varying vec3 vP;void main(){float d=-vP.y;
        vec3 c=mix(vec3(.10,.50,.53),vec3(.015,.20,.28),smoothstep(0.,16.,d));c=mix(c,vec3(.004,.06,.10),smoothstep(12.,34.,d));
        float s=vP.x+d*.55;float r=fb(vec2(s*.16,uT*.07))*fb(vec2(s*.45+9.,uT*.11));c+=vec3(.35,.75,.65)*pow(r*2.1,3.)*exp(-d*.075)*.5;
        c+=vec3(.5,.9,.85)*smoothstep(.45,.0,abs(d+wave(vec2(vP.x,${CUT}.))))*.55;
        for(int i=0;i<3;i++){float f=float(i);float g=26.5-f*2.6+f*f*.2-(fb(vec2(vP.x*(.07+f*.02)+f*17.,f))*9.-3.)*(.7+f*.1)+f*3.4;
          c=mix(c,mix(vec3(.02,.17,.22),vec3(.004,.045,.065),f/2.),smoothstep(-.12,.12,d-g));}
        vec2 q=vP.xy*1.3+vec2(uT*.1,uT*.05);vec2 id=floor(q);float pr=h21(id);vec2 o=fract(q)-.5-(vec2(h21(id+3.),h21(id+7.))-.5)*.7;c+=vec3(.6,.9,.85)*step(.86,pr)*smoothstep(.055,.0,length(o))*.35*step(1.,d);
        gl_FragColor=vec4(c,1.);${OUT}}`,
    }),
  );
  section.frustumCulled = false;
  section.visible = false;
  sea.frustumCulled = false;
  scene.add(sea, section);
  return { sea, section };
}

export function makeLand(scene: T.Scene) {
  const S = 146,
    N = 210,
    g = new T.PlaneGeometry(S, S, N, N).rotateX(-Math.PI / 2),
    p = g.attributes.position,
    col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) p.setY(i, land(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const n = g.attributes.normal,
    c = new T.Color(),
    a = new T.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      f = fbm(x * 0.3, z * 0.3),
      steep = 1 - n.getY(i);
    c.set('#d9c08c').lerp(a.set('#b99763'), smooth(0.4, -1.5, y));
    c.lerp(
      a.set('#6d8a3a').lerp(new T.Color('#3f6a2c'), smooth(0.3, 0.65, f)),
      smooth(1.5, 2.8, y + (f - 0.5) * 2),
    );
    c.lerp(
      a.set('#6f675c').lerp(new T.Color('#8d8171'), f),
      smooth(0.16, 0.34, steep + (f - 0.5) * 0.1) * smooth(1.5, 4, y),
    );
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new T.BufferAttribute(col, 3));
  const tex = canvasTex(512, 512, grain(215, 120, 26000), { repeat: [34, 34] }),
    bump = canvasTex(512, 512, grain(128, 220, 22000), { repeat: [22, 22], data: true });
  const m = new T.Mesh(
    g,
    new T.MeshStandardMaterial({
      vertexColors: true,
      map: tex,
      bumpMap: bump,
      bumpScale: 1.4,
      roughness: 0.96,
    }),
  );
  m.receiveShadow = m.castShadow = true;
  scene.add(m);
}

// Join simple geometries into one, with a colour each
function merge(list: [T.BufferGeometry, string][]) {
  const P: number[] = [],
    N: number[] = [],
    C: number[] = [],
    c = new T.Color();
  for (const [g0, colour] of list) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    P.push(...g.attributes.position.array);
    N.push(...g.attributes.normal.array);
    c.set(colour);
    for (let i = 0; i < g.attributes.position.count; i++) C.push(c.r, c.g, c.b);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
  return g;
}
/** Place many copies of one shape wherever `ok` likes the height and slope. */
function scatter(
  scene: T.Scene,
  geo: T.BufferGeometry,
  count: number,
  ok: (y: number, slope: number) => boolean,
  scale: [number, number],
) {
  const m = new T.InstancedMesh(
      geo,
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: T.DoubleSide }),
      count,
    ),
    o = new T.Object3D();
  let n = 0;
  for (let k = 0; k < 9000 && n < count; k++) {
    const x = (Math.random() - 0.5) * 120,
      z = (Math.random() - 0.5) * 120,
      y = land(x, z);
    if (
      Object.values(PADS).some((p) => Math.hypot(x - p.x, z - p.z) < p.r + 1.5) ||
      Math.hypot(x, z + 12) < 7
    )
      continue;
    if (Math.abs(x) < 9 && z > 12 && z < 48) continue; // keep the view of the vault clear
    // and of the balance, which is seen from the direction (−0.61, 0.79)
    const dx = x - PADS.balance.x,
      dz = z - PADS.balance.z,
      towards = dz * 0.79 - dx * 0.61;
    if (towards > 0 && towards < 34 && Math.abs(dx * 0.79 + dz * 0.61) < 14) continue;
    const slope = Math.abs(land(x + 0.7, z) - y) + Math.abs(land(x, z + 0.7) - y);
    if (!ok(y, slope)) continue;
    const s = scale[0] + Math.random() * (scale[1] - scale[0]);
    o.position.set(x, y - 0.12, z);
    o.rotation.set((Math.random() - 0.5) * 0.2, Math.random() * 7, (Math.random() - 0.5) * 0.2);
    o.scale.setScalar(s);
    o.updateMatrix();
    m.setMatrixAt(n++, o.matrix);
  }
  m.count = n;
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
}
export function makePlants(scene: T.Scene) {
  const palm: [T.BufferGeometry, string][] = [],
    curve = new T.CatmullRomCurve3([v3(0, 0, 0), v3(0.25, 2, 0), v3(0.8, 4, 0), v3(1.7, 5.8, 0)]);
  palm.push([new T.TubeGeometry(curve, 8, 0.17, 6), '#8a6a48']);
  for (let i = 0; i < 11; i++) {
    const g = new T.PlaneGeometry(3.1, 0.75, 7, 2),
      p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const u = (p.getX(k) + 1.55) / 3.1,
        w = p.getY(k) * Math.sin(Math.min(u * 1.15 + 0.12, 1) * Math.PI * 0.93);
      p.setXYZ(k, u * 2.9, 0.75 * u - 2.3 * u * u - Math.abs(w) * 0.55, w);
    }
    g.computeVertexNormals();
    g.rotateY(i * 2.4);
    g.translate(1.7, 5.8, 0);
    palm.push([g, i % 2 ? '#4f7d2e' : '#3b6b2a']);
  }
  scatter(scene, merge(palm), 70, (y, s) => y > 1.1 && y < 6 && s < 0.7, [0.65, 1.15]);
  const blob = (r: number, sx: number) => {
    const g = new T.SphereGeometry(r, 14, 10),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const f =
        1 + (noise(p.getX(i) * 2.4 + 9 + sx, p.getY(i) * 2.4 + p.getZ(i) * 2.1 + 20) - 0.5) * 0.55;
      p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f);
    }
    g.computeVertexNormals();
    return g;
  };
  scatter(
    scene,
    merge([
      [blob(0.8, 1), '#456f2d'],
      [blob(0.6, 5).translate(0.7, 0.1, 0.3), '#56833a'],
      [blob(0.5, 8).translate(-0.5, 0, 0.5), '#3a6129'],
    ]),
    260,
    (y, s) => y > 2.4 && s < 1.3,
    [0.5, 1.35],
  );
  scatter(
    scene,
    merge([[blob(0.9, 3).scale(1.2, 0.75, 1), '#857b6d']]),
    90,
    (y, s) => y > -1.5 && (s > 0.5 || y < 1.4),
    [0.3, 1.6],
  );
}

export function makeLighthouse(scene: T.Scene, mat: Materials) {
  const g = new T.Group();
  g.position.set(0, TOP - 0.3, -12);
  const lampMat = new T.MeshStandardMaterial({
    color: '#fff1c9',
    emissive: '#ffc766',
    emissiveIntensity: 0.3,
  });
  const pts = [
    [2.5, 0],
    [2.4, 0.5],
    [2.05, 0.7],
    [1.75, 4],
    [1.5, 8],
    [1.35, 11],
  ].map((p) => new T.Vector2(p[0], p[1]));
  const stripes = canvasTex(8, 256, (c, w, h) => {
    for (let i = 0; i < 6; i++) {
      c.fillStyle = i % 2 ? '#c5311d' : '#f3f0e6';
      c.fillRect(0, (i * h) / 6, w, h / 6 + 1);
    }
  });
  g.add(
    mesh(new T.LatheGeometry(pts, 40), std('#ffffff', 0.6, 0, { map: stripes })),
    mesh(cyl(2, 1.6, 0.35), mat.dark, 0, 11.1),
    mesh(cyl(0.95, 0.95, 1.9), mat.glass, 0, 12.3),
    mesh(cyl(0.35, 0.35, 1.1), lampMat, 0, 12.2),
    mesh(new T.ConeGeometry(1.4, 1.1, 28), mat.red, 0, 13.8),
    mesh(new T.SphereGeometry(0.18), mat.dark, 0, 14.4),
  );
  const rail = mesh(new T.TorusGeometry(1.95, 0.05, 6, 40), mat.dark, 0, 12);
  rail.rotation.x = Math.PI / 2;
  g.add(rail);
  for (let i = 0; i < 14; i++)
    g.add(
      mesh(
        cyl(0.035, 0.035, 0.85, 5),
        mat.dark,
        Math.cos(i * 0.449) * 1.95,
        11.6,
        Math.sin(i * 0.449) * 1.95,
      ),
    );
  for (let i = 0; i < 6; i++)
    g.add(
      mesh(
        cyl(0.05, 0.05, 1.9, 6),
        mat.dark,
        Math.cos(i * 1.047) * 0.97,
        12.3,
        Math.sin(i * 1.047) * 0.97,
      ),
    );
  const lampBeam = new T.Group();
  lampBeam.position.y = 12.3;
  const beamMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    vertexShader:
      'varying float vX;void main(){vX=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      'varying float vX;void main(){gl_FragColor=vec4(1.,.82,.5,1.)*pow(vX,2.2)*.34;}',
  });
  for (const s of [1, -1]) {
    const c = new T.Mesh(new T.ConeGeometry(7, 70, 32, 1, true).translate(0, -35, 0), beamMat);
    c.rotation.z = (s * Math.PI) / 2;
    lampBeam.add(c);
  }
  lampBeam.visible = false;
  g.add(lampBeam);
  scene.add(g);
  return { lampBeam, lampMat };
}
