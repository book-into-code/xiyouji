import { T, F, R, group, gold, Batch, V, TAU, ground, clamp, r, col } from "./world.js";
import { people, legs, party, fan, goldrod, satchel } from "./travellers.js";
import { handle, princess } from "./hand.js";

const { sin, cos, PI, abs, max } = Math;
const names = ["唐僧", "悟空", "八戒", "沙僧", "白龙马"];
const formation = [
  [-1.72, 0.22],
  [0.03, 2.07],
  [1.88, -0.63],
  [0.46, -2.44],
  [-0.55, -0.84],
];
const target = new V();
const enemy = group();
const ward = group();
function effects() {
  const body = new Batch(),
    robe = 0x382748;
  body.cyl(0, 0.83, 0, 0.82, 1.58, robe, 0.58, 12);
  body.sphere(0, 1.43, 0, 0.89, 0.55, 0.69, 0x741d25);
  body.sphere(0, 2, 0, 0.6, 0.56, 0.53, 0x3c4159);
  for (const s of [-1, 1]) {
    body.beam([s * 0.45, 2.25, 0], [s * 0.88, 2.92, 0], 0.23, 0xffe3b7, 0.02);
    body.sphere(0.22 * s, 2.09, 0.444, 0.15, 0.067, 0.105, 0xff6a15);
    body.beam([s * 0.52, 1.43, 0], [s * 1.07, 1.05, 0.32], 0.23, robe, 1.22);
    body.cyl(0, 0.35 + s * 0.15, 0, 0.81, 0.053, gold);
  }
  body.beam([0.97, 0.07, 0.26], [1.16, 2.64, 0.42], 0.062, 0xa6773e);
  body.beam([1.16, 2.64, 0.42], [1.2, 3.48, 0.46], 0.19, 0xbccccc, 0.01);
  body.mesh(enemy);
  const spokes = new Batch();
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12;
    spokes.beam([cos(a) * 0.7, 0, sin(a) * 0.7], [cos(a) * 0.48, 2.59, sin(a) * 0.48], 0.044, 0x882222);
  }
  for (const h of [0.12, 0.74, 2.12, 2.52])
    spokes.cyl(0, h, 0, 0.77 - 0.08 * h, 0.064, gold, 1, 12, true);
  spokes.mesh(ward);
}
effects();
const pulse = new T.Mesh(
  new T.RingGeometry(0.91, 1, 64),
  new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    color: 0xffe890,
  }),
);
pulse.rotation.x = -PI / 2;
party.add(pulse);
const sparkGeom = new T.BufferGeometry(),
  sparks = new Float32Array(72 * 3);
sparkGeom.setAttribute("position", new T.BufferAttribute(sparks, 3));
const spray = new T.Points(
  sparkGeom,
  new T.PointsMaterial({ size: 0.16, transparent: true, depthWrite: false, color: 0xffe27d }),
);
spray.frustumCulled = false;
party.add(spray);
const random = Array.from({ length: 72 }, () => [r(0, TAU), r(1, 4), r(2.2, 7.3)]);
const stroke = new T.Mesh(
  new T.TorusGeometry(1.6, 0.056, 5, 32, PI * 1.5),
  new T.MeshBasicMaterial({ color: 0xffdb79, transparent: true, depthWrite: false }),
);
party.add(stroke);

