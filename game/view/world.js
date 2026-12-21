import * as T from "three";

const { PI, sin, cos, sqrt, pow, abs, min, max, floor, hypot } = Math,
  TAU = 2 * PI,
  V = T.Vector3;
const clamp = (x, lo = 0, hi = 1) => max(lo, min(hi, x)),
  mix = (a, b, t) => a + (b - a) * t,
  sm = (a, b, v) => {
    let t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
let seed = 246;
function rand() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const r = (a, b) => mix(a, b, rand()),
  pick = (a) => a[floor(rand() * a.length)],
  rng = (n) => Array.from({ length: n }, (_, i) => i);
const palette = new Map();
function col(v) {
  if (v?.isColor) return v;
  if (!palette.has(v)) palette.set(v, new T.Color(v));
  return palette.get(v);
}
const tint = (c, s) => col(c).clone().multiplyScalar(s),
  dye = (a, b, t) => col(a).clone().lerp(col(b), clamp(t));

const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(43, 1, 0.14, 780),
  world = new T.Group();
scene.add(world);
const renderer = new T.WebGLRenderer({
  canvas: document.querySelector("#view"),
  antialias: true,
  alpha: false,
  powerPreference: "high-performance",
});
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
const sun = new T.DirectionalLight(0xffdda7, 2.95),
  skyLight = new T.HemisphereLight(0xfff6e9, 0xa9b4c4, 1.47);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.00035;
sun.shadow.normalBias = 0.032;
sun.shadow.radius = 2;
scene.add(sun, sun.target, skyLight);
scene.fog = new T.Fog(0xffe4c0, 32, 128);
const sky = new T.Mesh(
  new T.SphereGeometry(550, 42, 28),
  new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: { wet: { value: 0 } },
    vertexShader:
      "varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec3 vP;uniform float wet;
 void main(){
 vec3 d=normalize(vP);float h=max(0.,d.y);
 vec3 horizon=vec3(.99,.814,.57), top=vec3(.105,.399,.59);
 vec3 c=mix(horizon,top,smoothstep(-.04,.37,h));
 float q=distance(d,normalize(vec3(-.196,.224,-1.)));
 c+=vec3(.85,.43,.14)*exp(-q*5.)+vec3(1.,1.,.82)*(1.-smoothstep(.052,.056,q));
 c=mix(c,mix(vec3(.57,.72,.74),vec3(.17,.27,.34),smoothstep(-.05,.42,h)),wet);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
  }),
);
scene.add(sky);
const lit = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, flatShading: true });
const mats = (options = {}) =>
  new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, ...options });
const unit = new V(),
  up = new V(0, 1, 0);
const geos = {};
function base(g) {
  if (g.index) g = g.toNonIndexed();
  return g.attributes.position.array;
}
geos.box = base(new T.BoxGeometry());
geos.ico = base(new T.IcosahedronGeometry(1, 0));
geos.orb = base(new T.IcosahedronGeometry(1, 1));
geos.gem = base(new T.OctahedronGeometry(1));
geos.ball = base(new T.SphereGeometry(1, 14, 10));
function cylinder(top = 1, n = 8, open = false) {
  let key = top + "_" + n + open;
  return geos[key] || (geos[key] = base(new T.CylinderGeometry(top, 1, 1, n, 1, open)));
}
const tmp = new V(),
  q1 = new T.Quaternion(),
  e1 = new T.Euler();
class Batch {
  constructor() {
    this.pos = [];
    this.colors = [];
  }
  tri(a, b, c, ca, cb = ca, cc = ca) {
    this.pos.push(...a, ...b, ...c);
    for (const v of [ca, cb, cc]) {
      const p = col(v);
      this.colors.push(p.r, p.g, p.b);
    }
  }
  quad(a, b, c, d, lo, hi = lo) {
    this.tri(a, b, d, lo, lo, hi);
    this.tri(b, c, d, lo, hi, hi);
  }
  add(vertices, x, y, z, w, h, d, color, rx = 0, ry = 0, rz = 0) {
    let c = col(color),
      rotate = rx !== 0 || ry !== 0 || rz !== 0;
    if (rotate) q1.setFromEuler(e1.set(rx, ry, rz, "YXZ"));
    for (let i = 0; i < vertices.length; i += 3) {
      tmp.set(vertices[i] * w, vertices[i + 1] * h, vertices[i + 2] * d);
      if (rotate) tmp.applyQuaternion(q1);
      this.pos.push(tmp.x + x, tmp.y + y, tmp.z + z);
      this.colors.push(c.r, c.g, c.b);
    }
  }
  box(x, y, z, w, h, d, color, ry = 0, rz = 0, rx = 0) {
    this.add(geos.box, x, y, z, w, h, d, color, rx, ry, rz);
  }
  rock(x, y, z, w, h, d, c, ry = 0, rz = 0, rx = 0) {
    this.add(geos.ico, x, y, z, w, h, d, c, rx, ry, rz);
  }
  sphere(x, y, z, w, h, d, c, ry = 0, rz = 0, rx = 0) {
    this.add(geos.orb, x, y, z, w, h, d, c, rx, ry, rz);
  }
  cyl(x, y, z, w, h, c, t = 1, n = 8, rz = 0, ry = 0, rx = 0) {
    this.add(cylinder(t, n), x, y, z, w, h, w, c, rx, ry, rz);
  }
  beam(a, b, width, c, t = 1, n = 6) {
    const v = unit.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
      height = v.length();
    if (height < 0.00001) return;
    q1.setFromUnitVectors(up, v.normalize());
    e1.setFromQuaternion(q1, "YXZ");
    this.add(
      cylinder(t, n),
      (a[0] + b[0]) / 2,
      (a[1] + b[1]) / 2,
      (a[2] + b[2]) / 2,
      width,
      height,
      width,
      c,
      e1.x,
      e1.y,
      e1.z,
    );
  }
  hoop(x, y, z, w, t, c, rx = PI / 2, ry = 0, rz = 0, n = 22) {
    const key = "hoop" + n + "-" + t;
    if (!geos[key]) geos[key] = base(new T.TorusGeometry(1, t, 5, n));
    this.add(geos[key], x, y, z, w, w, w, c, rx, ry, rz);
  }
  mesh(parent = world, material = lit, cast = true, receive = true) {
    if (!this.pos.length) return;
    let g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(this.colors, 3));
    if (!material.isMeshBasicMaterial) g.computeVertexNormals();
    let m = new T.Mesh(g, material);
    m.castShadow = cast;
    m.receiveShadow = receive;
    parent.add(m);
    this.pos.length = this.colors.length = 0;
    return m;
  }
}
function group(parent = world) {
  let obj = new T.Group();
  parent.add(obj);
  return obj;
}
const places = [
  [1, "长安", -157, 112, "capital"],
  [2, "洪江", -115, 103, "brook"],
  [5, "双叉岭", -74, 119, "pine"],
  [8, "两界山", -36, 101, "hand"],
  [9, "鹰愁涧", 5, 119, "falls"],
  [10, "黑风山", 43, 103, "temple"],
  [12, "高老庄", 82, 122, "farm"],
  [13, "黄风岭", 126, 101, "sand"],
  [15, "流沙河", 164, 77, "river"],
  [17, "五庄观", 122, 55, "tree"],
  [20, "白虎岭", 75, 61, "bone"],
  [22, "宝象国", 31, 76, "city"],
  [24, "平顶山", -9, 53, "gourd"],
  [26, "乌鸡国", -53, 67, "city"],
  [28, "号山", -92, 49, "red"],
  [32, "车迟国", -123, 64, "temple"],
  [36, "通天河", -164, 43, "turtle"],
  [39, "金兜山", -148, -8, "ring"],
  [42, "西梁女国", -101, 3, "pink"],
  [45, "花果山", -54, 3, "falls"],
  [47, "火焰山", 0, 0, "fire"],
  [50, "祭赛国", 48, -13, "tower"],
  [52, "荆棘岭", 82, 0, "pine"],
  [53, "小雷音寺", 119, 11, "buddha"],
  [55, "七绝山", 161, -9, "tree"],
  [56, "朱紫国", 132, -49, "purple"],
  [59, "盘丝洞", 93, -57, "web"],
  [61, "狮驼岭", 51, -63, "fang"],
  [65, "比丘国", 3, -53, "city"],
  [67, "陷空山", -47, -47, "pit"],
  [70, "灭法国", -91, -55, "capital"],
  [71, "隐雾山", -130, -52, "pine"],
  [72, "凤仙郡", -164, -76, "sand"],
  [73, "玉华州", -118, -107, "city"],
  [76, "青龙山", -74, -121, "horn"],
  [78, "天竺国", -24, -105, "pink"],
  [79, "铜台府", 20, -118, "town"],
  [80, "灵山", 85, -111, "peak"],
].map(([n, name, x, z, type], i) => ({ i, n, name, x, z, type, group: group(), detail: group() }));
const F = places.find((p) => p.type === "fire"),
  R = places.find((p) => p.type === "turtle"),
  L = places.at(-1);

