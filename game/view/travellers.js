import { Batch, TAU, cream, gold, group, ink } from "./world.js";
const { PI, abs, cos, sin, pow } = Math;
const legs = Array.from({ length: 5 }, () => []);
const party = group(),
  people = [],
  wukong = group(party),
  fan = group(wukong),
  goldrod = group(wukong),
  satchel = group(party);
const coat = 0xe99a26,
  skin = 0xe5a773,
  brown = 0x5c261b,
  dark = 0x251d2b,
  ruby = 0xb82419;
function wand(b, x, y, z, s = 1) {
  b.cyl(x, y + 1.26 * s, z, 0.037 * s, 2.48 * s, 0x76241b, 1, 11);
  for (let d of [0, 1]) {
    b.cyl(x, y + (0.21 + d * 2.12) * s, z, 0.057 * s, 0.43 * s, gold, 1, 11);
    for (let j of [-1, 1])
      b.cyl(x, y + (0.216 + d * 2.12 + j * 0.132) * s, z, 0.069 * s, 0.048 * s, 0xe7a13c, 1, 11);
  }
}
function traveler(k) {
  const b = new Batch(),
    obj = k === 1 ? wukong : group(party),
    pig = k === 2,
    monkey = k === 1,
    monk = k === 0,
    sha = k === 3;
  let h = [1.72, 1.44, 1.52, 1.88][k],
    w = [0.39, 0.32, 0.465, 0.405][k],
    c = [ruby, coat, 0x39414a, 0x2e757b][k],
    pants = [0xf18e15, 0x622721, ink, 0x283341][k],
    face = [skin, 0x984525, 0xbd765d, 0xb66841][k];
  for (let s of [-1, 1]) {
    const foot = new Batch(),
      pivot = group(obj);
    pivot.position.y = h * 0.45;
    foot.sphere(s * w * 0.61, 0.113, -0.07, 0.127, 0.105, 0.222, 0x261d1c);
    foot.beam([s * w * 0.6, 0.137, 0], [s * w * 0.41, h * 0.45, 0], 0.088, pants, 1.41);
    for (let i = 0; i < 3; i++)
      foot.cyl(s * w * 0.61, 0.18 + i * 0.058, 0, 0.11, 0.026, k === 1 ? gold : 0x836444);
    foot.mesh(pivot).position.y = -pivot.position.y;
    legs[k].push({ pivot, side: s });
  }
  b.cyl(0, h * (monk ? 0.372 : 0.411), 0, w * 1.15, h * (monk ? 0.58 : 0.35), c, 0.69, 12);
  b.sphere(0, h * 0.655, 0, w * 1.05, h * 0.287, pig ? w * 1.08 : w * 0.72, c);
  if (pig) b.sphere(0, 0.886, -0.25, 0.419, 0.445, 0.321, 0xf1b68b);
  b.cyl(0, h * 0.535, 0, w * 0.985, 0.14, monk ? coat : dark, 0.95, 12);
  for (let s of [-1, 1]) {
    let a = [s * w * 0.85, h * 0.77, 0],
      j = [s * w * 1.21, h * 0.594, -0.039],
      end = [s * w * 1.42, h * 0.61, -0.269];
    b.beam(a, j, w * 0.39, c, 1.03, 8);
    b.sphere(...a, w * 0.36, w * 0.46, w * 0.45, c);
    b.beam(j, end, w * 0.29, c, 0.88);
    b.sphere(...j, w * 0.43, w * 0.43, w * 0.36, c);
    b.sphere(...end, 0.109, 0.116, 0.11, face);
  }
  b.sphere(0, h, 0, w * 0.854, w * 0.94, w * 0.819, face);
  b.sphere(0, h, -0.122, w * 0.71, w * 0.66, w * 0.681, monkey ? 0xf5c181 : skin);
  for (let s of [-1, 1]) {
    b.sphere(0.127 * s, h + 0.011, -w * 0.783 - 0.051, 0.04, 0.053, 0.043, ink);
    b.sphere(
      s * w * 0.83,
      h - 0.043,
      0,
      pig ? 0.192 : 0.087,
      pig ? 0.216 : 0.114,
      0.074,
      face,
      0,
      pig ? -s * 0.78 : 0,
    );
  }
  if (monk) {
    b.cyl(0, h + 0.24, 0, 0.293, 0.33, 0xe43617, 0.865, 13);
    for (let i = 0; i < 8; i++) {
      let a = (i * TAU) / 8,
        x = 0.266 * cos(a),
        z = 0.266 * sin(a);
      b.cyl(x, h + 0.41, z, 0.105, 0.34 + 0.12 * (i % 2), i % 2 ? 0xf6ac2c : 0xe86d12, 0.14, 5);
      b.sphere(x, h + 0.36, z, 0.054, 0.072, 0.054, ruby);
    }
    for (let m of [0.185, 0.321]) b.cyl(0, h + m, 0, 0.318, 0.046, gold, 1, 14);
    for (let s of [-1, 1]) b.box(s * 0.168, h - 0.14, 0.307, 0.091, 0.753, 0.05, gold, 0, s * 0.15);
    for (let j = 0; j < 6; j++)
      b.cyl(0, 0.19 + j * 0.142, 0, 0.463 - j * 0.028, 0.018, 0xffba44, 0.99, 12);
    for (let i = -2; i <= 2; i++)
      b.beam(
        [0.149 * i, 0.125, 0.383 - 0.045 * i * i],
        [0.106 * i, 1.09, 0.319 - 0.024 * i * i],
        0.012,
        gold,
      );
    b.beam([-0.329, 1.24, 0.142], [0.337, 0.63, 0.257], 0.081, 0xf2ab3f);
    b.cyl(0.556, 1.24, -0.257, 0.035, 2.49, 0xc98020);
    b.hoop(0.556, 2.49, -0.258, 0.199, 0.14, gold, 0);
    b.cyl(0.556, 2.523, -0.257, 0.081, 0.496, gold, 0.12);
    for (let s of [-1, 1])
      for (let j = 0; j < 3; j++)
        b.hoop(0.556 + s * 0.217, 2.421 - j * 0.046, -0.257, 0.074, 0.23, gold, 0, j * 0.89);
  }
  if (monkey) {
    for (let j = -2; j <= 2; j++)
      b.rock(j * 0.084, h + 0.236 - 0.016 * j * j, 0.024, 0.101, 0.162, 0.123, brown, 0.04, -0.23 * j);
    b.cyl(0, h + 0.149, 0, 0.282, 0.058, 0xffd251, 0.982, 20);
    b.cyl(0, h - 0.26, 0, 0.284, 0.142, 0xc42c1f, 1.14, 12);
    for (let j of [-1, 1]) {
      b.cyl(0.211 * j, 0.24, 0, 0.099, 0.172, dark, 0.89);
      b.sphere(0.235 * j, h * 0.744, 0, 0.19, 0.116, 0.22, 0xf8b235);
      b.rock(j * 0.17, h - 0.17, 0.25, 0.104, 0.12, 0.12, ruby);
    }
    let list = [
      [0.08, 1.21, 0.174],
      [0.41, 1.13, 0.446],
      [0.71, 1.29, 0.57],
      [0.88, 1.21, 0.81],
      [1.19, 1.31, 0.99],
    ];
    for (let i = 1; i < list.length; i++) {
      let a = list[i - 1],
        t = list[i];
      b.quad(a, t, [t[0], t[1] - 0.173, t[2]], [a[0], a[1] - 0.183, a[2]], 0x9b150e, 0xf13922);
    }
    for (let j = -3; j <= 3; j++) {
      let a = (PI * j) / 5;
      b.rock(0.34 * sin(a), 0.56, 0.34 * cos(a), 0.043, 0.104, 0.039, brown, a, 0.5);
    }
    let tail = [
      [0, 0.62, 0.169],
      [-0.26, 0.67, 0.463],
      [-0.41, 0.48, 0.62],
      [-0.56, 0.459, 0.733],
      [-0.68, 0.67, 0.72],
      [-0.59, 0.733, 0.67],
    ];
    for (let i = 1; i < tail.length; i++) b.beam(tail[i - 1], tail[i], 0.039, brown, 0.9);
    let rod = new Batch();
    wand(rod, 0, -1.17, 0, 1.21);
    rod.mesh(goldrod);
    goldrod.position.set(0.437, 0.854, -0.21);
    goldrod.rotation.z = -0.295;
    let leaf = new Batch();
    leaf.cyl(0, 0.16, 0, 0.047, 1.06, 0xcd7625, 0.94, 10);
    let prev;
    for (let j = 0; j <= 16; j++) {
      let k = j / 16,
        t = 0.61 + 1.5 * k,
        width = 0.57 * pow(sin(k * PI), 0.6) * (0.8 + 0.35 * k),
        x = 0.165 * sin(k * PI),
        z = 0.125 * sin(k * PI);
      let row = [-1, -0.84, 0, 0.84, 1].map((q) => [
        x + width * q,
        t + abs(q) * 0.085,
        z + width * 0.28 * q * q,
      ]);
      if (prev)
        for (let a = 0; a < 4; a++)
          leaf.quad(
            prev[a],
            prev[a + 1],
            row[a + 1],
            row[a],
            a === 0 || a === 3 ? 0xcac152 : j % 2 ? 0x478949 : 0x4c9c55,
          );
      if (prev) leaf.beam(prev[2], row[2], 0.022, gold, 0.86);
      if (j > 1 && j < 16) for (let a of [0, 4]) leaf.beam(prev[2], row[a], 0.009, 0xe9ce5e);
      prev = row;
    }
    leaf.mesh(fan);
    fan.position.set(0.452, 0.87, -0.29);
    fan.rotation.z = -0.512;
  }
  if (pig) {
    b.sphere(0, h - 0.085, -0.398, 0.23, 0.16, 0.124, 0xd98e75);
    b.cyl(0, h + 0.239, 0, 0.37, 0.186, dark, 0.88, 12);
    b.sphere(0, h + 0.334, 0, 0.286, 0.149, 0.266, ink);
    b.beam([0.77, 0.19, 0.36], [0.45, 2.12, -0.31], 0.044, 0x78432b);
    b.box(0.467, 2.101, -0.28, 0.94, 0.089, 0.074, 0x909794);
    for (let j = -4; j <= 4; j++)
      b.beam([0.467 + j * 0.111, 2.11, -0.28], [0.467 + j * 0.111, 2.27, -0.4], 0.027, cream, 0.38);
  }
  if (sha) {
    b.sphere(0, h + 0.198, 0, 0.347, 0.221, 0.345, 0x643024);
    b.sphere(0, h - 0.24, -0.238, 0.321, 0.291, 0.231, 0x482421);
    b.cyl(0, h + 0.171, 0, 0.37, 0.078, cream, 1, 11);
    for (let i = 0; i < 10; i++)
      b.rock(0.36 * cos(i * 0.628), h - 0.408, 0.346 * sin(i * 0.628), 0.106, 0.116, 0.117, 0xbf8542);
    b.cyl(0.581, 1.26, -0.23, 0.044, 2.38, 0x512a20);
    b.hoop(0.58, 2.425, -0.25, 0.228, 0.32, 0xd1c6a4, 0);
    b.beam([-1.07, 1.51, 0.283], [1.06, 1.52, 0.283], 0.047, 0xb27939);
    for (let s of [-1, 1]) {
      b.beam([s * 0.912, 0.81, 0.3], [s * 0.91, 1.528, 0.275], 0.019, brown);
      b.box(s * 0.91, 0.641, 0.274, 0.421, 0.483, 0.585, 0xba7345);
      b.box(s * 0.91, 0.64, 0.277, 0.46, 0.533, 0.131, 0x663529);
    }
  }
  b.mesh(obj);
  return obj;
}
function horse() {
  const obj = group(party);
  let b = new Batch(),
    milk = 0xffebcd;
  for (let i of [-1, 1])
    for (let j of [-1, 1]) {
      let u = i * 0.231,
        v = j * 0.544;
      const foot = new Batch(),
        pivot = group(obj);
      pivot.position.set(0, 0.97, v);
      foot.beam([u, 0.086, v + 0.06 * j], [u, 0.972, v], 0.071, milk, 1.61);
      foot.sphere(u, 0.072, v + 0.06 * j, 0.084, 0.101, 0.143, dark);
      foot.mesh(pivot).position.set(0, -0.97, -v);
      legs[4].push({ pivot, side: i * j });
    }
  b.sphere(0, 0.975, 0, 0.384, 0.432, 0.895, milk);
  b.beam([0, 0.95, -0.544], [0, 1.71, -0.835], 0.311, milk, 0.68);
  b.sphere(0, 1.65, -0.972, 0.256, 0.26, 0.44, milk, 0, 0, -0.55);
  b.sphere(0, 1.449, -1.24, 0.166, 0.153, 0.224, 0xba9478);
  b.beam([0, 1.22, 0.795], [0, 0.51, 1.17], 0.123, 0xb39970, 0.52);
  b.sphere(0, 1.27, -0.001, 0.422, 0.171, 0.568, 0x742421);
  b.box(0, 1.436, 0.071, 0.85, 0.171, 0.644, 0xd88924);
  for (let j of [-1, 1]) {
    b.cyl(0.125 * j, 1.931, -0.872, 0.09, 0.321, milk, 0.19, 6, -0.16 * j);
    b.sphere(0.225 * j, 1.73, -1.086, 0.043, 0.043, 0.047, dark);
    b.beam([0.205 * j, 1.54, -1.23], [0.29 * j, 1.213, -0.2], 0.022, brown);
    b.box(0.366 * j, 1.251, 0.1, 0.235, 0.434, 0.58, 0xa83220);
    b.box(0.393 * j, 1.251, 0.1, 0.212, 0.464, 0.093, gold);
  }
  b.mesh(obj);
  return obj;
}
for (let i = 0; i < 4; i++) people.push(traveler(i));
people.push(horse());
let bags = new Batch();
for (let i of [-1, 1]) {
  bags.box(0.23 * i, 1.761, 0.01, 0.421, 0.53, 0.724, 0xffb232);
  bags.box(0.23 * i, 1.762, 0.01, 0.433, 0.55, 0.162, ruby);
}
bags.mesh(satchel);

export { legs, people, wukong, party, fan, goldrod, satchel, skin, ruby, dark, brown };
