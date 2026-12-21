import { intervention, composeWithPanel } from "./intervention.js";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// A small reusable map for stories without bespoke assets. Each scene is a modeled port,
// each passage an arc of the same route. Authors supply only scene.model and mapState().
export function islands({ book, adapter, seek, setCamera }) {
  const canvas = document.getElementById("view"),
    scene = new T.Scene(),
    camera = new T.PerspectiveCamera(43, 1, 0.1, 1300);
  const field = intervention(scene);
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  const V = T.Vector3,
    { PI, sin, cos, min, max } = Math;
  let seed = 189;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const group = (parent) => {
    const g = new T.Group();
    parent.add(g);
    return g;
  };
  const clamp = (n, lo = 0, hi = 1) => min(hi, max(lo, n));
  const smooth = (u) => u * u * (3 - 2 * u);
  scene.background = new T.Color(0xa9dbd7);
  scene.fog = new T.FogExp2(0x7bbec1, 0.0064);
  scene.add(new T.HemisphereLight(0xfff4e2, 0x8499be, 1.83));
  const sun = new T.DirectionalLight(0xffcf85, 2.61);
  sun.position.set(-45, 52, 19);
  scene.add(sun);
  const sky = new T.Mesh(
    new T.SphereGeometry(660, 40, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        "varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 ray;
      void main(){
        vec3 d=normalize(ray);
        vec3 c=mix(vec3(1.,.63,.3),vec3(.12,.45,.6),smoothstep(-.09,.16,d.y));
        c=mix(c,vec3(.006,.036,.121),smoothstep(.09,.58,d.y));
        float sun=length(d-normalize(vec3(-.35,.145,-1.)));
        c+=vec3(1.,.6,.11)*(.24*exp(-9.*sun)+1.-smoothstep(.048,.05,sun));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  scene.add(sky);
  const sea = new T.Mesh(
    new T.PlaneGeometry(1000, 1000).rotateX(-PI / 2),
    new T.ShaderMaterial({
      uniforms: { t: { value: 0 } },
      vertexShader:
        "varying vec3 wp;void main(){wp=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `uniform float t;varying vec3 wp;
      void main(){
        float d=length(wp-cameraPosition);
        float h=sin(wp.z*6.+t*1.41+sin(wp.x*1.39+t*.6)*.95);
        float w=sin(wp.x*.91+wp.z*1.34+t*.65);
        vec3 c=mix(vec3(.023,.127,.205),vec3(.034,.53,.526),.43+.2*sin(wp.x*.15+wp.z*.34)+.25*w);
        c+=.015*h;
        c+=vec3(.33,.58,.42)*smoothstep(1.72,2.,h+w);
        c=mix(c,vec3(.47,.735,.7),smoothstep(37.,166.,d));
        c+=vec3(1.,.55,.25)*smoothstep(.972,1.,dot(normalize(wp-cameraPosition),normalize(vec3(-.35,-.2,-1.))))*max(0.,h+w*.55);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  sea.frustumCulled = false;
  scene.add(sea);
  function batch(parent) {
    const geometries = [];
    function add(geometry, color, x, y, z, sx = 1, sy = 1, sz = 1, rz = 0) {
      let geo = geometry.index ? geometry.toNonIndexed() : geometry;
      geo.deleteAttribute("uv");
      geo.scale(sx, sy, sz);
      geo.rotateZ(rz);
      geo.translate(x, y, z);
      geo.computeVertexNormals();
      const rgb = new T.Color(color);
      const n = geo.attributes.position.count,
        colors = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) rgb.toArray(colors, i * 3);
      geo.setAttribute("color", new T.BufferAttribute(colors, 3));
      geometries.push(geo);
    }
    const box = (c, x, y, z, w, h, d, rz) => add(new T.BoxGeometry(), c, x, y, z, w, h, d, rz);
    const cone = (c, x, y, z, w, h, top = 0, n = 7) =>
      add(new T.CylinderGeometry(top, 1, 1, n), c, x, y, z, w, h, w);
    const rock = (c, x, y, z, w, h, d) => add(new T.DodecahedronGeometry(), c, x, y, z, w, h, d);
    function finish() {
      const geo = mergeGeometries(geometries);
      const mesh = new T.Mesh(
        geo,
        new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.84 }),
      );
      parent.add(mesh);
      return mesh;
    }
    return { box, cone, rock, finish };
  }
  const ports = book.scenes.map((s, i) => {
    const a = (i / (book.scenes.length - 1 || 1)) * PI * 1.36 + 0.52;
    const x = sin(a) * 32,
      z = cos(a) * 31,
      y = 0;
    const island = group(scene);
    island.position.set(x, y, z);
    const { box, cone, rock, finish } = batch(island);
    const model = s.model;
    cone(0x7c6458, 0, 0.4, 0, 8, 2.9, 0.89, 13);
    cone(0x73a56c, 0, 1.8, 0, 7.26, 0.6, 0.89, 13);
    for (let j = 0; j < 37; j++) {
      const q = j * 2.41,
        r = 6 + rand() * 2.2,
        size = 0.75 + rand() * 2.2;
      rock(
        j % 2 ? 0x507278 : 0x365160,
        sin(q) * r,
        0.3,
        cos(q) * r,
        size,
        0.6 + rand() * 2.28,
        size * 0.83,
      );
    }
    for (let j = 0; j < (model === "forest" ? 38 : 16); j++) {
      const q = rand() * 5.1 + 0.57,
        d = rand() * 2.6 + 3.1,
        u = sin(q) * d,
        v = cos(q) * d,
        h = 1.7 + rand() * 3.54;
      box(0x683e30, u, 2.72, v, 0.21, 1.5, 0.21);
      for (let k = 0; k < 3; k++)
        cone(
          [0x124844, 0x1b6751, 0x66a054][k],
          u,
          2.8 + h * (0.25 + k * 0.221),
          v,
          h * (0.32 - 0.06 * k),
          h * 0.6,
        );
    }
    for (let j = 0; j < 18; j++) box(0xb27f4a, 0, 2.05, 4.7 + 0.39 * j, 2.42, 0.23, 0.37);
    for (const side of [-1, 1])
      for (let j = 0; j < 4; j++) {
        box(0x654638, side * 1.18, 1.18, 5 + j * 1.89, 0.21, 3.12, 0.21);
        box(0xf6cf76, side * 1.18, 2.66, 5 + j * 1.89, 0.237, 0.184, 0.237);
      }
    let light;
    if (model === "arch") {
      for (const side of [-1, 1]) {
        box(0x912f1c, side * 2, 5, 0, 0.7, 6, 0.7);
        box(0xe6ba72, side * 2, 3.3, 0, 0.78, 0.66, 0.78);
        box(0x1c3436, side * 1.97, 8.18, 0, 4.25, 0.41, 1.76, side * 0.1);
      }
      box(0xaf4725, 0, 7.42, 0, 7.14, 0.39, 0.52);
    } else if (model === "beacon") {
      for (let j = 0; j < 6; j++)
        cone(j % 2 ? 0x913522 : 0xffe8b9, 0, 3 + j * 1.71, 0, 2.3 - j * 0.18, 1.8, 0.934, 12);
      cone(0x293d51, 0, 12.45, 0, 1.87, 0.37, 1, 12);
      cone(0x922c24, 0, 14.92, 0, 1.75, 2, 0, 12);
      light = new T.Mesh(
        new T.CylinderGeometry(1.04, 1.04, 1.36, 12),
        new T.MeshBasicMaterial({ color: 0x374d56 }),
      );
      light.position.set(0, 13.28, 0);
      island.add(light);
    } else if (model === "cliffs" || model === "spire") {
      for (let j = 0; j < 5; j++) {
        const h = 3 + (j % 3 === 0 ? 8 : 4) * rand() + 4;
        cone(
          j % 2 ? 0x425b6c : 0x638486,
          Math.sin(j * 5) * 2.56,
          2 + h * 0.5,
          Math.cos(j * 5) * 1.8,
          1.72,
          h,
          model === "cliffs" ? 0.72 : 0.03,
        );
      }
    } else {
      for (const side of [-1, 0, 1]) {
        const h = side === 0 ? 4.2 : 2.84;
        box(0xffc690, side * 3.15, 2 + h / 2, 0, 2.9, h, 3.35);
        cone(0x913718, side * 3.15, 2 + h + 0.8, 0, 2.93, 2.12, 0.07, 4);
        box(0x331c18, side * 3.15, 3.1, 1.72, 0.81, 2, 0.11);
        for (const k of [-1, 1]) box(0xffab39, side * 3.15 + k, 3.6, 1.72, 0.53, 0.9, 0.13);
      }
    }
    finish();
    const pin = document.createElement("button");
    pin.hidden = true;
    pin.textContent = s.place;
    pin.className = "pin";
    const idx = book.events.findIndex((e) => e.s === i);
    pin.onclick = () => {
      seek(idx);
      setCamera("track");
    };
    document.querySelector("#pins").append(pin);
    return { point: new V(x, 0, z + 11.85), idx, pin, light };
  });
  const path = new T.CatmullRomCurve3(ports.map((p) => p.point));
  const route = new T.Line(
    new T.BufferGeometry().setFromPoints(path.getPoints(150)),
    new T.LineDashedMaterial({
      color: 0xffdc79,
      dashSize: 0.83,
      gapSize: 0.42,
      depthTest: false,
      fog: false,
    }),
  );
  route.position.y = 0.2;
  route.computeLineDistances();
  scene.add(route);
  const ship = group(scene),
    b = batch(ship);
  b.box(0x662c1b, 0, 0.33, 0, 1.8, 0.81, 3.55);
  b.box(0xe0a551, 0, 0.81, 0, 1.89, 0.21, 3.62);
  b.box(0x592d1a, 0, 3, 0, 0.13, 5.8, 0.13);
  b.box(0xf1421c, 0, 5.74, 0, 1.7, 0.53, 0.071);
  for (let i = 0; i < 8; i++) {
    b.box(0xffe4a6, 0, 2.13 + i * 0.4, -0.22 * sin(i * 0.44), 2.83 - i * 0.15, 0.42, 0.12);
    b.box(0xac643a, 0, 2 + i * 0.4, -0.22 * sin(i * 0.44), 2.91 - i * 0.15, 0.053, 0.15);
  }
  for (const i of [-1, 1]) {
    b.box(0x98462c, i * 0.85, 0.94, 0, 0.17, 0.34, 3.8);
    b.rock(i > 0 ? 0xc53c28 : 0x355c83, i * 0.48, 1.24, 1.28, 0.32, 0.45, 0.35);
    b.rock(0xe9b772, i * 0.48, 1.73, 1.28, 0.27, 0.28, 0.24);
    b.cone(0xe2a452, i * 0.48, 1.97, 1.28, 0.5, 0.31);
  }
  b.finish();
  const lamp = new T.PointLight(0xff711f, 9, 4);
  lamp.position.set(0, 1.7, 1.5);
  ship.add(lamp);
  lamp.add(new T.Mesh(new T.OctahedronGeometry(0.21), new T.MeshBasicMaterial({ color: 0xffae3d })));
  let mode = "track",
    angle = 0,
    height = 0.34,
    zoom = 1,
    drag = null,
    t = 0;
  const focus = new V(),
    projected = new V();
  const resize = () => {
    renderer.setPixelRatio(min(devicePixelRatio, 1.8));
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  addEventListener("resize", resize);
  resize();
  function reset() {
    angle = 0;
    height = 0.34;
    zoom = 1;
  }
  canvas.ondblclick = reset;
  canvas.onpointerdown = (e) => {
    drag = e;
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (drag) {
      angle -= (e.clientX - drag.clientX) * 0.006;
      height = clamp(height + (e.clientY - drag.clientY) * 0.006, 0.08, 1.39);
      drag = e;
    }
  };
  canvas.onpointerup = canvas.onpointercancel = () => (drag = null);
  canvas.onwheel = (e) => {
    e.preventDefault();
    zoom = clamp(zoom * Math.exp(e.deltaY * 0.001), 0.53, 2.7);
  };
  return {
    mode(value) {
      mode = value;
      reset();
    },
    draw(frame, dt) {
      t += dt;
      sea.material.uniforms.t.value = t;
      const i = book.events[frame.index].s,
        port = ports[i];
      const f = clamp(
        (frame.position - port.idx) / ((ports[i + 1]?.idx ?? book.events.length) - port.idx),
      );
      const transit = i === ports.length - 1 ? 0 : smooth(clamp((f - 0.57) / 0.43));
      const u = (i + transit) / (ports.length - 1 || 1),
        all = mode === "sky" && !frame.pending,
        close = mode === "near" && !frame.pending;
      ship.position.copy(path.getPoint(u));
      ship.position.y += 0.08 * sin(t * 2);
      const tangent = path.getTangent(u);
      ship.rotation.set(0.04 * sin(1.5 * t), Math.atan2(tangent.x, tangent.z) + PI, 0.05 * sin(2 * t));
      const { lit, carrying } = adapter.mapState(frame.state);
      lamp.visible = !!carrying;
      route.visible = all;
      for (const p of ports) if (p.light) p.light.material.color.set(lit ? 0xffec76 : 0x2f4859);
      const tall = camera.aspect < 1;
      const distance =
        (all ? 125 / min(1, camera.aspect) : close ? 17 : 31) * (tall && !all ? 1.24 : 1) * zoom;
      const elevation = clamp((all ? 0.88 : 0) + height, 0.12, 1.48);
      if (all) focus.set(0, 0, 8);
      else focus.copy(ship.position).add(new V(0, close ? 2 : 3.31, close ? -1 : -6.6));
      camera.position
        .set(sin(angle) * cos(elevation), sin(elevation), cos(angle) * cos(elevation))
        .multiplyScalar(distance)
        .add(focus);
      camera.lookAt(focus);
      sky.position.copy(camera.position);
      scene.fog.density = all ? 0.002 : 0.006;
      field(frame, ship.position, t, 3.19);
      composeWithPanel(camera, innerWidth, innerHeight, frame.pending);
      renderer.render(scene, camera);
      for (const p of ports) {
        p.pin.hidden = !all;
        if (all) {
          projected
            .copy(p.point)
            .add(new V(0, 6, -9))
            .project(camera);
          p.pin.style.transform =
            "translate(" +
            ((projected.x + 1) * innerWidth) / 2 +
            "px," +
            ((1 - projected.y) * innerHeight) / 2 +
            "px) translate(-50%,-100%)";
          p.pin.classList.toggle("here", p === port);
        }
      }
    },
  };
}