for (const p of places) p.end = (places[p.i + 1]?.n || 81) - 1;
const signed = (x, z) =>
  sin(x * 0.19 + z * 0.16) +
  0.6 * sin(x * 0.41 - z * 0.31) +
  0.67 * cos(z * 0.35) +
  0.36 * sin(x * 0.81 + z * 0.42);
const hills = (x, z) =>
  0.46 * sin(x * 0.244) * cos(z * 0.23) +
  0.3 * cos(x * 0.45 - z * 0.21) +
  0.19 * sin(0.68 * x + 0.52 * z) +
  0.11 * cos(0.94 * z - 0.87 * x);
const ell = (x, z, xx, zz, wx, wz) => hypot((x - xx) / wx, (z - zz) / wz);
const waterPools = places
  .filter((p) => ["brook", "river", "turtle", "falls", "pink", "fire", "peak"].includes(p.type))
  .map((p) => {
    let [dx, dz, w, h] = {
      fire: [-11, 5.8, 6.3, 6.4],
      turtle: [0, 0, 12, 22],
      river: [0, 1, 9, 24],
      brook: [0, 3, 9, 20],
      falls: [-4, 1, 8, 6],
      pink: [8, 6, 6, 7],
      peak: [0, 5, 14, 7],
    }[p.type];
    return { p, x: p.x + dx, z: p.z + dz, w, h };
  });
const waterLevel = 0.1;
function land(x, z) {
  const wave = hills(x, z);
  let y =
    1.08 +
    wave * 0.67 +
    0.53 * sin(z * 0.14 + x * 0.08) +
    0.42 * cos(0.114 * x - 0.1 * z) +
    0.55 * sm(0, 2, signed(x, z));
  const f = sm(31, 17, hypot(x, z));
  if (f)
    y = mix(
      y,
      1.34 + wave * 0.53 + 0.52 * cos(0.24 * x - 0.13 * z) + 0.61 * sin(0.25 * z) + 0.48 * sm(5, -10, z),
      f,
    );
  y = 0.49 + max(-0.073, y - 0.49);
  for (const pool of waterPools) {
    let dx = x - pool.x,
      dz = z - pool.z;
    if (abs(dx) > pool.w * 1.6 || abs(dz) > pool.h * 1.6) continue;
    let d = hypot((dx - 0.9 * sin(dz * 0.37)) / pool.w, dz / pool.h) + wave * 0.042;
    y = mix(-1.4, y, sm(0.68, 1.26, d));
  }
  let riverDist = abs(x - (-171 + 7.6 * sin(z * 0.06 - 0.61) + 1.04 * sin(z * 0.41)));
  if (x < -140 && z < 68 && z > -46)
    y = mix(y, -2, sm(68, 55, z) * sm(-46, -24, z) * sm(6, 2, riverDist));
  let edgeNoise = 4.2 * cos(0.143 * z + 0.05 * x) + 2.45 * sin(0.29 * x - 0.12 * z) + 1.12 * hills(x, z);
  let out =
    max(abs(x) - 177 - 22 * sm(63, 15, abs(z - 43)) * sm(-140, -164, x), abs(z) - 128) + edgeNoise * 0.76;
  return y - sm(0, 21, out) * 6;
}
const ground = (x, z) => max(land(x, z), waterLevel);
const knots = [];
function knot(x, z, p) {
  if (p) p.knot = knots.length;
  knots.push(new V(x, 0, z));
}
for (let p of places) {
  let { x, z, i } = p;
  if (p === F) {
    for (let [x, z] of [
      [-36, 11],
      [-26, 9],
      [-18, 15],
      [-13, 18],
      [-7, 19],
      [-2, 15],
      [0.8, 11],
    ])
      knot(x, z);
    knot(-0.5, 6.8, p);
    for (let [x, z] of [
      [1.5, 2.4],
      [0.35, -1.6],
      [-1.45, -5.4],
      [0.5, -10.5],
      [5, -15.8],
      [14, -19.5],
      [26, -17.8],
      [35, -11.5],
    ])
      knot(x, z);
  } else if (p === R) {
    knot(x + 16, z + 5);
    knot(x + 9, z + 1);
    knot(x, z, p);
    knot(x - 9, z - 1);
    knot(x - 14, z - 5);
    knot(x - 12, z - 17);
  } else {
    knot(x, z + 4, p);
    if (!places[i + 1] || [R, F].includes(places[i + 1]) || places[i - 1] === R) continue;
    const dx = places[i + 1].x - x,
      dz = places[i + 1].z - z,
      d = hypot(dx, dz),
      s = i % 2 ? 1 : -1;
    if (d > 29)
      for (let t of [0.34, 0.69]) {
        let k = (t < 0.5 ? 3.5 : -3.5) * s;
        knot(x + t * dx - (k * dz) / d, z + 4 + t * dz + (k * dx) / d);
      }
  }
}
const route = new T.CatmullRomCurve3(knots, false, "centripetal"),
  samples = (knots.length - 1) * 62,
  road = [],
  cell = new Map();
const key = (x, z) => (floor(x / 5) + 128) * 512 + floor(z / 5) + 128;
for (let j = 0; j <= samples; j++) {
  let v = route.getPoint(j / samples);
  // 山门前留出一条完整的官道。河面上的木桥贴着道路曲线拼接。
  for (let loc of places) {
    if (loc === F || loc === R) continue;
    let wide = [
        "city",
        "capital",
        "temple",
        "town",
        "purple",
        "pink",
        "tower",
        "peak",
        "buddha",
      ].includes(loc.type),
      w = wide ? 13.36 : 8.73;
    let dx = abs(v.x - loc.x),
      dz = v.z - loc.z;
    if (dx < w + 6.7 && dz < 4.01 && dz > -21) {
      let k = sm(w + 6.7, w, dx) * sm(-21, -12, dz);
      v.z = mix(v.z, loc.z + 4, k);
    }
  }
  let { x, z } = v;
  v.y = land(x, z) + 0.075;
  road.push(v);
  let k = key(x, z);
  if (!cell.has(k)) cell.set(k, []);
  cell.get(k).push(v);
}
function roadDistance(x, z) {
  let d = 1e4,
    k = key(x, z);
  for (let a = -1; a <= 1; a++)
    for (let b = -1; b <= 1; b++) {
      let row = cell.get(k + a * 512 + b);
      if (row)
        for (let v of row) {
          let dx = x - v.x,
            dz = z - v.z;
          d = min(d, dx * dx + dz * dz);
        }
    }
  return sqrt(d);
}
const gold = 0xffc967,
  red = 0xab3523,
  teal = 0x164655,
  ink = 0x242734,
  stone = 0x857567,
  cream = 0xffe7b7;
