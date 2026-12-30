import gsap from "gsap";
import * as T from "three";
import { looks, wrap } from "./catalog";
import {
  planTurn,
  planWalk,
  rest,
  smooth,
  smoother,
  walkSeconds,
  type Turn,
  type Walk,
  type WalkMode,
} from "./gait";
import type { makeRig } from "./rig";

export type Rig = ReturnType<typeof makeRig>;

export const rad = 2 * Math.tan((11 * Math.PI) / 180);
export const files = ["form", ...looks.map((l) => l.id)].map(
  (id) => "/models/" + id + ".glb",
);
export const poise = [0.24, 0.05, -0.165, -0.54, 0.15];

export const SHADOW_PLANES = [
  { id: "wide", x: 0, w: 8.2, h: 1.03, opacity: 0.91, dy: 0 },
  { id: "core", x: 0, w: 4.4, h: 0.42, opacity: 0.78, dy: 0 },
  { id: "left", x: -0.43, w: 1.64, h: 0.2, opacity: 0.99, dy: -0.13 },
  { id: "right", x: 0.5, w: 1.6, h: 0.18, opacity: 0.84, dy: 0 },
] as const;

export type Crossing = {
  walk: Walk;
  start: T.Vector3;
  mode: WalkMode;
};

export type MotionState = {
  slot: number;
  angle: number;
  pitch: number;
  turn: number;
  zoom: number;
  y: number;
  height: number;
  shift: number;
  solo: number;
  seconds: number;
  turnTime: number;
  gesture: number;
  finish: number;
  panDir: number;
  breathTime: number;
};

export const mix = T.MathUtils.lerp;

export const wrapAngle = (a: number) =>
  T.MathUtils.euclideanModulo(a + Math.PI, 2 * Math.PI) - Math.PI;

const scratchTarget = new T.Vector3();

export function mark(
  i: number,
  slot: number,
  solo: number,
  base: number,
  aspect: number,
  spacing: number,
  out: T.Vector3 = scratchTarget,
) {
  const offset = wrap(i - slot + 2.5) - 2.5;
  const gap = Math.abs(offset),
    near = Math.min(1, gap),
    weight = smooth(0, 1, near);
  const more = Math.max(0, gap - 1),
    side = Math.sign(offset);
  const travel = spacing * near + (spacing > 0.3 ? 0.47 : 0.18) * more;
  const depth = 0.55 * weight + 0.276 * more + Math.max(0, more - 1) * 1.9;
  out.set(
    side * (travel + solo * 0.68 * near) * aspect * base * (1 + depth),
    -0.32 * weight,
    (-base / rad) * (depth + solo * near * 0.74),
  );
  return { position: out, angle: poise[i] - side * 0.21 * weight, weight, gap };
}

const HEMS: Record<string, number> = {
  nuit: -7.05,
  sable: -2.7,
  roselle: -3.89,
  ivoire: -2.37,
  terre: -6.49,
};

const TURN_PLANS: Record<
  number,
  { mid: number; to: number; dur: number; radius: number }
> = {
  0: { mid: -0.88, to: 0.16, dur: 2.08, radius: 0.36 },
  1: { mid: -0.92, to: 0.08, dur: 2.02, radius: 0.26 },
  2: { mid: 0.86, to: -0.02, dur: 1.98, radius: 0.28 },
  3: { mid: -2.05, to: 0.02, dur: 2.24, radius: 0.34 },
  4: { mid: 0.92, to: -0.06, dur: 1.98, radius: 0.28 },
  5: { mid: -2.14, to: 0, dur: 2.38, radius: 0.38 },
};

