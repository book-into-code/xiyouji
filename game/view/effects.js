import {
  T,
  TAU,
  F,
  R,
  rng,
  r,
  Batch,
  waterMaterial,
  flames,
  rain,
  smoke,
  stream,
  sprouts,
  wind,
  coalMat,
  lavaMat,
  eddies,
  glows,
  plumes,
  sm,
} from "./world.js";
import { oldFriend, scrolls, ice, eddying, waterRings, packs } from "./river.js";
const { PI, sin, cos, sqrt, abs } = Math;
let waterAt = -5,
  wasDropped = false;
let traces = {};
function particleField(id, parent, num, color, transparent = true) {
  let pos = new Float32Array(num * 6),
    g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage));
  let lines = new T.LineSegments(
    g,
    new T.LineBasicMaterial({ color, transparent, opacity: 0.78, depthWrite: false }),
  );
  lines.frustumCulled = false;
  parent.add(lines);
  traces[id] = {
    pos,
    lines,
    pts: rng(num).map((_, i) => ({
      x: r(-1, 1),
      y: r(0, 1),
      z: r(-1, 1),
      a: r(0, TAU),
      rate: r(0.67, 1.46),
    })),
  };
}
function particleStep(id, fn) {
  let sys = traces[id],
    a = sys.pos;
  for (let [i, q] of sys.pts.entries()) {
    let [x, y, z, u, v, w] = fn(q, i);
    a[6 * i] = x;
    a[6 * i + 1] = y;
    a[6 * i + 2] = z;
    a[6 * i + 3] = x + u;
    a[6 * i + 4] = y + v;
    a[6 * i + 5] = z + w;
  }
  sys.lines.geometry.attributes.position.needsUpdate = true;
}
function effects() {
  particleField("embers", flames, 416, 0xffb52d);
  particleField("shower", rain, 1631, 0xc7ecff);
  traces.shower.lines.material.opacity = 0.57;
  particleField("breeze", wind, 204, 0xe8ecc8);
  traces.breeze.lines.material.opacity = 0.76;
  particleField("fall", F.group, 104, 0xd9fffa);
  let m = new Batch();
  for (let j = 0; j < 125; j++) {
    let a = r(-1.9, 1.65),
      b = r(-0.84, 0.84),
      u = r(0.06, 0.22);
    m.rock(-10.62 + a, 0.16, -0.45 + 2.37 + b, u * 1.52, u, u * 0.72, 0xc6eee2);
  }
  m.mesh(F.detail);
}

function animateEffects({ time, p, n, state }) {
  waterMaterial.uniforms.time.value = time;
  const [phase, gust] = state.mountain;
  const fire = phase === "烈火" ? gust : 0,
    roots = phase === "断根";
  const dropped = state.sutras === "经卷落水";
  if (dropped && !wasDropped) waterAt = time;
  wasDropped = dropped;
  flames.visible = smoke.visible = !!fire;
  stream.visible = !roots && phase !== "未起火";
  sprouts.visible = roots;
  wind.visible = phase === "真扇" && gust >= 2 && p === F;
  rain.visible = phase === "真扇" && gust >= 3 && p === F;
  lavaMat.color.setScalar(fire ? 1 : 0.08);
  coalMat.color.setScalar(fire ? 1 : 0.51);
  if (F.group.visible) {
    if (fire) {
      let hot = 0.51 + 0.15 * fire;
      for (let { mesh, a } of eddies) {
        mesh.scale.y = hot * (1 + 0.17 * sin(time * 5 + a) + 0.11 * sin(time * 8.5 + a * 2));
        mesh.rotation.z = 0.07 * cos(a + time * 4) + 0.059;
      }
      for (let [i, s] of glows.entries()) s.material.opacity = hot * (0.84 + 0.17 * sin(time * 3.8 + i));
      for (let d of plumes) {
        let u = (time * 0.179 + d.i) % 1;
        d.m.position.set(d.x + u * u * 7 + 0.3 * sin(u * 11), d.h + u * 12, d.z + u * 0.66);
        d.m.scale.setScalar(0.57 + u * 1.083);
        d.m.material.opacity = 0.6 * sm(1, 0.18, u) * sm(0, 0.14, u);
        d.m.rotation.y = 0.67 * u;
      }
      particleStep("embers", (q) => {
        let t = (q.y + time * q.rate * 0.22) % 1;
        return [
          q.x * 6.53 + 1.28 + sin(t * 3 + q.a) * 0.86 + 1.02 * t,
          1.6 + t * 9 * q.rate * hot,
          q.z * 2.41 - 1.51,
          0.01,
          0.115 * q.rate,
          0,
        ];
      });
    }
    if (rain.visible)
      particleStep("shower", (q) => {
        let t = (q.y + time * q.rate * 0.97) % 1;
        return [q.x * 23 - t * 1.43, 23 - 22 * t, 1.99 + q.z * 20, -0.12, -0.76 * q.rate, 0.017];
      });
    if (wind.visible)
      particleStep("breeze", (q) => {
        let t = (q.y + time * q.rate * 0.58) % 1,
          x = -17 + t * 36;
        return [
          x,
          2.63 + abs(q.x) * 6 + sin(q.a + x * 0.32) * 0.84,
          q.z * 11,
          1.27,
          0.13 * cos(q.a + x * 0.32),
          0.14,
        ];
      });
    particleStep("fall", (q) => {
      let t = (q.y + time * 0.87 * q.rate) % 1;
      return [
        -10.56 + q.x * 1.01,
        8 - 7.71 * t,
        -0.26 + sqrt(t) * 1.94 + 0.46 * t + q.z * 0.07,
        0,
        -0.38,
        0.04,
      ];
    });
  }
  const trip = n === 38 || n === 81;
  let dunk = dropped ? sm(0, 1.2, time - waterAt) : 0;
  ice.visible = p === R && n === 37;
  oldFriend.visible = trip && dunk < 1;
  oldFriend.position.y = 0.076 * sin(time * 1.4) - dunk * 4.21;
  oldFriend.rotation.y = n === 38 ? PI : 0;
  oldFriend.rotation.z = -0.19 * sin(dunk * PI);
  scrolls.visible = p === R && dropped;
  eddying.visible = trip;
  if (eddying.visible)
    for (let [i, m] of waterRings.entries()) {
      let t = (i / 5 + time * 0.21) % 1;
      m.scale.set(4.2 + t * 5.81, 1, 3.46 + t * 4.25);
      m.material.opacity = (1 - t) * 0.66;
    }
  if (scrolls.visible)
    for (let [i, { m, u, v }] of packs.entries()) {
      let a = sm(0.23, 1.68, time - waterAt);
      m.position.set(R.x + u * a, 0.198 + 0.043 * sin(time * 2 + i) + 0.7 * sin(a * PI), R.z + v * a);
      m.scale.setScalar(a);
      m.rotation.z = 0.09 * sin(time * 2 + i);
    }
}

export { effects, animateEffects };
