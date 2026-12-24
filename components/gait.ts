import { Vector3 as V, Quaternion as Q, MathUtils } from "three";

// Units in the glTF files are decimetres. Local +Z is the direction of travel.
export const floor = -10.05;
const axis = new V(0, 1, 0);
export const yaw = (a: number) => new Q().setFromAxisAngle(axis, a);
export const smooth = (a: number, b: number, t: number) =>
  MathUtils.smoothstep(t, a, b);
const { sin, cos, PI } = Math;
const mix = MathUtils.lerp;
export const sides = [-1, 1] as const;
export type Side = (typeof sides)[number];
const turn = (p: V, a: number) => p.applyAxisAngle(axis, a);
export const ankle = (s: Side, pose: number) =>
  new V(0.047 + s * (0.403 - 0.62 * pose), -8.49, -0.192 - 0.63 * s);
export const knee = (s: Side) => new V(0.425 * s, -4.21, 0.06 - 0.29 * s);
export const hip = (s: Side) => new V(0.73 * s, 0.02, -0.09);
export const walkSeconds = 2.24;
const cadence = 0.445;

// Interpolate the centre of mass through double-support positions. Clamped
// endpoint speeds keep the first weight change and last recovery unhurried.
function travel(points: V[], t: number) {
  const i = Math.min(3, Math.floor(t)),
    f = t - i;
  const a = points[i],
    b = points[i + 1];
  const va = i
    ? b
        .clone()
        .sub(points[i - 1])
        .multiplyScalar(0.5)
    : new V();
  const vb = i < 3 ? points[i + 2].clone().sub(a).multiplyScalar(0.5) : new V();
  return a
    .clone()
    .lerp(b, f * f * (3 - 2 * f))
    .addScaledVector(va, f * (1 - f) ** 2)
    .addScaledVector(vb, -f * f * (1 - f));
}

interface Step {
  position: V;
  angle: number;
}
export interface Foot {
  position: V;
  pitch: number;
  angle: number;
  clearance: number;
}
export type WalkFrame = {
  position: V;
  heading: number;
  feet: Foot[];
  swing: number;
  transfer: number;
  lead: number;
  drive: number;
  step: number;
  lean: number;
};
export function rest(pose: number, heading: number): WalkFrame {
  return {
    position: new V(),
    heading,
    feet: sides.map((s) => ({
      position: ankle(s, pose),
      angle: 0,
      pitch: 0,
      clearance: 0,
    })),
    swing: 0,
    transfer: 0,
    lead: 0,
    drive: 0,
    step: 0,
    lean: 0,
  };
}

// Each shoe has three fixed footprints. Only one foot can leave the ground
// during a step. Project a heel strike and a toe-off around the shoe contacts.
function footAt(
  prints: Step[],
  s: Side,
  order: number,
  t: number,
  origin: V,
  heading: number,
): Foot {
  const first = s === order ? 0 : 1;
  const i = t >= first + 2 ? 1 : 0;
  const a = prints[i],
    b = prints[i + 1];
  const u = MathUtils.clamp((t - first - 2 * i - 0.045) / 0.935, 0, 1);
  const last = s !== order && i === 1;
  const flight = sin(PI * u) ** 2;
  const angle = mix(a.angle, b.angle, smooth(0.015, 0.88, u));
  const pos = a.position.clone().lerp(b.position, smooth(0.09, 0.93, u));
  const pitch =
    (0.207 * sin(PI * smooth(0, 0.76, u)) -
      0.092 * sin(PI * smooth(0.65, 1, u))) *
    (last ? 0.66 : 1);
  const clearance = (last ? 0.235 : 0.315) * flight;
  const pivot = pitch > 0 ? 1.8 : -0.15;
  const height = -8.49 - floor;
  const dz = pivot * (1 - cos(pitch)) + height * sin(pitch);
  pos.add(
    turn(
      new V(
        s * 0.24 * flight,
        clearance + height * (cos(pitch) - 1) + pivot * sin(pitch),
        dz,
      ),
      angle,
    ),
  );
  turn(pos.sub(origin), -heading);
  return { position: pos, angle: angle - heading, pitch, clearance };
}

export function planWalk(
  pose: number,
  from: number,
  to: number,
  direction: number,
  length = 1,
) {
  const order = -direction;
  const course = -direction * 1.12;
  const track = (lateral: number, forward: number) =>
    turn(new V(lateral, -8.49, forward * length), course);
  const destination = turn(new V(0, 0, 11.3 * length), course);
  const prints = sides.map((s) => [
    { position: turn(ankle(s, pose), from), angle: from },
    {
      position: track(s * 0.49, s === order ? 3.28 : 7.3),
      angle: course + (s === order ? 0.14 : 0) * direction,
    },
    { position: turn(ankle(s, pose), to).add(destination), angle: to },
  ]);
  const middle = (a: V, b: V) => a.clone().lerp(b, 0.5).setY(0);
  const [lead, follow] =
    order === 1 ? [prints[1], prints[0]] : [prints[0], prints[1]];
  const path = [
    new V(),
    middle(follow[0].position, lead[1].position),
    middle(prints[1][1].position, prints[0][1].position),
    middle(follow[1].position, lead[2].position),
    destination,
  ];
  // The eyes initiate a turn. The shoulders follow, then the supporting hip.
  const angle = (t: number) =>
    mix(from, course, smooth(-0.06, 1.28, t)) +
    (to - course) * smooth(2.21, 4.04, t);
  function sample(seconds: number): WalkFrame {
    const raw = (seconds - 0.145) / cadence;
    const t = MathUtils.clamp(raw, 0, 4);
    const heading = angle(raw);
    const drive = smooth(-0.31, 0.66, raw) * (1 - smooth(3.03, 4.35, raw));
    const transfer = -order * sin(PI * t) * drive;
    const swing = -order * cos(PI * (t - 0.065)) * drive;
    const position = travel(path, t).add(
      turn(new V(transfer * 0.14, 0, 0), heading),
    );
    const feet = prints.map((f, i) =>
      footAt(f, sides[i], order, t, position, heading),
    );
    return {
      position,
      heading,
      feet,
      drive,
      swing,
      transfer,
      step: t,
      lead: angle(raw + 0.42) - heading,
      lean:
        drive * 0.033 +
        0.024 * sin(PI * smooth(-0.25, 0.8, raw)) -
        0.022 * sin(PI * smooth(3, 4.45, raw)),
    };
  }
  return { sample, destination };
}

export type Walk = ReturnType<typeof planWalk>;