export function scheduleShotTransition(opts: {
  p: MotionState;
  cursor: number;
  prevCursor: number;
  shot: number;
  prevShot: number;
  reduced: boolean;
  selected: number;
  base: number;
  aspect: number;
  mobile: boolean;
  spacing: number;
  models: Rig[];
  roots: T.Group[];
  routes: Map<number, Crossing>;
  invalidate: () => void;
}): {
  tl: gsap.core.Timeline;
  origin: { point: T.Vector3; angle: number }[];
  storyTurn: Turn | null;
} {
  const {
    p,
    cursor,
    prevCursor,
    shot,
    prevShot,
    reduced,
    selected,
    base,
    aspect,
    mobile,
    spacing,
    models,
    roots,
    routes,
    invalidate,
  } = opts;

  const changed = prevCursor !== cursor;
  const crossed = prevShot !== shot;
  const low = HEMS[looks[selected].id];
  const [height, y, shift, angle, pitch] = [
    [base, -1.86, 0, 0, 0],
    [base, -1.86, 0, 0, 0],
    [7.75, 3.22, 0.185, -0.44, -0.024],
    [7.4, 2.67, -0.193, 0.24, -0.012],
    [8.3, -0.49, 0.19, -0.16, 0.008],
    [6.84, low, -0.19, 0.28, 0.026],
    [base, -1.86, 0, 0, 0],
  ][shot + 1];
  const detail = shot > 0 && shot < 5;
  const values = {
    height: detail
      ? Math.max(height, (mobile ? 7.4 : 11.9) / aspect)
      : height,
    y: detail && mobile ? y - 0.75 : y,
    shift: mobile ? 0 : shift,
    angle,
    pitch,
    solo: shot < 0 ? 0 : 1,
    slot: cursor,
    gesture: detail ? (shot % 2 ? -0.44 : 0.48) : 0,
  };
  const tl = gsap.timeline({ onUpdate: invalidate });
  routes.clear();

  if (reduced || !(changed || crossed)) {
    Object.assign(p, values, {
      seconds: walkSeconds,
      turnTime: 0,
      finish: 1,
      breathTime: 0,
    });
    invalidate();
    return { tl, origin: [], storyTurn: null };
  }

  const origin = roots.map((root, i) => {
    models[i].capture();
    return { point: root.position.clone(), angle: root.rotation.y };
  });
  const dir = Math.sign(cursor - prevCursor) || 1;
  const before = { ...p };
  p.finish = 0;

  if (changed) {
    p.panDir = dir;
    const from = wrap(prevCursor);
    const wingIn = wrap(cursor + dir);
    const wingOut = wrap(prevCursor - dir);
    const planSet: [number, WalkMode, number][] = [
      [selected, "enter", mobile ? 0.82 : 1],
      [from, "exit", mobile ? 0.82 : 1],
    ];
    if (wingIn !== selected && wingIn !== from)
      planSet.push([wingIn, "wing", mobile ? 0.62 : 0.72]);
    if (wingOut !== selected && wingOut !== from && wingOut !== wingIn)
      planSet.push([wingOut, "wing", mobile ? 0.62 : 0.72]);

    for (const [i, mode, len] of planSet) {
      const start = origin[i];
      if (!start) continue;
      const end = mark(i, cursor, 0, base, aspect, spacing);
      routes.set(i, {
        start: start.point,
        mode,
        walk: planWalk(
          models[i].pose,
          wrapAngle(start.angle),
          end.angle,
          dir,
          len,
          mode,
        ),
      });
    }
    p.seconds = 0;
    tl.to(p, { seconds: walkSeconds, duration: walkSeconds, ease: "none" }, 0);
    tl.to(p, { ...values, duration: 1.56, ease: "power2.inOut" }, 0).to(
      p,
      { finish: 1, duration: 0.28, ease: "power2.out" },
      0,
    );
    return { tl, origin, storyTurn: null };
  }

  p.seconds = walkSeconds;
  const startYaw = wrapAngle(origin[selected]?.angle ?? 0);
  const tp = TURN_PLANS[shot];
  let storyTurn: Turn | null = null;
  if (tp) {
    const mid = shot === 0 ? startYaw + tp.mid : tp.mid;
    const to = shot === 5 ? poise[selected] : tp.to;
    storyTurn = planTurn(
      models[selected].pose,
      startYaw,
      mid,
      to,
      tp.dur,
      tp.radius,
    );
    p.turnTime = 0;
    tl.to(p, { turnTime: tp.dur, duration: tp.dur, ease: "none" }, 0);
  }

  const totalTime =
    shot === -1 ? 1.48 : shot === 0 ? 2.2 : shot === 5 ? 2.55 : 4.2;
  const transitionPortion = detail ? 0.48 : 1;
  const between = detail && prevShot > 0 && prevShot < 5;
  const arc =
    shot === 0
      ? -0.34
      : shot === 5
        ? 0.42
        : shot === -1
          ? 0.14
          : shot === 3
            ? -0.42
            : shot % 2
              ? -0.32
              : 0.34;
  const logZoomArch = between
    ? shot === 3
      ? 0.56
      : 0.44
    : shot === 0
      ? 0.08
      : 0;
  const dolly = { progress: 0 };
  tl.to(
    dolly,
    {
      progress: 1,
      duration: totalTime,
      ease: "none",
      onUpdate: () => {
        const raw = dolly.progress;
        const moveT = Math.min(1, raw / transitionPortion);
        const k = smoother(0, 1, moveT);
        const drift = detail ? smoother(0.32, 1, raw) : 0;
        const arch = Math.sin(Math.PI * moveT) ** 2;
        const baseHeight = Math.exp(
          mix(Math.log(before.height), Math.log(values.height), k) +
            logZoomArch * arch,
        );
        p.height = baseHeight * (1 - 0.055 * drift);
        p.shift = mix(
          before.shift,
          values.shift,
          smoother(0.06, 0.96, moveT),
        );
        p.angle =
          mix(before.angle, values.angle, k) + arch * arc + 0.085 * drift;
        p.pitch = mix(before.pitch, values.pitch, k);
        p.y =
          mix(
            before.y,
            values.y,
            smoother(0, shot === 5 ? 0.72 : 0.97, moveT),
          ) +
          0.13 * arch;
        p.gesture =
          mix(before.gesture, values.gesture, k) * (1 - 0.42 * drift) +
          0.38 * arc * arch;
        p.solo = mix(before.solo, values.solo, smoother(0, 0.78, moveT));
        p.slot = mix(before.slot, values.slot, k);
        p.finish = smoother(0, 0.38, moveT);
      },
    },
    0,
  );

  return { tl, origin, storyTurn };
}

