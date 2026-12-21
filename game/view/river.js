import {
  Batch,
  R,
  T,
  TAU,
  cream,
  flag,
  ground,
  group,
  hall,
  land,
  pagoda,
  pick,
  r,
  roadDistance,
  cliff,
  pine,
  grass,
} from "./world.js";
const { PI, abs, hypot, max, sqrt } = Math;
const oldFriend = group(R.group),
  scrolls = group(R.group),
  ice = group(R.group),
  eddying = group(R.group),
  waterRings = [],
  packs = [];
function river() {
  const b = new Batch(),
    body = new Batch(),
    snow = new Batch(),
    x = R.x,
    z = R.z;
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 12; i++) {
      let u = x + (j ? 1 : -1) * r(14.22, 24.45),
        v = z + r(-22, -7),
        y = ground(u, v);
      if (roadDistance(u, v) < 2.5 || (v > z - 12 && u > x + 12 && u < x + 22)) continue;
      const h = r(3.3, 14.61),
        w = r(1.8, 4.76);
      let tip = cliff(b, u, y - 1.23, v, w, h, w * 0.81, 3);
      pine(b, ...tip, r(1.31, 3.45), 1, true);
    }
  for (let i = 0; i < 6; i++) {
    let u = x + r(13.28, 20.01),
      v = z + r(-9.02, -3.3);
    hall(b, u, ground(u, v), v, r(0.57, 0.86), 0x28555a);
  }
  hall(b, x - 17.1, ground(x - 17.1, z - 6), z - 6, 1.21, 0x193e4d, 1);
  pagoda(b, x + 17.4, ground(x + 17.4, z - 9), z - 9, 1, 5, 0x233d48);
  for (let s of [-1, 1]) {
    let xx = x + 10 * s,
      zz = z + s * 1.35;
    for (let i = 0; i < 13; i++)
      b.box(xx + i * 0.65 * s, 0.94 + i * 0.065, zz, 0.63, 0.15, 3.14, i % 2 ? 0x764f35 : 0xa96f41);
    for (let i = 0; i < 5; i++)
      for (let a of [-1, 1])
        b.cyl(xx + i * 1.96 * s, 0.83 + i * 0.18, zz + 1.42 * a, 0.123, 2.1, 0x653725);
    flag(b, xx + 2 * s, 0.99, zz - 1.3, 1.16, 0xb73122, s);
  }
  for (let i = 0; i < 187; i++) {
    let u = x + r(9.4, 23.62) * pick([-1, 1]),
      v = z + r(-17.1, 17.8),
      y = land(u, v);
    if (roadDistance(u, v) < 2 || y < -0.4) continue;
    if (y < 0.62) {
      b.rock(
        u,
        max(0.1, y),
        v,
        r(0.64, 1.5),
        r(0.29, 0.96),
        r(0.6, 1.3),
        pick([0x525d5c, 0xb5ac92, 0x83908c]),
      );
      grass(b, u, max(0.12, y), v, 1.21, 0x8f993f);
    } else if (i % 3 !== 0) pine(b, u, y - 0.15, v, r(1.9, 4.55), pick([2, 1, 3, 5]), i % 3 === 1);
  }
  for (let i = 0; i < 97; i++) {
    let xx = r(-10.3, 10.3),
      zz = r(-18, 18);
    let xx2 = x + xx,
      zz2 = z + zz;
    if (land(xx2, zz2) < -0.21)
      snow.cyl(
        xx2,
        0.19,
        zz2,
        r(1.12, 3),
        r(0.08, 0.26),
        pick([0xa7d7e4, 0xc5eafa, 0x83bfd7]),
        0.97,
        7,
        r(-0.044, 0.044),
        r(0, 3),
      );
  }
  const shell = [0x303d37, 0x365c52, 0x4c7356, 0x789051, 0x628355];
  body.sphere(0, 0.49, 0, 5.15, 1.52, 4.38, 0xbb9659);
  body.sphere(0, 0.86, 0, 4.93, 1.82, 4.17, shell[0]);
  for (let i = -3; i <= 3; i++)
    for (let j = -2; j <= 2; j++) {
      let dx = i * 1.38 + (j % 2) * 0.69,
        dz = j * 1.2,
        a = hypot(dx / 4.91, dz / 4.03);
      if (a > 0.93) continue;
      let h = 0.88 + 1.74 * sqrt(1 - a * a);
      body.cyl(dx, h, dz, 0.87, 0.38, shell[1 + (abs(i + j) % 4)], 0.86, 6, -dx * 0.11, 0, dz * 0.114);
    }
  body.sphere(5, 0.58, 0, 2.12, 1.05, 1.09, 0xb4c8ae);
  body.sphere(6.47, 1.33, 0.12, 1.56, 1.25, 1.32, 0xe8dfb5);
  body.sphere(7.39, 1.16, 0.12, 0.88, 0.55, 1.04, 0xbfcda6);
  for (let side of [-1, 1]) {
    body.sphere(6.93, 1.67, 1.156 * side + 0.12, 0.33, 0.343, 0.22, 0x153138);
    body.sphere(7.04, 1.81, 1.34 * side + 0.12, 0.085, 0.085, 0.084, cream);
    body.sphere(7.86, 1.478, side * 0.37 + 0.12, 0.102, 0.09, 0.094, 0x212d29);
    for (let u of [-1, 1])
      body.sphere(u * 3.53, 0.28, 3.41 * side, 1.72, 0.43, 1.44, 0xaebaa1, u * side * 0.41);
  }
  body.sphere(-4.76, 0.38, 0, 1.46, 0.45, 0.59, 0xb0bd88);
  body.mesh(oldFriend);
  oldFriend.position.set(x, 0, z);
  for (let i = 0; i < 5; i++) {
    const g = new T.RingGeometry(0.988, 1, 70);
    g.rotateX(-PI / 2);
    let m = new T.Mesh(
      g,
      new T.MeshBasicMaterial({
        color: 0xf3fbe2,
        transparent: true,
        side: T.DoubleSide,
        opacity: 0.51,
        depthWrite: false,
      }),
    );
    m.position.set(x, 0.157, z);
    eddying.add(m);
    waterRings.push(m);
  }
  for (let i = 0; i < 22; i++) {
    let u = r(-7.71, 6.55),
      v = r(-4.21, 5.61),
      h = 0.24 + r(0, 0.095);
    let pg = new Batch();
    pg.box(0, 0, 0, 0.72, 0.089, 0.46, i % 3 ? 0xfbedc1 : 0xeba647);
    pg.cyl(-0.33, 0, 0, 0.082, 0.66, 0x893d1c, 1, 6, 0, 0, PI / 2);
    pg.box(0, 0.048, 0, 0.58, 0.022, 0.047, 0x993922);
    let m = pg.mesh(scrolls);
    m.position.set(x + u, h, z + v);
    m.rotation.y = r(0, TAU);
    packs.push({ m, u, v });
  }
  snow.mesh(ice);
  b.mesh(R.group);
}

export { river, oldFriend, scrolls, ice, eddying, waterRings, packs };
