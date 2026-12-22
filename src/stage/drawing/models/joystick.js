// The joystick, and the slack cable it drags around the desk.

const AT = { x: -0.128, z: 0.505, turn: 0.27 };
const BASE = 0.142; // width and depth: about a quarter of the console, like the real ones
const CABLE = 0.0036; // radius

/**
 * Where the cable lies, from the joystick to behind the console: a lazy loop that
 * climbs over itself once, then a wandering run along the console's side.
 */
const LAY = [
  [-0.148, 0.0105, 0.433],
  [-0.158, 0.0065, 0.402],
  [-0.2, CABLE, 0.374],
  [-0.3, CABLE, 0.363],
  [-0.39, CABLE, 0.384],
  [-0.441, CABLE, 0.437],
  [-0.428, CABLE, 0.501],
  [-0.369, CABLE, 0.516],
  [-0.336, CABLE, 0.464],
  [-0.346, 0.0062, 0.404],
  [-0.357, CABLE * 3.05, 0.371],
  [-0.374, 0.0066, 0.336],
  [-0.398, CABLE, 0.282],
  [-0.387, CABLE, 0.218],
  [-0.348, CABLE, 0.158],
  [-0.343, CABLE, 0.09],
  [-0.356, CABLE, 0.034],
  [-0.322, CABLE, -0.018],
  [-0.24, 0.006, -0.03],
];

export function buildJoystick({ T, RB, add, body, contact, std }) {
  const object = new T.Group();
  const joystick = new T.Group();
  joystick.position.set(AT.x, 0, AT.z);
  joystick.rotation.y = AT.turn;
  object.add(joystick);

  const matte = std({ color: 0x0d0d10, roughness: 0.82 }),
    rubber = std({ color: 0x0b0b0d, roughness: 0.55 }),
    line = std({ color: 0xb8492a, roughness: 0.6 });

  // base, with four feet, a raised top and the ring printed round the stick
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) add(new T.CylinderGeometry(0.008, 0.009, 0.004, 20), rubber, x * 0.052, 0.002, z * 0.052, joystick);
  }
  add(RB(BASE, 0.04, BASE, 0.011, 5), body, 0, 0.0235, 0, joystick);
  add(RB(BASE * 0.86, 0.006, BASE * 0.86, 0.0028, 4), body, 0, 0.0442, 0, joystick);
  const ring = add(new T.RingGeometry(0.0385, 0.0402, 72), line, 0.004, 0.0475, 0.004, joystick, false);
  ring.rotation.x = -Math.PI / 2;

  // fire button in its collar
  const button = new T.Group();
  button.position.set(-0.044, 0.0472, -0.044);
  joystick.add(button);
  add(new T.CylinderGeometry(0.0155, 0.0165, 0.003, 40), matte, 0, 0.0015, 0, button);
  const red = std({ color: 0xc8331d, roughness: 0.38, emissive: 0x3a0800, emissiveIntensity: 0.35 });
  add(new T.CylinderGeometry(0.0118, 0.0124, 0.008, 40), red, 0, 0.0055, 0, button);
  add(new T.SphereGeometry(0.0118, 40, 10, 0, Math.PI * 2, 0, Math.PI / 2), red, 0, 0.0094, 0, button).scale.y = 0.22;

  // rubber boot in folds, then the stick, left leaning by whoever played last
  const folds = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    folds.push(new T.Vector2(0.031 * Math.pow(1 - t, 1.25) + 0.0098 + 0.0014 * Math.sin(t * 27) * (1 - t * 0.6), t * 0.036));
  }
  add(new T.LatheGeometry(folds, 56), matte, 0.004, 0.047, 0.004, joystick);
  const stick = new T.Group();
  stick.position.set(0.004, 0.07, 0.004);
  stick.rotation.set(0.05, 0, -0.13);
  joystick.add(stick);
  const grip = [[0.0082, 0], [0.0078, 0.03], [0.0084, 0.062], [0.0098, 0.084], [0.0102, 0.094], [0.0092, 0.101], [0.0055, 0.1048], [0, 0.106]];
  add(new T.LatheGeometry(grip.map(([r, y]) => new T.Vector2(r, y)), 40), std({ color: 0x0c0c0e, roughness: 0.42 }), 0, 0, 0, stick);

  // ribbed sleeve that keeps the cable from breaking where it leaves the base
  for (let i = 0; i < 6; i++) {
    const rib = add(new T.CylinderGeometry(0.0066 - i * 0.0004, 0.0066 - i * 0.0004, 0.0022, 24), rubber, 0, 0.0125 - i * 0.0004, -BASE / 2 - 0.0012 - i * 0.0031, joystick);
    rib.rotation.x = Math.PI / 2;
  }

  const lay = new T.CatmullRomCurve3(LAY.map((point) => new T.Vector3(...point)), false, 'centripetal');
  add(new T.TubeGeometry(lay, 320, CABLE, 14, false), rubber, 0, 0, 0, object);

  contact(object, AT.x, AT.z, BASE * 1.55, BASE * 1.55, AT.turn, 0.75);
  return object;
}