const terrains = [];
function groundColor(x, z, y) {
  let g = hills(x, z),
    f = signed(x * 0.63, z * 0.64) * 0.25;
  let c = dye(0x427662, 0xaeb856, 0.43 + 0.34 * g + f);
  c.lerp(col(0x487569), sm(0.25, -1, sin(z * 0.084) + cos(x * 0.108)) * 0.82);
  c.lerp(col(0xc69857), sm(-0.4, 1.5, sin(x * 0.09 - z * 0.082) + g) * 0.58);
  if ((z > 76 && x > 98) || (z < -50 && x < -130)) c.lerp(col(0xd19a5c), 0.91);
  let dist = ell(x, z, 11, -2, 21, 29) + g * 0.066;
  if (dist < 1.4) {
    c.lerp(dye(0x763f33, 0xc2753f, 0.5 + g * 0.46), sm(1.36, 0.68, dist));
    c.lerp(dye(0x462e31, 0x8e4733, 0.4 + g * 0.36), sm(0.98, 0.41, dist));
  }
  if (y < 0.68) c.lerp(col(y < -0.2 ? 0x397674 : 0xe0b06d), sm(0.68, 0.02, y) * 0.72);
  return c.multiplyScalar(0.94 + 0.1 * g + r(-0.05, 0.06));
}
function terrain() {
  let N = 32;
  for (let i = -7; i < 7; i++)
    for (let j = -5; j < 5; j++) {
      let b = new Batch(),
        x0 = i * N,
        z0 = j * N,
        hq = (abs(i + 0.5) < 1.5 && abs(j + 0.5) < 1.5) || (abs(i + 5) < 1.1 && abs(j - 1.5) < 1.1);
      let step = hq ? 0.5 : 1,
        verts = [],
        colors = [],
        count = N / step;
      for (let iz = 0; iz <= count; iz++) {
        let row = [],
          cRow = [];
        verts.push(row);
        colors.push(cRow);
        for (let ix = 0; ix <= count; ix++) {
          let x = x0 + ix * step,
            z = z0 + iz * step;
          if (ix && ix < count && iz && iz < count) {
            x += r(-0.22, 0.22) * step;
            z += r(-0.22, 0.22) * step;
          }
          let y = land(x, z);
          if (hq && (iz === 0 || iz === count) && ix % 2) y = (land(x - 0.5, z) + land(x + 0.5, z)) * 0.5;
          if (hq && (ix === 0 || ix === count) && iz % 2) y = (land(x, z - 0.5) + land(x, z + 0.5)) * 0.5;
          row.push([x, y, z]);
          cRow.push(groundColor(x, z, y));
        }
        if (!iz) continue;
        let prev = verts[iz - 1],
          cPrev = colors[iz - 1];
        for (let l = 0; l < count; l++) {
          b.tri(prev[l], row[l], prev[l + 1], cPrev[l], cRow[l], cPrev[l + 1]);
          b.tri(prev[l + 1], row[l], row[l + 1], cPrev[l + 1], cRow[l], cRow[l + 1]);
        }
      }
      let m = b.mesh(world, lit, false, true);
      m.geometry.computeBoundingSphere();
      terrains.push(m);
    }
}
// 远处只留金色行迹。贴地时能看见石子和车辙。

// 把同一条路抬到云下，归途沿原路旁的空中弧线回到老鼋身边。
const returnCurve = new T.CatmullRomCurve3(
  [
    [L.x, 4, L.z],
    [-29, 32, -132],
    [-116, 42, -89],
    [-165, 21, -10],
    [R.x, 2, R.z],
  ].map((v) => new V(...v)),
);

let overviewPath, returnPath;
const bridgeAt = new Float32Array(road.length);
function fitBridges() {
  const b = new Batch();
  for (let j = 0; j < road.length; j++) {
    const a = road[j];
    if (a.y > 0.19 || hypot(a.x - R.x, a.z - R.z) < 16) continue;
    let left = j,
      right = j;
    while (left > 0 && road[left].y < 0.59) left--;
    while (right < samples && road[right].y < 0.59) right++;
    if (right <= left + 1) continue;
    let leg = 0,
      dist = 0,
      prior;
    for (let l = left; l <= right; l++) {
      let mid = road[l],
        u = (l - left) / (right - left),
        prev = road[max(0, l - 1)],
        next = road[min(l + 1, samples)];
      let angle = Math.atan2(next.z - prev.z, next.x - prev.x);
      let y = mix(road[left].y, road[right].y, u) + 0.78 * sin(PI * u) + 0.044;
      bridgeAt[l] = y;
      mid.y = y;
      const ledge = (offset, h) => [mid.x - sin(angle) * offset, y + h, mid.z + cos(angle) * offset];
      let row = [-1.25, 1.25].map((q) => [ledge(q, -0.227), ledge(q, 0), ledge(q, 0.719)]);
      if (prior) {
        b.quad(prior[0][1], prior[1][1], row[1][1], row[0][1], l % 2 ? 0xb06b39 : 0x91502b);
        dist += hypot(mid.x - prev.x, mid.z - prev.z);
        for (let k of [0, 1]) {
          b.quad(prior[k][0], prior[k][1], row[k][1], row[k][0], 0x713d28);
          b.beam(prior[k][2], row[k][2], 0.065, 0xc07a3e);
        }
      }
      if (dist >= leg || l === right) {
        for (let s of [-1, 1]) b.beam(ledge(s * 1.25, -(y + 0.68)), ledge(s * 1.25, 1), 0.097, 0x743e24);
        leg += 2;
      }
      prior = row;
    }
    j = right;
  }
  b.mesh();
}
fitBridges();

