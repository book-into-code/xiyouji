import * as T from "three";

// A time fault is a 3D orbit around the cast, with a short outward ripple after a decision.
// Its state is driven by the pending event, independent of the story or terrain implementation.
export function intervention(scene) {
  const effects = new T.Group();
  scene.add(effects);
  const glimmer = new T.MeshBasicMaterial({
    color: 0xff9150,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const core = new T.MeshBasicMaterial({
    color: 0xffe7ac,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const band = new T.Mesh(new T.RingGeometry(0.977, 1, 96), glimmer);
  band.rotation.x = -Math.PI / 2;
  effects.add(band);
  const rim = new T.Mesh(new T.RingGeometry(0.86, 0.874, 96), core);
  rim.rotation.x = -Math.PI / 2;
  effects.add(rim);
  const shards = [];
  const shape = new T.OctahedronGeometry(0.05);
  for (let i = 0; i < 12; i++) {
    const q = (i * Math.PI) / 6;
    const gem = new T.Mesh(shape, i % 2 === 0 ? glimmer : core);
    effects.add(gem);
    shards.push(gem);
    gem.position.set(Math.cos(q), 0, Math.sin(q));
    const ray = new T.Mesh(new T.TorusGeometry(1.03, 0.0085, 5, 18, 0.34), i % 3 === 0 ? core : glimmer);
    ray.rotation.set(-Math.PI / 2, 0, q);
    ray.position.y = (i % 3) * 0.054;
    effects.add(ray);
  }
  const light = new T.PointLight(0xff743b, 0, 12);
  effects.add(light);
  light.position.y = 0.61;

  return (frame, target, time, radius = 4) => {
    const warning = frame.warning ?? 0,
      pulse = frame.pulse;
    effects.visible = !!(warning || pulse);
    if (!effects.visible) return;
    const age = pulse?.age ?? 0;
    glimmer.color.set(pulse?.guard ? 0x52fff3 : 0xff4b1f);
    light.color.copy(glimmer.color);
    glimmer.opacity = (pulse ? 1 - age : warning) * 0.97;
    core.opacity = glimmer.opacity;
    light.intensity = glimmer.opacity * 22;
    effects.position.copy(target);
    effects.position.y += 0.27;
    const spread = pulse?.guard ? 1.25 - age : 0.76 + age * 1.11;
    effects.scale.setScalar(radius * (pulse ? spread : 1.24 - warning * 0.23));
    effects.rotation.y = time * 0.96;
    const tilt = frame.pending ? 0.17 : 0;
    rim.rotation.x = -Math.PI / 2 + tilt * Math.sin(time * 3);
    for (const [i, g] of shards.entries()) {
      g.scale.y = 1.45 + 0.93 * Math.sin(i * 2 + time * 4);
      g.position.y = 0.08 + (Math.sin(time * 2.76 + i) + 1) * 0.12 + age * 0.62;
      g.rotation.y = i + time * 3;
    }
  };
}

// Move the subject out from behind the intervention controls without changing the lens.
export function composeWithPanel(camera, width, height, pending) {
  const mobile = width < 750;
  if (pending) {
    camera.setViewOffset(
      width,
      height,
      mobile ? 0 : -Math.min(155, width * 0.15),
      mobile ? Math.round(height * 0.15) : 0,
      width,
      height,
    );
  } else if (camera.view?.enabled) camera.clearViewOffset();
}
