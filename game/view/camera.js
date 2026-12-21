import { intervention, composeWithPanel } from "../engine/intervention.js";
import {
  V,
  T,
  F,
  R,
  L,
  col,
  sm,
  clamp,
  scene,
  renderer,
  sky,
  sun,
  camera,
  terrain,
  paths,
  waters,
  places,
  landmark,
  fireValley,
  overviewPath,
  returnPath,
  waterMaterial,
  terrains,
  rain,
  world,
  ground,
} from "./world.js";
import { river } from "./river.js";
import { fanLady } from "./hand.js";
import { effects, animateEffects } from "./effects.js";
import { itinerary } from "./route.js";
import { encounter } from "./encounter.js";
import { party } from "./travellers.js";

const { sin, cos, min, max, hypot, PI } = Math;

export function expedition({ book, seek, setCamera }) {
  terrain();
  paths();
  waters();
  for (const site of places) landmark(site);
  fireValley();
  river();
  fanLady();
  effects();
  const { realms, locate, route } = itinerary(book);
  const field = intervention(scene);
  const focus = new V(),
    aim = new V(),
    eye = new V(),
    screen = new V();
  let mode = "track",
    theta = 0,
    pitch = 0,
    zoom = 1,
    dist = 0,
    elev = 0,
    az = 0,
    time = 0,
    shadow = null,
    wet = 0,
    width = 0,
    height = 0;
  let lastIndex = -1,
    selected = null,
    lastMode = "",
    lastShadow = 0;
  const pins = [];
  const pinHost = document.querySelector("#pins");
  const sites = [...places, ...realms];
  for (const site of sites) {
    const anchor = route.findIndex(
      (info) => info.p === site && (info.c >= 9 || site.raised || site.name === "花果山"),
    );
    if (anchor < 0) continue;
    const button = document.createElement("button");
    button.hidden = true;
    button.textContent = site.name;
    button.className = "pin";
    button.title = "前往第 " + route[anchor].c + " 回";
    button.addEventListener("click", () => {
      const dest =
        site === R && lastIndex > 0 && route[lastIndex].c > 98
          ? route.findIndex((row) => row.c === 99 && row.p === R)
          : anchor;
      seek(dest);
      setCamera("track");
    });
    pinHost.append(button);
    pins.push({ site, button, anchor });
  }
  const trail = new T.Mesh(
    new T.RingGeometry(3, 4.5, 48),
    new T.MeshBasicMaterial({ color: 0xffdf72, depthTest: false, depthWrite: false, transparent: true }),
  );
  trail.renderOrder = 11;
  trail.rotation.x = -PI / 2;
  world.add(trail);
  const dot = new T.Mesh(
    new T.SphereGeometry(2.7, 12, 10),
    new T.MeshBasicMaterial({ color: 0xe7361a, depthTest: false, fog: false }),
  );
  dot.renderOrder = 12;
  world.add(dot);
  const points = new Map();
  const canvas = renderer.domElement;
  const reset = () => {
    theta = 0;
    pitch = 0;
    zoom = 1;
  };
  const gap = () => {
    const [a, b] = [...points.values()];
    return hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  };
  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    points.set(e.pointerId, e);
  });
  canvas.addEventListener("pointermove", (e) => {
    const last = points.get(e.pointerId);
    if (!last) return;
    const before = points.size === 2 ? gap() : 0;
    points.set(e.pointerId, e);
    if (before) zoom = clamp((zoom * before) / max(gap(), 1), 0.46, 2.65);
    else {
      theta -= (e.clientX - last.clientX) * 0.006;
      pitch = clamp(pitch + (e.clientY - last.clientY) * 0.004, -0.46, 0.91);
    }
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
    canvas.addEventListener(type, (e) => points.delete(e.pointerId));
  canvas.addEventListener("dblclick", reset);
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      zoom = clamp(zoom * Math.exp(e.deltaY * 0.00084), 0.46, 2.65);
    },
    { passive: false },
  );
  const resize = () => {
    width = canvas.clientWidth || innerWidth;
    height = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(min(devicePixelRatio, 1.7, Math.sqrt(2700000 / (width * height))));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
  };
  resize();

  function compose(loc, frame, dt) {
    const { p, footing, n, u, along } = loc;
    const tall = width / height < 0.96,
      map = mode === "sky" && !frame.pending,
      near = mode === "near" && !frame.pending;
    const fly = frame.speed >= 16 && !frame.paused && loc.c > 12 && loc.c < 99;
    let distance,
      angle = 0,
      up = 0;
    const base = p.y ?? ground(p.x, p.z);
    if (map) {
      distance = tall
        ? 475 / Math.min(1, (width / height) * 1.13)
        : 451 / Math.min(1, width / height / 1.33);
      up = tall ? 1.27 : 1.055;
      angle = tall ? -PI / 2 : 0;
      aim.set(tall ? -27 : 3, 0, tall ? 0 : 21);
    } else if (near) {
      aim.copy(footing);
      aim.y += 1.53;
      distance = (loc.c <= 8 ? 11.8 : 14.23) * (tall ? 1.37 : 1);
      angle = -0.12;
      up = 0.31;
    } else if (fly) {
      aim.copy(footing);
      aim.y += 2.5;
      distance = tall ? 89 : 67;
      angle = -0.04;
      up = 0.79;
    } else if (p === F) {
      if (n === 48) {
        aim.set(-13.21, 5.83, -1.16);
        angle = 0.312;
        up = 0.29;
        distance = 31.91;
      } else {
        aim.set(0.18, 6.58, 0.15);
        angle = -0.075;
        distance = 46.34;
        up = 0.223;
      }
    } else if (p === R) {
      aim.set(p.x + (n === 36 ? 3 : 0), 3.85, p.z);
      distance = 39.74;
      up = 0.396;
    } else {
      const flower = p.name === "花果山";
      distance = flower ? 29.3 : p.raised ? 32.3 : p === L ? 54.2 : 38.3;
      up = flower ? 0.263 : p.raised ? 0.224 : 0.325;
      angle = flower ? -0.17 : 0.156 * (((p.i ?? 1) % 3) - 1);
      aim.set(p.x, base + (p.raised ? 3.5 : flower ? 3.75 : 4.37), p.z + 1.3);
      if (along) {
        const blend = sm(0.6, 1, u);
        aim.lerp(footing, 0.12 + 0.88 * blend);
        aim.y += blend * 2.4;
        distance += 14 * sin(PI * blend);
        up += 0.27 * sin(PI * blend);
      }
    }
    if (tall && !near && !map && !fly) {
      distance *= 1.26;
      aim.y -= 1.37;
    }
    let blend = 1 - Math.exp(-dt * (map ? 7 : fly ? 10 : 5.7));
    const changed = p !== selected;
    const cut =
      lastIndex === -1 ||
      frame.jumped ||
      (changed && aim.distanceTo(focus) > 65 && !map && mode === lastMode);
    if (cut) blend = 1;
    if (changed || lastMode !== mode) shadow = null;
    selected = p;
    lastMode = mode;
    focus.lerp(aim, blend);
    dist += (distance * zoom - dist) * blend;
    elev += (clamp(up + pitch, 0.12, 1.53) - elev) * blend;
    az += (angle + theta - az) * blend;
    eye
      .set(sin(az) * cos(elev), sin(elev), cos(az) * cos(elev))
      .multiplyScalar(dist)
      .add(focus);
    eye.y = max(eye.y, ground(eye.x, eye.z) + 1.1);
    camera.position.copy(eye);
    camera.lookAt(focus);
    camera.updateMatrixWorld();
    sky.position.copy(camera.position);
    camera.far = max(740, dist * 2.6);
    camera.near = max(0.078, dist * 0.0021);
    composeWithPanel(camera, width, height, frame.pending);
    camera.updateProjectionMatrix();
    sky.scale.setScalar(max(1, dist * 0.0031));
    scene.fog.near = max(15, dist * 0.71);
    scene.fog.far = max(91, dist * 1.55 + 56);
    waterMaterial.uniforms.fogScale.value = scene.fog.near;
    waterMaterial.uniforms.fogEnd.value = scene.fog.far;
    wet += ((p === F && rain.visible && !map ? 0.93 : 0) - wet) * 0.11;
    scene.fog.color.copy(col(0xffe4c0)).lerp(col(0xa6c6ca), wet);
    sky.material.uniforms.wet.value = wet;
    sun.color.copy(col(0xffdfa6)).lerp(col(0xc4e4f7), wet);
    sun.intensity = 2.94 - wet;
    const span = dist > 122 ? 248 : fly ? 63 : 36;
    const cx = span === 248 ? 0 : Math.round(focus.x / 15) * 15,
      cz = span === 248 ? 0 : Math.round(focus.z / 15) * 15;
    const key = cx + "-" + cz + "-" + span;
    if (key !== shadow || (time - lastShadow > 0.16 && !frame.paused && !map)) {
      sun.position.set(cx - 0.92 * span, span * 1.56 + 14, cz + 0.57 * span);
      sun.target.position.set(cx, 0, cz);
      Object.assign(sun.shadow.camera, {
        left: -span,
        right: span,
        top: span,
        bottom: -span,
        near: 0.2,
        far: span * 4.45,
      });
      sun.shadow.camera.updateProjectionMatrix();
      renderer.shadowMap.needsUpdate = true;
      lastShadow = time;
      shadow = key;
    }
    for (const a of sites) {
      const delta = hypot(a.x - eye.x, a.z - eye.z),
        off = hypot(a.x - focus.x, a.z - focus.z);
      a.group.visible = off < max(110, dist * 1.59) && !(delta < 19 && a !== p && eye.y < 28);
      if (a.detail) a.detail.visible = a.group.visible && off < 65 && dist < 130;
    }
    for (const region of terrains) {
      const b = region.geometry.boundingSphere.center;
      region.visible = hypot(b.x - focus.x, b.z - focus.z) < max(140, dist * 1.66);
    }
    overviewPath.visible = returnPath.visible = map || fly || dist > 110;
    overviewPath.material.opacity = fly ? 0.58 : 0.94;
    returnPath.material.opacity = loc.c >= 98 ? 1 : 0.35;
    party.visible = !map;
    dot.visible = trail.visible = map || fly;
    trail.position.copy(footing);
    dot.position.copy(footing);
    trail.scale.setScalar((map ? 1.77 : 0.64) * (1 + sin(time * 2.7) * 0.21));
    dot.scale.setScalar(map ? 1.7 : 0.39);
    for (const { site, button } of pins) {
      if (!map) {
        button.hidden = true;
        continue;
      }
      let active = site === p;
      const priority =
        active || site === F || site === R || site === L || site.i === 0 || site.name === "花果山";
      const sparse = tall ? 6 : width < 1120 ? 4 : 3;
      button.hidden = !priority && (site.i == null || site.i % sparse !== 0);
      if (button.hidden) continue;
      screen.set(site.x, (site.y ?? 0) + 6, site.z).project(camera);
      const x = (0.5 + screen.x * 0.5) * width,
        y = (0.5 - screen.y * 0.5) * height;
      button.hidden = screen.z > 1 || x < 27 || x > width - 27 || y < 74 || y > height - 110;
      button.style.transform = "translate(" + x + "px," + y + "px) translate(-50%,-130%)";
      button.classList.toggle("here", active);
    }
  }
  return {
    mode(value) {
      mode = value;
      reset();
    },
    draw(frame, dt) {
      if (width !== canvas.clientWidth || height !== canvas.clientHeight) resize();
      time += dt;
      const loc = locate(frame.position);
      encounter(loc, frame, time);
      field(frame, loc.footing, time, loc.c < 9 ? 2.96 : 4.02);
      animateEffects({ time, p: loc.p, n: loc.n, state: frame.state });
      compose(loc, frame, dt);
      renderer.render(scene, camera);
      lastIndex = frame.index;
    },
  };
}