function paths() {
  let b = new Batch(),
    line = new Batch(),
    last = null;
  for (let j = 0; j < road.length; j++) {
    let p = road[j],
      { x, z } = p,
      left = road[max(j - 1, 0)],
      right = road[min(j + 1, samples)];
    let dx = right.x - left.x,
      dz = right.z - left.z,
      d = hypot(dx, dz);
    dx /= d;
    dz /= d;
    const f = sm(34, 15, hypot(x, z)),
      w = (1.05 + f * 0.7) * (0.96 + 0.085 * sin(j * 0.18)) + 0.04 * sin(j * 1.81);
    const banned = hypot(x - R.x, z - R.z) < 11.2 || !!bridgeAt[j];
    let thisRow = [-1.1, -0.93, -0.74, -0.46, -0.39, 0, 0.39, 0.46, 0.74, 0.93, 1.1].map((t) => {
      let u = x - w * t * dz,
        v = z + w * t * dx;
      return [u, land(u, v) + 0.094 + (1 - abs(t)) * 0.064, v];
    });
    const cc = [
      0x946238, 0xb57f4d, 0xd39c59, 0xb57a41, 0xe0ab68, 0xe0ab68, 0xb57a41, 0xd39c59, 0xb57f4d, 0x946238,
    ];
    let strip = [-1, 1].map((t) => [x - dz * t * 0.45, max(p.y, 0.1) + 0.48, z + dx * t * 0.45]);
    if (last) {
      if (!banned && !last.banned)
        for (let i = 0; i < cc.length; i++) {
          const c = tint(
            cc[i],
            (0.99 + 0.066 * sin(j * 0.16) + 0.036 * sin(j * 2.1)) * (1 - 0.24 * f * sm(-4, 5, x)),
          );
          b.quad(last.row[i], last.row[i + 1], thisRow[i + 1], thisRow[i], c);
        }
      line.quad(...last.strip, strip[1], strip[0], 0xffdb81);
    }
    last = { row: thisRow, strip, banned };
    if (j % 250 === 0 || j === samples) b.mesh(world, lit, false);
  }
  overviewPath = line.mesh(
    world,
    mats({ transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, fog: false }),
    false,
    false,
  );
  overviewPath.renderOrder = 5;
  let back = returnCurve;
  const g = new T.BufferGeometry().setFromPoints(back.getPoints(198));
  returnPath = new T.Line(
    g,
    new T.LineDashedMaterial({
      color: 0xadeef9,
      dashSize: 3.5,
      gapSize: 2.1,
      transparent: true,
      depthTest: false,
      fog: false,
    }),
  );
  returnPath.computeLineDistances();
  returnPath.renderOrder = 6;
  world.add(returnPath);
}
let waterMaterial;
function waters() {
  waterMaterial = new T.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      haze: { value: scene.fog.color },
      fogScale: { value: 32 },
      fogEnd: { value: 128 },
    },
    side: T.DoubleSide,
    vertexShader: `varying vec3 wp;varying float dist;
 void main(){vec4 pos=modelMatrix*vec4(position,1.0);wp=pos.xyz;vec4 mv=viewMatrix*pos;dist=-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform float time;uniform vec3 haze;uniform float fogScale;uniform float fogEnd;varying vec3 wp;varying float dist;
 void main(){vec2 p=wp.xz;float t=time*.54;
 float y=sin(p.y*3.5+t*2.+.75*cos(p.x*1.1+t))+.65*sin(p.y*2.3-p.x*.6+t*1.32)+.37*cos(p.x*2.7+p.y*4.1-t*2.);float q=smoothstep(1.74,2.06,y);
 float shade=.36+.27*sin(.36*p.x+.65*p.y+.6*sin(p.y*.71))+.09*y;
 vec3 water=mix(vec3(.014,.154,.19),vec3(.075,.53,.50),shade);
 water+=q*vec3(.74,.72,.52);water+=vec3(.018,.032,.023)*sin(p.y*15.+sin(2.*p.x)+t*5.);
 float rim=smoothstep(189.,243.,max(abs(wp.x),abs(wp.z)*1.32));water=mix(water,vec3(.12,.32,.38),smoothstep(105.,344.,dist)*.70);water=mix(water,vec3(.69,.76,.73),rim*.87);
 float f=smoothstep(fogScale,fogEnd,dist);gl_FragColor=vec4(mix(water,haze,f),1.);
 #include <colorspace_fragment>
 }`,
  });
  let b = new Batch();
  for (let { x, z, w, h } of waterPools) {
    let loop = (i, k = 1.13) => [
      x + cos((i * TAU) / 60) * w * k,
      waterLevel,
      z + sin((i * TAU) / 60) * h * k,
    ];
    for (let i = 0; i < 60; i++) b.tri([x, 0.1, z], loop(i), loop(i + 1), 0xffffff);
  }
  b.quad([-700, 0.095, -700], [700, 0.095, -700], [700, 0.095, 700], [-700, 0.095, 700], 0xffffff);
  b.mesh(world, waterMaterial, false, false);
}
const pineColors = [
  [0x173c3b, 0x246355, 0x537d4a],
  [0x21393c, 0x325847, 0x688550],
  [0x16404a, 0x1b7063, 0x60955a],
  [0x45362c, 0xa44526, 0xe78628],
  [0x4c3033, 0xc6565b, 0xffa473],
  [0x5e3d28, 0xe69124, 0xffcc4b],
];
function pine(b, x, y, z, s, pal = 0, flat = false) {
  let cs = pineColors[pal],
    lean = r(-0.16, 0.16) * s;
  b.beam([x, y - 0.16, z], [x + lean, y + s * 0.89, z], s * 0.062, 0x462a23, 0.45, 5);
  for (let i = 0; i < 3; i++) {
    let t = i * 0.24 + 0.29,
      w = s * (0.34 - i * 0.06) * r(0.87, 1.16),
      xx = x + t * lean;
    if (flat || pal >= 3) {
      let dir = i % 2 ? 1 : -1,
        xx2 = xx + w * 0.66 * dir;
      b.beam([xx, y + s * t - 0.18 * s, z], [xx2, y + s * t, z], s * 0.03, 0x533023, 0.62, 4);
      b.rock(
        xx2,
        y + s * t,
        z,
        w * 1.4,
        s * (pal >= 3 ? 0.24 : 0.135),
        w * 0.92,
        cs[i],
        r(-0.6, 0.6),
        r(-0.15, 0.15),
      );
      if (pal >= 3)
        b.rock(
          xx2 - 0.5 * w,
          y + s * t + 0.11 * s,
          z + 0.38 * w,
          0.74 * w,
          0.18 * s,
          0.73 * w,
          cs[i],
          r(-1, 1),
        );
    } else b.cyl(xx, y + s * (t + 0.09), z, w, 0.49 * s, cs[i], 0.02, 6, -lean / s, r(0, 2));
  }
}
function bamboo(b, x, y, z, s) {
  for (let i = 0; i < 4; i++) {
    let ax = x + r(-0.29, 0.29),
      az = z + r(-0.29, 0.29),
      h = s * r(0.68, 1.28),
      fx = ax + r(-0.65, 0.65),
      fz = az + r(-0.55, 0.55);
    b.beam([ax, y - 0.25, az], [fx, y + h, fz], s * 0.014, i % 3 ? 0x779144 : 0x41723d, 0.65, 5);
    for (let j = 0; j < 6; j++) {
      let f = 0.42 + j * 0.1,
        xx = mix(ax, fx, f),
        zz = mix(az, fz, f),
        yy = y + h * f;
      let a = j * 2.44;
      for (let k = 0; k < 3; k++) {
        let aa = a + 0.6 * k,
          wx = cos(aa) * s * 0.235,
          wz = sin(aa) * s * 0.235;
        b.tri(
          [xx, yy, zz],
          [xx + wx * 0.45 - wz * 0.28, yy + 0.14 * s, zz + wz * 0.45 + wx * 0.28],
          [xx + wx, yy + s * r(-0.06, 0.22), zz + wz],
          0x1c5841,
          pick([0x6e9840, 0x8ca442, 0x39754c]),
          0x88ae4e,
        );
      }
    }
  }
}
function grass(b, x, y, z, h, c) {
  for (let i = 0; i < 5; i++) {
    let a = (i * TAU) / 5,
      dx = h * cos(a) * r(0.4, 1),
      dz = h * sin(a) * 0.63,
      k = r(0.6, 1.3);
    b.tri(
      [x + dz * 0.28, y, z - dx * 0.28],
      [x + dx, y + h * k, z + dz],
      [x - dz * 0.28, y, z + dx * 0.28],
      tint(c, 0.48),
      tint(c, 1.3),
      c,
    );
  }
}
const rocks = [
  [0x243e40, 0x42645c, 0x88a077],
  [0x533e34, 0x966345, 0xc49a60],
  [0x2d2530, 0x594550, 0x916257],
  [0x314955, 0x53727c, 0xa5babe],
  [0x392832, 0x78372c, 0x9e4a32],
  [0x354942, 0x58714a, 0x9dab54],
];
function cliff(b, x, y, z, w, h, d, kind = 0, cap = true, detail = 1) {
  const n = detail ? 10 : 7,
    c = rocks[kind],
    sx = r(-0.24, 0.24) * w,
    sz = r(-0.24, 0.24) * d,
    ratio = r(0.34, 0.75);
  let last,
    prev,
    pts = rng(n).map((i) => [(i * TAU) / n + r(-0.07, 0.07), r(0.86, 1.16), r(0.88, 1.08)]),
    levels = detail
      ? [
          [0, 1.14],
          [0.16, 0.97],
          [0.52, 0.75],
          [0.56, 0.69],
          [0.81, ratio + 0.06],
          [0.96, ratio],
          [1, ratio * 0.8],
        ]
      : [
          [0, 1],
          [0.51, 0.74],
          [0.93, ratio],
          [1, ratio * 0.8],
        ];
  for (let [k, s] of levels) {
    let row = pts.map(([a, u, v]) => [
        x + cos(a) * w * u * s * r(0.92, 1.12) + sx * k,
        y + k * h * (k === 1 ? 1 : 0.7 + 0.3 * v),
        z + sin(a) * d * v * s * r(0.92, 1.1) + sz * k,
      ]),
      color = dye(c[0], c[1], k);
    if (k > 0.93) color = dye(c[1], cap ? c[2] : c[1], k > 0.97 ? 0.94 : 0.31);
    if (last)
      for (let l = 0; l < n; l++) {
        let f = (l + 1) % n,
          g = r(0.83, 1.14);
        b.quad(last[l], last[f], row[f], row[l], tint(prev, g), tint(color, g));
      }
    last = row;
    prev = color;
  }
  for (let i = 0; i < n; i++)
    b.tri(last[i], last[(i + 1) % n], [x + sx, y + h + 0.048 * w, z + sz], prev);
  return [x + sx, y + h, z + sz];
}
function cascade(b, x, y, z, h, w) {
  for (let i = 0; i < 11; i++) {
    let dx = ((i - 5) * w) / 10,
      ww = w * r(0.065, 0.157),
      start = [x + dx, y + h + r(-0.12, 0.1), z],
      c = pick([0xbfe5d8, 0x74cfcc, 0x8be8e1, 0xe4f1df]);
    for (let j = 1; j < 6; j++) {
      let k = j / 5,
        xx = x + dx * (1 + k * 0.21),
        zz = z + 1.9 * sqrt(k) + k * 0.43;
      const end = [xx, y + h * (1 - k), zz];
      b.quad(
        start,
        [start[0] + ww, start[1], start[2]],
        [xx + ww, end[1], zz],
        end,
        c,
        dye(c, 0xffffff, k * 0.54),
      );
      start = end;
    }
    b.rock(start[0], y + 0.19, start[2], r(0.28, 0.67), r(0.2, 0.5), 0.55, 0xddf9ed);
  }
}
// 翘檐用分层坡面，角梁高出屋脊边缘。
function roof(b, x, y, z, w, d, h, c = teal, detail = 0) {
  let last, prev;
  const div = detail ? 8 : 4;
  for (let [k, rise] of [
    [1, 0],
    [0.98, 0.05],
    [0.66, 0.17],
    [0.28, 0.62],
    [0.03, 1],
  ]) {
    let row = [];
    const a = w * k + max(0, w - d) * (1 - k) * 0.83,
      depth = k * d;
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < div; i++) {
        let t = (i / div) * 2 - 1,
          px = j === 0 ? t : j === 1 ? 1 : j === 2 ? -t : -1,
          pz = j === 0 ? 1 : j === 1 ? -t : j === 2 ? -1 : t;
        let up = h * (rise + 0.286 * pow(abs(t), 3) * pow(k, 2)),
          wing = 1 + 0.062 * pow(abs(t), 5) * k;
        row.push([x + px * a * wing, y + up, z + pz * depth * wing]);
      }
    const color = k > 0.97 ? gold : k === 0.66 ? tint(c, 1.38) : c;
    if (last)
      for (let i = 0; i < row.length; i++) {
        let j = (i + 1) % row.length;
        b.quad(last[i], last[j], row[j], row[i], k === 0.66 ? c : prev, color);
        if (detail && k < 0.97)
          b.beam(last[i], row[i], 0.014 * w, i % div === 0 ? 0xeba851 : tint(c, 1.5), 0.89, 4);
      }
    else {
      for (let i = 0; i < row.length; i++) {
        let j = (i + 1) % row.length;
        b.tri(row[i], row[j], [x, y - 0.095 * h, z], 0x532e29);
        if (i % div === 0 && detail) {
          b.beam(
            row[i],
            [x + (row[i][0] - x) * 1.07, row[i][1] + h * 0.18, z + (row[i][2] - z) * 1.07],
            0.023 * w,
            gold,
            0.44,
          );
        }
      }
    }
    last = row;
    prev = color;
  }
  b.box(x, y + h, z, 1.73 * max(w - d, 0.04 * w), 0.085 * h, 0.134 * d, gold);
  for (let i of [-1, 1])
    b.beam(
      [x + i * 0.74 * (w - d), y + h, z],
      [x + i * (0.924 * (w - d) + 0.04 * w), y + h * 1.16, z],
      0.035 * d,
      gold,
      0.7,
    );
}
function hall(b, x, y, z, s = 1, c = teal, detail = 0) {
  const a = (dx, dy, dz, w, h, d, col) =>
    b.box(x + dx * s, y + dy * s, z + dz * s, w * s, h * s, d * s, col);
  a(0, 0.05, 0, 5.73, 0.67, 3.83, 0x746658);
  a(0, 0.43, 0, 5.95, 0.2, 4.06, 0xdfbc83);
  a(0, 1.53, 0, 4.68, 2.08, 2.66, 0xd98443);
  a(0, 1.5, 1.34, 4.65, 1.54, 0.06, 0x47242a);
  for (let i = -2; i <= 2; i++) {
    a(i * 1.03, 1.5, 1.38, 0.78, 1.37, 0.08, i === 0 ? 0x80261d : 0xffbb65);
    if (detail)
      for (let j = -1; j <= 1; j++) a(i * 1.03 + 0.19 * j, 1.5, 1.43, 0.055, 1.42, 0.04, 0x6b2419);
  }
  for (let i = -2.5; i < 3; i++)
    for (let j of [-1, 1]) {
      a(i, 1.57, 1.62 * j, 0.16, 2.21, 0.16, 0xba3120);
      a(i, 2.46, j * 1.62, 0.31, 0.36, 0.3, 0xf99333);
    }
  a(0, 2.57, 0, 5.87, 0.3, 3.95, red);
  a(0, 2.63, 1.99, 1.49, 0.47, 0.16, 0x162728);
  roof(b, x, y + 2.7 * s, z, 3.33 * s, 2.37 * s, 1.51 * s, c, detail);
  if (detail) {
    for (let i of [-1, 1])
      for (let j of [-1, 1]) {
        b.sphere(
          x + 2.24 * s * i,
          y + 2.01 * s,
          z + 2.04 * s * j,
          0.211 * s,
          0.29 * s,
          0.211 * s,
          0xff4719,
        );
        a(2.24 * i, 1.73, 2.04 * j, 0.14, 0.11, 0.14, gold);
        a(2.24 * i, 1.56, 2.04 * j, 0.048, 0.29, 0.048, red);
      }
    for (let i = 0; i < 5; i++) a(0, 0.46 - i * 0.12, 2 + i * 0.2, 2.43, 0.14, 0.3, 0xb9a37c);
  }
}
function pagoda(b, x, y, z, s, n = 5, c = teal, detail = false) {
  b.box(x, y, z, 4.2 * s, s * 0.78, 4.2 * s, 0x948264);
  y += s * 0.39;
  for (let i = 0; i < n; i++) {
    let w = (1 - (i / (n + 1)) * 0.43) * s,
      h = (i ? 1.64 : 2.29) * w;
    b.box(x, y + h * 0.46, z, 3 * w, h, 3 * w, i % 2 ? 0xc04925 : 0x9e281a);
    for (let q of [-1, 1]) {
      b.box(x + 1.5 * q * w, y + h * 0.48, z, 0.05 * w, h * 0.48, 2.34 * w, 0xffb343);
      b.box(x, y + h * 0.5, z + 1.5 * q * w, 2.36 * w, h * 0.56, 0.05 * w, 0xffc056);
      if (detail)
        for (let m = -1; m <= 1; m++)
          b.box(x + w * m * 0.67, y + h * 0.49, z + q * w * 1.54, w * 0.13, h * 0.68, w * 0.06, red);
    }
    b.box(x, y + h * 0.85, z, 3.53 * w, 0.21 * w, 3.5 * w, 0xffb05b);
    roof(b, x, y + h, z, 2.51 * w, 2.48 * w, i === n - 1 ? 1.73 * w : 1.17 * w, c, detail);
    y += h + (i === n - 1 ? 1.71 : 1.02) * w;
  }
  b.cyl(x, y + 0.99 * s, z, s * 0.147, 2.3 * s, gold, 0.07, 8);
  for (let j = 0; j < 4; j++)
    b.rock(x, y + s * (0.24 + 0.33 * j), z, s * (0.43 - 0.06 * j), s * 0.16, s * (0.43 - 0.06 * j), gold);
}
function gateway(b, x, y, z, s, c = teal) {
  for (let i of [-1, 1]) {
    b.cyl(x + i * 1.88 * s, y + 1.98 * s, z, 0.19 * s, 4.7 * s, red, 1, 10);
    b.box(x + i * 1.88 * s, y + 0.19 * s, z, 0.73 * s, 1 * s, 0.73 * s, stone);
    b.box(x + i * 1.88 * s, y + 3.79 * s, z, 0.8 * s, 0.39 * s, 0.72 * s, gold);
  }
  for (let i of [2.94, 3.81]) b.box(x, y + i * s, z, 5.3 * s, 0.29 * s, 0.37 * s, red);
  b.box(x, y + 3.47 * s, z, 2.1 * s, 0.83 * s, 0.56 * s, 0x184047);
  roof(b, x, y + 4 * s, z, s * 3.09, s * 1.1, s * 1.1, c, 1);
}
function flag(b, x, y, z, s, color = 0xd43322, side = 1) {
  b.cyl(x, y + 2.26 * s, z, 0.068 * s, 4.92 * s, 0x553726, 0.65, 7);
  b.cyl(x, y + 4.94 * s, z, 0.14 * s, 0.5 * s, gold, 0.084, 6);
  let last;
  for (let i = 0; i <= 6; i++) {
    let t = i / 6,
      u = x + t * 1.46 * s * side,
      v = z + sin(t * 6) * s * 0.17,
      top = y + s * (4.55 - 0.24 * sin(t * 4)),
      lo = top - s * (1.92 - t * 0.65 - (i === 6 ? 0.42 : 0));
    let a = [
      [u, top, v],
      [u, top - s * 0.08, v],
      [u, lo + s * 0.09, v],
      [u, lo, v],
    ];
    if (last)
      for (let j = 0; j < 3; j++) b.quad(last[j], a[j], a[j + 1], last[j + 1], j === 1 ? color : gold);
    last = a;
  }
}
function grove(b, p) {
  let { x, z, type } = p,
    trees = ["city", "farm", "pink", "capital", "town", "temple", "purple", "tree"];
  if (type === "fire" || type === "turtle") return;
  let arid = ["bone", "fang", "red", "sand", "pit"].includes(type),
    kind = type === "sand" ? 1 : arid ? 2 : ["falls", "river", "horn"].includes(type) ? 3 : pick([0, 5]);
  for (let i = 0; i < 10; i++) {
    let u = x + r(-21, 21),
      v = z + r(-21, -10),
      d = roadDistance(u, v);
    if (d < 5 || land(u, v) < 0.21 || hypot(u, v) < 40 || hypot(u - R.x, v - R.z) < 24) continue;
    const h = r(5, 16) * (i === 0 ? 1.41 : 1),
      w = min(d * 0.6, r(3.1, 6.7));
    let tip = cliff(b, u, ground(u, v) - 2, v, w, h + 2, w * r(0.65, 1.15), kind, !arid, 0);
    if (!arid) pine(b, ...tip, r(1.7, 3.2), pick([0, 1, 2]), true);
  }
  for (let i = 0; i < 103; i++) {
    let u = x + r(-21, 21),
      v = z + r(-15, 19),
      d = roadDistance(u, v),
      y = land(u, v);
    if (
      y < 0.27 ||
      d < 2.8 ||
      hypot(u - x, v - z) < 7 ||
      hypot(u, v) < 35 ||
      hypot(u - R.x, v - R.z) < 22
    )
      continue;
    if (i < 27 || arid) {
      let s = r(0.35, arid ? 2.4 : 1.75);
      b.rock(u, y - 0.34 * s, v, 1.33 * s, s, s * 0.95, rocks[kind][1], r(-2, 2), r(-0.5, 0.5));
    } else if (i % 4 === 0 || trees.includes(type) || d > 5.7) {
      let s = r(1.52, 4.4);
      pine(
        b,
        u,
        y - 0.17,
        v,
        s,
        ["pink", "purple", "tree"].includes(type) && i % 2 ? 4 : i % 9 === 0 ? 3 : pick([0, 1, 2]),
        i % 8 === 0,
      );
    }
  }
}
function landmark(p) {
  let { x, z, type: t } = p,
    b = new Batch();
  grove(b, p);
  let y = ground(x, z);
  if (t === "turtle" || t === "fire") return;
  if (
    ["city", "pink", "capital", "temple", "purple", "town", "farm", "tower", "buddha", "peak"].includes(t)
  ) {
    let color =
      t === "purple"
        ? 0x68365a
        : ["buddha", "peak", "capital"].includes(t)
          ? 0xdb7724
          : t === "farm"
            ? 0x825c42
            : teal;
    let base = ground(x, z - 4),
      s = t === "farm" ? 0.86 : t === "peak" ? 2.25 : 1.4;
    if (t === "peak") base += 2.3;
    b.box(x, base - 1.6, z - 5, 16, 3.5, 9, 0x716958);
    hall(b, x, base + 0.19, z - 5, s, color, 1);
    if (!["tower", "farm", "town"].includes(t)) hall(b, x, base + s * 2.84, z - 5, s * 0.78, color);
    if (t === "peak") {
      pagoda(b, x, base + 8, z - 5, 1.8, 6, 0xd88a28, true);
      for (let rad of [10, 10.8, 13.5]) b.hoop(x, base + 14, z - 11, rad, 0.014, gold, 0, 0, 0, 60);
    }
    if (t === "tower") pagoda(b, x + 4, base + 0.28, z - 2, 1.08, 13, 0x194a51, true);
    for (let side of [-1, 1]) {
      if (["buddha", "peak", "temple", "capital"].includes(t))
        pagoda(
          b,
          x + side * 8,
          ground(x + side * 8, z - 5),
          z - 5,
          t === "peak" ? 1.3 : 0.82,
          t === "peak" ? 7 : 5,
          color,
        );
      for (let i = 0; i < 4; i++) {
        let xx = x + side * (7 + i * 2.77),
          zz = z + r(-9, 0.81);
        if (land(xx, zz) > 0.4 && roadDistance(xx, zz) > 2.6)
          hall(b, xx, ground(xx, zz), zz, r(0.52, 0.82), color);
      }
      if (!["farm", "tower"].includes(t)) {
        b.box(x + side * 7.6, y + 0.93, z + 0.52, 10.86, 3.4, 1.7, 0x95614b);
        b.box(x + side * 7.6, y + 2.72, z + 0.52, 11.1, 0.28, 1.87, 0xdeaf74);
        for (let m = 0; m < 9; m++)
          b.box(x + side * (2.69 + m * 1.22), y + 2.98, z + 1.1, 0.65, 0.62, 0.57, 0xad7657);
      }
    }
    if (!["farm", "tower"].includes(t)) gateway(b, x, y, z + 0.58, 1.16, color);
    if (t === "farm")
      for (let i = 0; i < 8; i++)
        b.box(
          x - 7,
          ground(x - 7, z + 7) + 0.15,
          z + 7 + i * 0.65,
          8,
          0.33,
          0.58,
          i % 2 ? 0xd6ae50 : 0x9eac3a,
        );
  } else if (["falls", "river", "brook"].includes(t)) {
    cliff(b, x - 4, -1, z - 6, 5, 12, 3.8, 3);
    cascade(b, x - 3.9, 0.1, z - 3.5, 9.6, 3.95);
    hall(b, x + 9, ground(x + 9, z - 4), z - 4, 0.92);
  } else if (["tree", "pine"].includes(t)) {
    for (let i = 0; i < 4; i++) pine(b, x - 7 + i * 4, y, z - 2, 7.8, i % 3, true);
    if (t === "tree") {
      let base = [x, y, z - 1];
      b.beam(base, [x + 1, y + 6, z - 1], 1.23, 0x61382b, 0.68, 9);
      for (let i = 0; i < 14; i++) {
        let angle = i * 2.4,
          h = r(5.43, 9.22),
          w = r(2, 6),
          u = x + w * sin(angle),
          v = z - 1 + w * cos(angle);
        b.beam([x + 1, y + 3, z - 1], [u, y + h, v], 0.36, 0x5b2d1f, 0.35, 6);
        b.rock(u, y + h, v, 3.1, 2.55, 3.55, pick([0x307752, 0x77983b, 0x9abe4d, 0x476e39]));
        for (let j = 0; j < 6; j++)
          b.rock(u + r(-2, 2), y + h - r(0.6, 2.1), v + r(-2, 2), 0.28, 0.45, 0.28, gold);
      }
      hall(b, x + 8, ground(x + 8, z - 3), z - 3, 0.9);
    }
  } else if (t === "hand") {
    for (let i = -2; i <= 2; i++) {
      let tip = cliff(b, x + i * 3.55, y - 1, z - 3 + abs(i) * 1.37, 2.86, 20.2 - abs(i) * 3.81, 3.39, 5);
      pine(b, ...tip, 2.5, 1, true);
    }
    b.box(x, y + 13, z + 0.16, 0.88, 6.1, 0.15, 0xffce6d, 0, -0.3);
  } else if (t === "sand") {
    for (let i = 0; i < 5; i++) cliff(b, x - 9 + i * 4.3, -1, z - r(4, 13), 4.5, r(8, 15), 4.2, 1, false);
    for (let i of [-1, 1]) {
      let u = x + i * 5,
        v = z + 2;
      b.box(u, y + 1.4, v, 2.26, 4.85, 2.26, 0xc17c46);
      flag(b, u, y + 3.7, v, 1.04, red, i);
    }
  } else {
    let kind = ["fang", "bone", "pit", "web"].includes(t) ? 2 : t === "red" ? 4 : 0;
    cliff(b, x, y - 1, z - 5, 8.1, 10.6, 5.14, kind);
    b.sphere(x, y + 0.29, z - 0.59, 3.03, 3.76, 1.33, 0x211a24);
    for (let i of [-1, 1]) {
      cliff(b, x + i * 4.77, y - 0.54, z - 0.76, 2.1, 6.23, 2, kind);
      flag(b, x + i * 4.64, y + 5.49, z - 0.35, 0.7, red, i);
    }
    if (["horn", "bone", "fang"].includes(t)) {
      b.sphere(x, y + 5, z + 0.45, 4.89, 3.91, 2.73, t === "bone" ? 0xd9c6a3 : 0x985134);
      for (let i of [-1, 1]) {
        b.sphere(x + 1.94 * i, y + 5, z + 2.85, 0.95, 0.41, 0.42, 0x361a1c, 0, i * 0.23);
        b.beam([x + 3 * i, y + 6, z], [x + 5.3 * i, y + 8, z], 0.96, cream, 0.57);
        b.beam([x + 5.3 * i, y + 8, z], [x + 5.96 * i, y + 10.82, z], 0.55, cream, 0.03);
        b.beam([x + 2 * i, y + 3.15, z + 2.32], [x + 1.82 * i, y + 0.8, z + 2.53], 0.53, cream, 0.045);
      }
    } else if (t === "web") {
      for (let i = 1; i <= 6; i++) b.hoop(x, y + 4, z + 0.92, i * 0.8, 0.008, cream, 0, 0, 0, 8);
      for (let i = 0; i < 8; i++)
        b.beam(
          [x, y + 4, z + 0.92],
          [x + 4.96 * sin((i * PI) / 4), y + 4 + 4.96 * cos((i * PI) / 4), z + 0.92],
          0.047,
          cream,
        );
    } else if (t === "ring") b.hoop(x, y + 6.3, z, 4.1, 0.095, gold, 0, 0, 0, 48);
    else if (t === "gourd") {
      b.sphere(x, y + 10, z - 4, 3.5, 3.74, 3.5, 0xdc7120);
      b.sphere(x, y + 14.71, z - 4, 2.1, 2.5, 2.1, gold);
      b.cyl(x, y + 17.43, z - 4, 0.67, 1.13, red);
    } else if (t === "red")
      for (let i = 0; i < 5; i++) {
        let a = (TAU * i) / 5;
        b.cyl(x + 4 * sin(a), y + 5.2, z + 2 * cos(a), 1.21, 7, 0xec391a, 0.02, 5, sin(a) * 0.38);
      }
  }
  b.mesh(p.group);
}
const lavaMat = mats(),
  coalMat = mats(),
  flameMat = mats(),
  flames = group(F.group),
  stream = group(F.group),
  rain = group(F.group),
  smoke = group(F.group),
  wind = group(F.group),
  sprouts = group(F.group);
