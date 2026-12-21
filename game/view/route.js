import {
  F,
  R,
  L,
  places,
  road,
  samples,
  group,
  V,
  Batch,
  hall,
  pagoda,
  gold,
  r,
  pick,
  sm,
  mix,
  clamp,
  ground,
} from "./world.js";

// The route follows the story, including visits before departure and the return trip.
// A chapter is not a trial. Several trials may share a scene and some scenes have none.
const flower = places.find((p) => p.name === "花果山");
const stages = [
  8, 9, 13, 13, 15, 16, 18, 20, 22, 23, 27, 29, 32, 36, 40, 44, 47, 50, 53, 56, 59, 62, 64, 65, 67, 68,
  72, 74, 78, 80, 84, 85, 87, 88, 91, 93, 97, 98,
];
function realm(name, x, z, y, color) {
  const obj = group(),
    b = new Batch();
  b.cyl(x, y - 0.74, z, 15, 1.42, 0xdbb579, 0.84, 12);
  b.cyl(x, y - 1.54, z, 12.6, 1.4, 0x3e7176, 0.62, 12);
  b.cyl(x, y - 0.083, z, 14.7, 0.18, 0xffdfa4, 1, 12);
  for (let i = 0; i < 33; i++) {
    const angle = i * 2.4;
    b.rock(
      x + 15 * Math.sin(angle),
      y - r(1.6, 3.5),
      z + Math.cos(angle) * 15,
      r(3, 5),
      r(1, 3.4),
      r(2, 4),
      pick([0xffffff, 0xb0deed, 0xffe8d1]),
    );
  }
  hall(b, x, y, z - 5, 1.47, color);
  for (const side of [-1, 1]) {
    pagoda(b, x + side * 10, y, z - 3, 0.98, 4, color);
    for (let j = 0; j < 5; j++) {
      b.cyl(x + side * 6.6, y + 1.17, z + j * 2, 0.23, 2.4, 0x9a2c1c);
      b.sphere(x + side * 6.6, y + 2.4, z + j * 2, 0.38, 0.38, 0.38, gold);
      if (j > 0) b.box(x + side * 6.6, y + 1.37, z + j * 2 - 1, 0.2, 0.18, 2, gold);
    }
  }
  b.mesh(obj);
  return { name, x, z, y, group: obj, raised: true };
}

export function itinerary(book) {
  const heaven = realm("凌霄殿", 140, -105, 28, 0xeeb451);
  const ocean = realm("东海龙宫", 205, 24, 1.5, 0x31939e);
  const cave = realm("方寸山", -93, -110, 26, 0x246775);
  const realms = [heaven, ocean, cave];
  const scenery = (c, k) => {
    switch (c) {
      case 1:
        return k >= 5 ? cave : flower;
      case 2:
        return k < 5 ? cave : flower;
      case 3:
        return k === 6 ? heaven : k === 2 || k === 3 ? ocean : flower;
      case 4:
        return k === 3 || k === 4 ? flower : heaven;
      case 5:
        return heaven;
      case 6:
        return k === 1 ? heaven : flower;
      case 7:
        return k === 5 ? places[3] : heaven;
      case 8:
        return [L, places[8], places[6], places[3], places[0]][k - 1];
      case 10:
      case 11:
      case 12:
        return places[0];
      case 13:
        return k >= 5 ? places[3] : places[2];
      case 14:
        return places[3];
      case 99:
        return k === 1 ? L : R;
      case 100:
        return k < 4 ? places[0] : L;
      default:
        return places[stages.findLastIndex((n) => c >= n)];
    }
  };
  const route = book.events.map((e) => {
    const { c, k } = book.scenes[e.s];
    return { p: scenery(c, k), c, k };
  });
  const arc = [0];
  for (let i = 1; i <= samples; i++) arc.push(arc.at(-1) + road[i - 1].distanceTo(road[i]));
  function sample(d, out) {
    d = clamp(d, 0.01, arc.at(-1) - 0.01);
    let lo = 0,
      hi = samples;
    while (lo + 1 < hi) {
      const m = (lo + hi) >> 1;
      if (arc[m] > d) hi = m;
      else lo = m;
    }
    return out.lerpVectors(road[lo], road[hi], (d - arc[lo]) / Math.max(0.0001, arc[hi] - arc[lo]));
  }
  for (let i = 0; i < route.length;) {
    let j = i + 1;
    const { p, c } = route[i];
    while (j < route.length && route[j].p === p && ((p !== F && p !== R) || c === route[j].c)) j++;
    const next = route[j]?.p;
    for (let idx = i; idx < j; idx++) Object.assign(route[idx], { first: i, end: j, next });
    i = j;
  }
  const tmp = new V(),
    lead = new V();
  function locate(position) {
    const info = route[Math.floor(position)];
    const { p, c, next, first, end } = info;
    const u = (position - first) / (end - first);
    const n = p === F ? c - 12 : p === R ? (c === 99 ? 81 : c - 11) : p.n;
    const footing = new V();
    const along = !p.raised && c >= 13 && c < 98 && next?.i === p.i + 1 && p !== F && p !== R;
    const distance = !p.raised ? arc[p.knot * 62] : 0;
    const path =
      distance +
      (along ? mix(-1.5, 2, u) + sm(0.68, 1, u) * (arc[next.knot * 62] - distance - 3.5) : (u - 0.5) * 4);
    let yaw = 0;
    if (p.raised) footing.set(p.x + p.y * 0.04, p.y + 0.1, p.z + 4.4 - u * 2.8);
    else if (p === R) {
      if (n === 38 || n === 81) footing.set(p.x, 2.76, p.z);
      else if (n === 37) footing.set(p.x, 0.32, p.z);
      else footing.set(p.x + 13.6, 1.36, p.z + 1.4);
      yaw = n === 38 ? -Math.PI / 2 : Math.PI / 2;
    } else if (p === F) {
      if (n === 48) footing.set(-14.56, 1.84, 5.32);
      else footing.set(0.14, ground(0.14, 5.45) + 0.14, 5.45 - 2 * sm(0.78, 1, u));
    } else {
      sample(path, footing);
      sample(path + 1.2, lead);
      yaw = Math.atan2(footing.x - lead.x, footing.z - lead.z);
      if (c < 8) yaw = Math.PI + 0.22;
    }
    return { ...info, n, footing, yaw, along, path, u, sample, tmp, roadFraction: path / arc.at(-1) };
  }
  return { route, locate, realms };
}