export function encounter(loc, frame, time) {
  const { state, code, paused, phase } = frame;
  const { p, c, n, yaw, footing, path, sample } = loc;
  const kind = code?.split("(")[0],
    strike = ["动用", "施展", "套走", "呼名", "摇铃", "挥扇", "念紧箍咒", "推倒果树"].includes(kind);
  const treasure = ["得宝", "易手", "取经", "授职", "习得", "出宝"].includes(kind);
  const diving = state.sutras === "经卷落水";
  const riding = p === R && (n === 38 || n === 81) && !diving;
  const action = sin(PI * clamp(phase));
  const run = !paused && !riding && !diving && p !== F && p !== R && (!strike || phase > 0.75);
  const baton = state.owners["金箍棒"] === "悟空";
  fan.visible =
    state.owners["芭蕉扇"] === "悟空" ||
    (kind === "挥扇" && code.includes("假扇") && state.owners["假扇"] === "悟空");
  goldrod.visible = baton && !fan.visible;
  goldrod.rotation.z = -0.295 + (strike ? 1.99 * action : 0);
  fan.rotation.x = kind === "挥扇" ? -1.28 * action : 0;
  princess.visible = p === F && n !== 47;
  princess.position.set(
    n === 48 ? -15.7 : -4.31,
    n === 48 ? 2.013 : ground(-4.31, 5.21),
    n === 48 ? 3.54 : 5.21,
  );
  princess.rotation.y = n === 48 ? 0.17 : 1.23;
  handle.visible = state.owners["芭蕉扇"] === "铁扇公主";
  const inDanger = names.findIndex((name) => state.people[name] === "被擒");
  let lead = 1;
  const step = time * 7;
  for (const [i, m] of people.entries()) {
    const status = state.people[names[i]];
    m.visible = !["未现", "离队", "候经"].includes(status) && !(i === 1 && c > 7 && status === "山下");
    if (i === 0 && status === "金蝉子") m.visible = c >= 8;
    if (!m.visible) continue;
    if (i === 0) lead = 0;
    let [side, fwd] = c < 13 ? [0, 0] : formation[i];
    if (n === 48 && p === F) {
      side *= 0.81;
      fwd *= 0.69;
    }
    if (p === R) side *= 0.91;
    let rot = yaw;
    const pos = m.position;
    pos.copy(footing);
    if (loc.along) {
      sample(path + fwd, pos);
      sample(path + fwd + 1, target);
      rot = Math.atan2(pos.x - target.x, pos.z - target.z);
    } else {
      pos.x -= sin(rot) * fwd;
      pos.z -= cos(rot) * fwd;
    }
    pos.x += cos(rot) * side;
    pos.z -= sin(rot) * side;
    if (!p.raised && p !== R) pos.y = max(ground(pos.x, pos.z) + 0.08, pos.y);
    if (riding) pos.y += 0.076 * sin(time * 1.4) - 0.04 * (side * side + fwd * fwd);
    if (diving) pos.y = 0.28 + 0.11 * sin(time * 3 + i);
    const walking = run && status !== "被擒" && status !== "受伤";
    for (const { pivot, side } of legs[i]) pivot.rotation.x = walking ? side * 0.38 * sin(step + i) : 0;
    if (walking) pos.y += 0.082 * abs(sin(step + i));
    const attacking = strike && i === 1 && kind !== "念紧箍咒";
    if (attacking) {
      pos.y += 1.28 * action;
      pos.x -= 1.04 * action * sin(rot);
      pos.z -= 1.04 * action * cos(rot);
    }
    const size = (c < 8 ? 1.73 : p === R ? 1.02 : 1.26) * (status === "江流儿" ? 0.54 : 1);
    m.scale.setScalar(size);
    m.rotation.set(
      status === "受伤" ? -0.82 : 0,
      rot + (attacking ? TAU * phase : 0),
      walking ? 0.045 * cos(step + i) : 0,
    );
  }
  if (people[1].visible) lead = 1;
  satchel.visible = people[4].visible && ["有字经", "晒经留痕"].includes(state.sutras);
  satchel.position.copy(people[4].position);
  satchel.rotation.copy(people[4].rotation);
  satchel.scale.copy(people[4].scale);
  ward.visible = inDanger >= 0;
  if (ward.visible) {
    ward.position.copy(people[inDanger].position);
    ward.scale.setScalar(1.34);
  }
  enemy.visible =
    (inDanger >= 0 || strike) &&
    p !== F &&
    p !== R &&
    c > 13 &&
    c < 98 &&
    !["念紧箍咒", "挥扇"].includes(kind);
  if (enemy.visible) {
    enemy.position.copy(footing);
    enemy.position.x -= sin(yaw) * 5.26 + cos(yaw) * 1.3;
    enemy.position.z -= cos(yaw) * 5.26 - sin(yaw) * 1.3;
    enemy.position.y = Math.max(ground(enemy.position.x, enemy.position.z), footing.y);
    enemy.rotation.set(0, yaw, 0.19 * action);
    enemy.scale.setScalar(1.07 + 0.04 * sin(time * 3));
  }
  const origin = people[lead].visible ? people[lead].position : footing;
  stroke.visible = strike && phase < 1;
  stroke.material.opacity = action;
  stroke.position.copy(origin);
  stroke.position.y += 1.4;
  stroke.rotation.set(1.04, 0, phase * TAU);
  pulse.visible = (treasure || strike || kind === "历难" || kind === "转身") && phase < 1;
  spray.visible = pulse.visible;
  if (!pulse.visible) return;
  pulse.position.copy(origin);
  pulse.position.y += 0.22;
  pulse.scale.setScalar(1 + phase * 3.25);
  pulse.material.opacity = 0.93 * (1 - phase);
  const tint = col(strike ? 0xff8d42 : treasure ? 0xffed6a : 0xa8ffed);
  pulse.material.color.copy(tint);
  spray.position.copy(origin);
  spray.material.color.copy(tint);
  spray.material.opacity = 1 - phase * phase;
  for (const [i, [a, vx, vy]] of random.entries()) {
    sparks[i * 3] = cos(a) * phase * vx;
    sparks[i * 3 + 1] = 0.4 + vy * phase - 3.5 * phase * phase;
    sparks[i * 3 + 2] = sin(a) * phase * vx;
  }
  sparkGeom.attributes.position.needsUpdate = true;
}