const glows = [],
  plumes = [],
  eddies = [];
const glowTexture = (() => {
  let c = document.createElement("canvas");
  c.width = c.height = 96;
  let ctx = c.getContext("2d"),
    grad = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  for (let [i, a] of [
    [0, 0.98],
    [0.28, 0.61],
    [0.6, 0.17],
    [1, 0],
  ])
    grad.addColorStop(i, "rgba(255,255,255," + a + ")");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 96, 96);
  return new T.CanvasTexture(c);
})();
function glow(parent, x, y, z, w, h, c, intensity = 1) {
  let m = new T.Sprite(
    new T.SpriteMaterial({
      map: glowTexture,
      transparent: true,
      blending: T.AdditiveBlending,
      color: c,
      depthWrite: false,
      opacity: intensity,
    }),
  );
  m.position.set(x, y, z);
  m.scale.set(w, h, 1);
  parent.add(m);
  return m;
}
function volcano(rocksB, streams, cracks, cx, cz, w, h, s, angle = 0) {
  let step = s > 0 ? 34 : 18,
    n = step;
  const lines = rng(n).map((i) => [(i * TAU) / n, r(0.84, 1.16), r(0.8, 1.1), r(0.68, 1.16)]);
  let levels = [
    [0, 1.14],
    [0.12, 0.91],
    [0.23, 0.74],
    [0.28, 0.72],
    [0.42, 0.59],
    [0.6, 0.48],
    [0.65, 0.47],
    [0.79, 0.368],
    [0.96, 0.297],
    [1, 0.239],
    [0.8, 0.15],
  ];
  const rows = [];
  for (let [k, b] of levels) {
    let q = lines.map(([a, width, y, deform], i) => {
      let zz = b * w * width * (1 + 0.086 * sin(4 * a + 1)) * r(0.94, 1.065);
      return [
        cx + cos(a) * zz + 0.11 * w * sin(PI * k) + h * k * angle,
        1.13 +
          k * h * (0.72 + 0.28 * deform) +
          sin(a * 4 + 0.13) * k * h * 0.043 +
          (k < 0.2 ? -1.32 * (1 - k * 5) : 0),
        cz + sin(a) * zz * 0.88 + 0.45 * sin(a * 3) * k,
      ];
    });
    if (rows.length) {
      let low = rows.at(-1);
      for (let i = 0; i < n; i++) {
        let j = (i + 1) % n,
          f = lines[i][2] * r(0.71, 1.17);
        const c = dye(0x2e2032, 0x713333, k * 0.68 + 0.14 * sin(i * 2.41) + 0.16 * cos(k * 22));
        rocksB.quad(low[i], low[j], q[j], q[i], tint(c, f), tint(c, f * r(0.79, 1.13)));
      }
    }
    rows.push(q);
  }
  const point = (q, k, u) => {
    let i = (Math.floor(u) + n * 10) % n,
      b = q[i],
      c = q[(i + 1) % n];
    return [
      mix(b[0], c[0], u - floor(u)),
      mix(b[1], c[1], u - floor(u)) + 0.033 + k,
      mix(b[2], c[2], u - floor(u)),
    ];
  };
  for (let i = 0; i < n; i++) {
    streams.tri(
      [cx + h * angle, h * 0.94 + 1, cz],
      rows.at(-2)[i],
      rows.at(-2)[(i + 1) % n],
      0xffff97,
      0xff4407,
      0xff5a08,
    );
    if (i % 2 === 1 && rand() > 0.24) continue;
    let lane = i,
      prev = null,
      w0 = i % 4 === 0 ? 0.52 : r(0.07, 0.33);
    for (let j = 9; j >= 0; j--) {
      lane += r(-0.43, 0.49);
      let w1 = w0 * r(0.45, 1.17) * (0.5 + j / 14);
      let side = [-1.63, -0.83, -0.24, 0.25, 0.92, 1.45].map((k, o) =>
        point(rows[j], 0.018 * (o < 3 ? o : 5 - o), lane + k * w1),
      );
      if (prev)
        for (let a = 0; a < 5; a++)
          (a === 2 ? cracks : streams).quad(
            prev[a],
            prev[a + 1],
            side[a + 1],
            side[a],
            [0xad260e, 0xf95104, 0xffba21, 0xff6300, 0xb92208][a],
            a === 2 ? 0xffec7b : 0xf03904,
          );
      prev = side;
      if (j <= 4 && w0 < 0.18 && rand() > 0.5) break;
    }
  }
}
function fireValley() {
  let b = new Batch(),
    hot = new Batch(),
    fissures = new Batch(),
    deco = new Batch();
  let hill = [
    [-19, -13, 6, 17, 6],
    [-10, -11, 4.43, 14, 4.26],
    [-14.8, -6, 5.32, 9.14, 4.06],
    [-20, -2, 4.16, 6.53, 4.46],
    [-8, -4, 3.22, 6.73, 3.12],
    [-5, -12, 2.5, 10, 2.43],
    [-15.5, -1.22, 3.55, 6.55, 3.03],
  ];
  for (let [x, z, w, h, d] of hill) {
    let tip = cliff(b, x, -0.6, z, w, h + 1, d, 0);
    if (x === -19) b.box(-18.7, 16.32, -13, 3.36, 1.12, 3.36, 0x495548);
    pine(b, ...tip, r(2.5, 4.6), 1, true);
    for (let i = 0; i < 6; i++) {
      let a = r(0, PI),
        u = x + w * cos(a) * 0.84,
        v = z + d * sin(a) * 0.82,
        s = r(0.72, 1.67);
      let q = cliff(b, u, -0.3, v, s, h * r(0.35, 0.94), s, 0, true, 0);
      if (i % 2 === 0) pine(b, ...q, r(1.3, 2.53), 1, true);
    }
  }
  b.box(-14.3, 8.02, -5.55, 8.47, 1.29, 5.42, 0x54614d);
  hall(b, -14.4, 8.58, -5.67, 1.23, 0x18505a, 1);
  hall(b, -14.4, 12.02, -5.67, 0.84, 0x23575e, 1);
  pagoda(b, -18.6, 16.89, -13, 0.62, 3, 0x1c5357, true);
  b.sphere(-15.35, 2.7, 1.85, 2.41, 3.03, 1.15, 0x0f2527);
  for (let j = 0; j < 12; j++) {
    let a = (j * PI) / 11;
    b.rock(-15.35 + 2.33 * cos(a), 2.34 + 3.18 * sin(a), 2.31, 0.73, 0.78, 0.56, 0x556e5e, a);
  }
  gateway(b, -15.32, 1.88, 2.92, 0.89, 0x134950);
  cascade(b, -10.6, 0.09, -0.45, 8.1, 2.13);
  for (let i = 0; i < 19; i++)
    b.box(
      -15.23 - i * 0.026,
      2.03 - i * 0.064,
      3.02 + i * 0.31,
      2.46,
      0.22,
      0.43,
      i % 2 ? 0x8b7e64 : 0xb6a784,
    );
  for (let i = 0; i < 110; i++) {
    let u = r(-27, -4.5),
      v = r(-14, 19),
      y = land(u, v);
    if (roadDistance(u, v) < 2.28 || y < 0.18 || (abs(u + 15.3) < 2.1 && v < 9)) continue;
    if (i % 6 === 0) bamboo(deco, u, y, v, r(2.83, 5.26));
    else pine(b, u, y - 0.24, v, r(1.4, 4.68), i % 7 === 0 ? 5 : pick([0, 1, 2]), i % 3 === 0);
  }
  for (let i = 0; i < 13; i++) {
    let u = r(-15, -6.36),
      v = r(7.3, 12.85);
    b.rock(u, 0.23, v, r(0.43, 1.11), r(0.36, 0.98), 0.78, 0x476759, r(0, 1));
  }
  for (let [x, z, w, h, s, a] of [
    [19, -12, 8, 12, 0, 0.22],
    [7, -10, 5.4, 10, 0, -0.035],
    [12.3, -4.75, 10.71, 15.6, 1, -0.096],
    [19, 1, 6.43, 8.52, 0, -0.16],
    [5.2, -3, 4.02, 6.1, 0, 0.11],
  ]) {
    volcano(b, hot, fissures, x, z, w, h, s, a);
    for (let i = 0; i < w * 3; i++) {
      let a = r(0, TAU),
        u = x + cos(a) * w * 0.86,
        v = z + sin(a) * w * 0.73;
      if (roadDistance(u, v) < 2.25) continue;
      let W = r(0.51, 1.82);
      b.rock(
        u,
        ground(u, v),
        v,
        W,
        r(0.9, h * 0.32),
        W * r(0.57, 1.28),
        pick([0x3b2530, 0x502e31, 0x632d28]),
        r(0, 1),
        -cos(a) * r(0.2, 0.57),
      );
    }
  }
  for (let [x, z, h] of [
    [11, -4, 16.54],
    [6.5, -10, 10.93],
    [18, 0.9, 9.37],
  ]) {
    for (let i = 0; i < 9; i++) {
      let s = r(0.75, 2.16);
      let cloud = new Batch();
      cloud.rock(0, 0, 0, s * 1.57, s, s * 1.26, i % 2 ? 0x553538 : 0x483239, r(0, 2));
      let mat = new T.MeshLambertMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        flatShading: true,
      });
      let m = cloud.mesh(smoke, mat, false, false);
      plumes.push({ m, x, z, h, i: i / 9 });
    }
    glows.push(glow(flames, x, h, z, 14, 10, 0xff540b, 1));
  }
  for (let i = 0; i < 43; i++) {
    let x = r(4.3, 26.3),
      z = r(5, 23.5);
    if (roadDistance(x, z) < 2.14) continue;
    let w = r(0.43, 2);
    b.rock(x, ground(x, z), z, w * 1.25, r(0.57, 1.67) * w, w, rocks[4][i % 3], r(0, 2), r(-0.46, 0.68));
    if (i % 4 === 0) cliff(b, x, -0.22, z, w, 2.8 + w * 1.27, w, 4, false, 0);
  }
  for (let i = -10; i <= 15; i++) {
    let x = i * 0.55,
      z = -1.82 + 0.36 * sin(i * 0.8),
      y = ground(x, z);
    if (i % 4 === 0) glows.push(glow(flames, x, y + 1.28, z + 0.16, 7.6, 6.8, 0xff6516, 0.78));
    for (let j = 0; j < 3; j++) {
      let m = new Batch(),
        sz = r(0.28, 0.83),
        dz = z + r(-0.97, 0.97),
        height = r(1.5, 4.1),
        a = r(-0.32, 0.31);
      for (let layer = 0; layer < 3; layer++) {
        let w = sz * (1 - 0.3 * layer),
          h = height * (1 - 0.25 * layer),
          c = [0xf43808, 0xff8010, 0xffdf44][layer],
          wz = layer * 0.145;
        m.tri(
          [-w, 0, wz],
          [w, 0, wz],
          [a * 0.72, h * 0.6, wz + w * 0.45],
          c,
          c,
          layer ? 0xffcc21 : 0xff6006,
        );
        m.tri([a * 0.72, h * 0.6, wz + w * 0.45], [w, 0, wz], [a + 0.21, h, wz], c, 0xff9911, c);
        m.tri([a * 0.72, h * 0.6, wz + w * 0.45], [-w, 0, wz], [a + 0.21, h, wz], c, 0xff9211, 0xff5905);
        m.tri([-0.08, 0, wz + w], [0.19, 0, wz - w], [0, h * 0.89, wz], c);
      }
      let mesh = m.mesh(flames, flameMat, false, false);
      mesh.position.set(x, y - 0.08, dz);
      mesh.rotation.y = r(-0.9, 0.9);
      eddies.push({ mesh, a: r(0, 6) });
    }
  }
  for (let i = 0; i < 10; i++) {
    let x = r(2.8, 16),
      z = r(1.5, 4.5);
    for (let j = 0; j < 14; j++) {
      let u = x + r(-0.8, 0.2),
        v = z + r(0.24, 0.75),
        w = r(0.028, 0.127);
      fissures.quad(
        [x, ground(x, z) + 0.14, z],
        [x + w, ground(x, z) + 0.14, z],
        [u + w, ground(u, v) + 0.14, v],
        [u, ground(u, v) + 0.14, v],
        0xff7c17,
      );
      x = u;
      z = v;
    }
  }
  for (let [x, z] of [
    [-3.88, 3.2],
    [4.21, 4.5],
    [3.1, 12.33],
    [-5.53, 14.11],
    [-2.98, -6.27],
  ]) {
    let y = ground(x, z);
    flag(b, x, y, z, r(0.76, 1.07), x > 0 ? 0xc53e1a : 0x18625c, x > 0 ? 1 : -1);
    b.rock(x, y, z, 0.68, 0.54, 0.59, 0x6b5042);
  }
  let newlife = new Batch();
  for (let i = 0; i < 980; i++) {
    let x = r(-21, 22),
      z = r(-12, 21),
      y = land(x, z);
    if (y < 0.21) continue;
    let dd = roadDistance(x, z);
    if (i % 3 === 0 || dd < 2.72) {
      let s = r(0.036, 0.179) * (dd < 1 ? 0.57 : 1);
      deco.rock(
        x,
        y + 0.058,
        z,
        s * 1.22,
        s * 0.68,
        s,
        dd < 1.7 ? 0xdba86c : pick([0x5e3e33, 0x4d4233, 0xbe7e4d]),
        r(0, 1),
      );
    } else if (x < -3 && dd > 1.72)
      grass(deco, x, y - 0.04, z, r(0.23, 0.84), pick([0xd8b44e, 0x7da33c, 0x46803f]));
    else if (dd > 2) grass(newlife, x, y - 0.06, z, r(0.25, 1.02), pick([0x85bb4a, 0x36945c, 0xc0c347]));
  }
  b.mesh(F.group);
  deco.mesh(F.detail);
  hot.mesh(stream, lavaMat, false, false);
  fissures.mesh(stream, coalMat, false, false);
  newlife.mesh(sprouts);
}

export {
  T,
  V,
  TAU,
  col,
  r,
  pick,
  rng,
  mix,
  sm,
  clamp,
  Batch,
  gold,
  cream,
  ink,
  group,
  glow,
  R,
  F,
  L,
  land,
  ground,
  flag,
  pagoda,
  hall,
  roadDistance,
  cliff,
  pine,
  grass,
  overviewPath,
  returnPath,
  returnCurve,
  scene,
  camera,
  renderer,
  sky,
  sun,
  world,
  waterMaterial,
  samples,
  road,
  places,
  terrains,
  terrain,
  paths,
  waters,
  landmark,
  fireValley,
  flames,
  smoke,
  sprouts,
  stream,
  wind,
  rain,
  lavaMat,
  coalMat,
  eddies,
  glows,
  plumes,
};
