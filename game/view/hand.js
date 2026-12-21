import { Batch, F, gold, group } from "./world.js";
import { skin, fan, ruby, dark, brown } from "./travellers.js";
const princess = group(F.group),
  handle = group(princess);
function fanLady() {
  let b = new Batch(),
    green = 0x13685a,
    ivory = 0xffecc9;
  b.cyl(0, 0.617, 0, 0.576, 1.24, 0x0c504b, 0.48, 14);
  b.cyl(0, 0.089, 0, 0.606, 0.139, 0xe6af4d, 0.96, 14);
  b.cyl(0, 0.29, 0, 0.53, 0.195, 0x448974, 0.92, 14);
  b.cyl(0, 1.022, 0, 0.325, 0.586, ivory, 0.93, 12);
  b.sphere(0, 1.258, 0, 0.351, 0.41, 0.282, green);
  for (let i of [-1, 1]) {
    b.beam([i * 0.26, 1.41, 0.05], [i * 0.55, 1.15, 0.294], 0.138, green, 1.64);
    b.beam([i * 0.55, 1.15, 0.288], [i * 0.482, 1.258, 0.542], 0.184, ivory, 0.53);
    b.sphere(i * 0.475, 1.252, 0.522, 0.095, 0.108, 0.106, skin);
    b.sphere(i * 0.251, 1.762, 0.018, 0.068, 0.138, 0.065, gold);
    b.beam([i * 0.197, 1.56, 0.177], [-i * 0.226, 1.076, 0.226], 0.048, ivory, 0.84);
    b.beam([i * 0.066, 1.06, 0.323], [i * 0.364, 0.264, 0.37], 0.068, ruby, 0.72);
  }
  b.cyl(0, 1.057, 0, 0.337, 0.139, 0xc4341d, 0.97, 12);
  b.rock(0, 1.075, 0.351, 0.1, 0.088, 0.04, gold);
  b.sphere(0, 1.879, -0.057, 0.341, 0.399, 0.32, dark);
  b.sphere(0, 1.81, 0.095, 0.256, 0.291, 0.258, 0xeebd89);
  b.sphere(0, 2.169, -0.062, 0.273, 0.248, 0.245, dark);
  b.beam([-0.515, 2.161, -0.051], [0.523, 2.358, -0.056], 0.034, gold, 1);
  for (let i of [-1, 1]) {
    b.sphere(i * 0.211, 2.114, 0.12, 0.14, 0.137, 0.142, 0x201826);
    b.sphere(i * 0.111, 1.856, 0.318, 0.033, 0.043, 0.023, dark);
    b.rock(i * 0.105, 1.868, 0.341, 0.009, 0.009, 0.006, ivory);
    b.beam([i * 0.165, 1.935, 0.291], [i * 0.072, 1.943, 0.332], 0.012, brown, 0.82, 6);
    b.beam([0, 1.728, 0.35], [i * 0.062, 1.739, 0.332], 0.011, 0x9f3527, 0.7, 6);
    b.sphere(i * 0.155, 1.78, 0.297, 0.034, 0.015, 0.015, 0xdc885e);

    b.rock(0.376 * i, 2.265, 0.041, 0.148, 0.17, 0.11, 0xc62828);
    b.beam([0.364 * i, 2.253, 0.014], [0.364 * i, 1.941, 0.031], 0.015, gold);
    b.sphere(0.364 * i, 1.955, 0.025, 0.043, 0.057, 0.05, gold);
  }
  b.mesh(princess);
  handle.position.set(-0.456, 1.21, 0.595);
  handle.rotation.z = 0.51;
  handle.scale.setScalar(0.94);
  handle.add(fan.children[0].clone());

  princess.scale.setScalar(1.18);
  princess.visible = false;
}
export { fanLady, princess, handle };