export function advanceRunwayFrame(opts: {
  p: MotionState;
  scene: T.Scene;
  cam: T.PerspectiveCamera;
  size: { width: number; height: number };
  delta: number;
  cursor: number;
  shot: number;
  selected: number;
  base: number;
  aspect: number;
  spacing: number;
  reduced: boolean;
  hold: boolean;
  snap: boolean;
  ps: { x: number; y: number };
  pt: { x: number; y: number };
  models: Rig[];
  roots: T.Group[];
  shadows: (T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial> | null)[];
  routes: Map<number, Crossing>;
  activeTurn: Turn | null;
  origin: { point: T.Vector3; angle: number }[];
  invalidate: () => void;
}) {
  const {
    p,
    scene,
    cam,
    size,
    delta,
    cursor,
    shot,
    selected,
    base,
    aspect,
    spacing,
    reduced,
    hold,
    snap,
    ps,
    pt,
    models,
    roots,
    shadows,
    routes,
    activeTurn,
    origin,
    invalidate,
  } = opts;
  const dt = reduced || hold ? 0 : Math.min(0.1, delta);
  const inStory = shot >= 0 && !reduced;
  if (inStory && !hold) {
    p.breathTime += dt;
    invalidate();
  }
  const breath = inStory ? Math.sin(p.breathTime * 1.45) : 0;

  if (!reduced && !hold) {
    const k = 1 - Math.exp(-5.5 * Math.max(0.008, Math.min(0.05, delta)));
    const dx = pt.x - ps.x;
    const dy = pt.y - ps.y;
    if (Math.abs(dx) > 0.0008 || Math.abs(dy) > 0.0008) {
      ps.x += dx * k;
      ps.y += dy * k;
      invalidate();
    } else {
      ps.x = pt.x;
      ps.y = pt.y;
    }
  } else if (reduced) {
    ps.x = 0;
    ps.y = 0;
  }

  const pan = Math.sin(Math.PI * smooth(0, walkSeconds, p.seconds)) ** 2;
  const effectiveHeight = (p.height + pan * 3.6) / Math.max(0.55, p.zoom);
  const distance = effectiveHeight / rad;
  const yaw = -p.angle + pan * p.panDir * 0.036 + ps.x * 0.022;
  const pitch = p.pitch + pan * 0.004 - ps.y * 0.01;
  cam.rotation.order = "YXZ";
  cam.rotation.set(pitch, yaw, 0);
  cam.position.set(
    distance * Math.sin(yaw),
    p.y - pan * 0.22 + ps.y * 0.08,
    distance * Math.cos(yaw),
  );
  const panShift = p.shift + pan * p.panDir * -0.022;
  cam.setViewOffset(
    size.width,
    size.height,
    -panShift * size.width,
    0,
    size.width,
    size.height,
  );

  const depth = base / rad;
  const fog = scene.fog as T.Fog;
  fog.near = depth * 1.03;
  fog.far = depth * 2.31;

  for (let i = 0; i < models.length; i++) {
    const root = roots[i];
    const model = models[i];
    const route = routes.get(i);
    const target = mark(
      i,
      route && p.seconds < walkSeconds ? cursor : p.slot,
      p.solo,
      base,
      aspect,
      spacing,
      scratchTarget,
    );
    let frame = rest(model.pose, target.angle + p.turn * (1 - target.weight));
    root.position.copy(target.position);

    if (route && p.seconds < walkSeconds) {
      const { walk, mode, start } = route;
      const sampleTime =
        mode === "exit" ? Math.min(walkSeconds, p.seconds * 1.1) : p.seconds;
      frame = walk.sample(sampleTime);
      const slide =
        mode === "enter"
          ? smoother(0, 0.96, p.seconds)
          : mode === "exit"
            ? smoother(0.08, 1.38, p.seconds)
            : smoother(0.04, 1.65, p.seconds);
      root.position
        .lerpVectors(start, target.position, slide)
        .add(frame.position)
        .addScaledVector(walk.destination, -slide);
      if (mode === "enter") {
        frame.heading += p.turn * smoother(0.45, 1.25, p.seconds);
      }
    } else if (i === selected && activeTurn && p.turnTime < activeTurn.duration) {
      frame = activeTurn.sample(p.turnTime);
      root.position.add(frame.position);
      frame.heading += p.turn;
    } else if (i === selected && activeTurn && shot >= 0) {
      frame = activeTurn.sample(activeTurn.duration);
      root.position.add(frame.position);
      frame.heading += p.turn;
    } else if (p.finish < 1 && origin[i]) {
      const initial = origin[i];
      root.position.lerp(initial.point, 1 - p.finish);
      frame.heading = mix(initial.angle, frame.heading, p.finish);
    }

    root.visible =
      root.position.z > (-base / rad) * 1.32 &&
      Math.abs(root.position.x) <
        (distance - root.position.z) * aspect * rad * 0.5 + 5;
    root.rotation.y = frame.heading;
    if (!root.visible) continue;

    const settling = model.apply(
      frame,
      dt,
      p.finish,
      p.gesture * (1 - target.weight),
      i === selected ? breath : 0,
      snap,
    );
    if (settling && !reduced && !hold) invalidate();

    const relative = frame.heading - yaw;
    for (let j = 0; j < 4; j++) {
      const plane = shadows[i * 4 + j];
      if (!plane) continue;
      plane.rotation.y = -relative;
      if (j >= 2) {
        const shoe = model.contact[j - 2];
        plane.position.set(shoe.x, -10.04, shoe.z);
        plane.material.opacity = 0.94 * Math.exp(-model.clearance[j - 2] * 2.2);
      }
    }
  }
}
