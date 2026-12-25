"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  Environment,
  Lightformer,
  useGLTF,
  useProgress,
} from "@react-three/drei";
import gsap from "gsap";
import * as T from "three";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { looks, wrap, type SceneProps } from "./catalog";
import { atelier, contactMap } from "./materials";
import { makeRig } from "./rig";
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

// Keep the film in sync with the chapter clock even on slow renderers.
gsap.ticker.lagSmoothing(0);
const rad = 2 * Math.tan((11 * Math.PI) / 180);
const files = ["form", ...looks.map((l) => l.id)].map(
  (id) => "/models/" + id + ".glb",
);
useGLTF.preload(files, false, false);
const poise = [0.24, 0.05, -0.165, -0.54, 0.15];

type Crossing = {
  walk: Walk;
  start: T.Vector3;
  mode: WalkMode;
};
const mix = T.MathUtils.lerp;

// Shortest-angle signed wrap to [-PI, PI].
const wrapAngle = (a: number) =>
  T.MathUtils.euclideanModulo(a + Math.PI, 2 * Math.PI) - Math.PI;

// Keep the original composition at each stop. Between stops the camera
// follows the walking figures instead of orbiting all five at once.
function mark(
  i: number,
  slot: number,
  solo: number,
  base: number,
  aspect: number,
  spacing: number,
) {
  const offset = wrap(i - slot + 2.5) - 2.5;
  const gap = Math.abs(offset),
    near = Math.min(1, gap),
    weight = smooth(0, 1, near);
  const more = Math.max(0, gap - 1),
    side = Math.sign(offset);
  const travel = spacing * near + (spacing > 0.3 ? 0.47 : 0.18) * more;
  const depth = 0.55 * weight + 0.276 * more + Math.max(0, more - 1) * 1.9;
  const position = new T.Vector3(
    side * (travel + solo * 0.68 * near) * aspect * base * (1 + depth),
    -0.32 * weight,
    (-base / rad) * (depth + solo * near * 0.74),
  );
  return { position, angle: poise[i] - side * 0.21 * weight, weight, gap };
}

function Lighting() {
  return (
    <>
      <hemisphereLight args={["#fffaf6", "#e3e4eb", 1.38]} />
      <directionalLight
        position={[-5, 8, 5]}
        intensity={1.65}
        color="#fffaf4"
      />
      <directionalLight position={[4, 6, -4]} intensity={1.45} color="#f5f7fc" />
      <directionalLight position={[0, 3, -6]} intensity={0.45} color="#ffffff" />
      <Environment frames={1} resolution={256}>
        <Lightformer
          form="rect"
          intensity={4.2}
          position={[-4, 4, 3]}
          rotation={[0, Math.PI / 3, 0]}
          scale={[2.2, 8.5, 1]}
        />
        <Lightformer
          form="rect"
          intensity={3.0}
          position={[4, 2, 2]}
          rotation={[0, -Math.PI / 3, 0]}
          scale={[1.6, 7.5, 1]}
        />
        <Lightformer
          form="rect"
          intensity={4.2}
          position={[1, 5, -3]}
          scale={[7.5, 2.2, 1]}
        />
        <Lightformer
          form="rect"
          intensity={2.2}
          position={[0, 6, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[5.5, 3.2, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.6}
          position={[0, 1.5, 5]}
          rotation={[0, Math.PI, 0]}
          scale={[6, 4, 1]}
        />
      </Environment>
    </>
  );
}

function Title({ width, label }: { width: number; label: string }) {
  const material = useRef<T.MeshBasicMaterial>(null!);
  const { invalidate, gl } = useThree();
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 2048;
    canvas.height = 512;
    const tex = new T.CanvasTexture(canvas);
    tex.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    return tex;
  }, [gl]);
  useEffect(() => {
    let cancelled = false;
    const font = '300 320px "Barlow Condensed"';
    const tl = gsap.timeline({ onUpdate: invalidate });
    document.fonts.load(font).then(() => {
      if (cancelled) return;
      const ctx = texture.image.getContext("2d")!;
      ctx.font = font;
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      ctx.fillStyle = "#4c4944";
      ctx.fillText(label, 1024, 254, 2020);
      texture.colorSpace = T.SRGBColorSpace;
      texture.needsUpdate = true;
      tl.to(material.current, {
        opacity: 0.72,
        duration: 0.56,
        delay: 0.24,
        ease: "power2.out",
      }).to(material.current, {
        opacity: 0,
        duration: 0.72,
        delay: 0.52,
        ease: "power2.inOut",
      });
    });
    return () => {
      cancelled = true;
      tl.kill();
      texture.dispose();
    };
  }, [label, invalidate, texture]);
  return (
    <mesh position={[0, -0.16, -5]}>
      <planeGeometry args={[width, width / 4]} />
      <meshBasicMaterial
        ref={material}
        map={texture}
        fog={false}
        depthWrite={false}
        transparent
        opacity={0}
      />
    </mesh>
  );
}

function Cast({
  cursor,
  shot,
  turn,
  zoom = 1,
  reduced,
  hold,
  onReady,
  onFail,
}: SceneProps & { zoom?: number }) {
  const gltf = useGLTF(files, false, false);
  const { size, invalidate, gl, camera } = useThree();
  const cam = camera as T.PerspectiveCamera;
  const mobile = window.matchMedia(
    "(max-width:900px) and (orientation:portrait)",
  ).matches;
  const aspect = size.width / size.height;
  const base = Math.max(26.6, mobile ? 10.9 / aspect : 18 / aspect);
  const maxAniso = useMemo(() => gl.capabilities.getMaxAnisotropy(), [gl]);
  const stock = useMemo(() => atelier(maxAniso), [maxAniso]);
  const shadow = useMemo(contactMap, []);
  const models = useMemo(
    () =>
      looks.map(({ id }, i) =>
        makeRig(gltf[0].scene, gltf[i + 1].scene, stock, id),
      ),
    [stock, ...gltf.map((g) => g.scene)],
  );
  const roots = useRef<T.Group[]>([]);
  const shadows = useRef<
    (T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial> | null)[]
  >([]);
  const pointerTarget = useRef({ x: 0, y: 0 });
  const pointerSmooth = useRef({ x: 0, y: 0 });
  const motion = useRef({
    slot: cursor,
    angle: 0,
    pitch: 0,
    turn: 0,
    zoom: 1,
    y: -1.86,
    height: base,
    shift: 0,
    solo: 0,
    seconds: walkSeconds,
    turnTime: 0,
    gesture: 0,
    finish: 1,
    panDir: 1,
    breathTime: 0,
  });
  const spacing = mobile ? (size.width >= 600 ? 0.375 : 0.474) : 0.253;
  const crossings = useRef(new Map<number, Crossing>());
  const storyTurn = useRef<Turn | null>(null);
  const origin = useRef<{ point: T.Vector3; angle: number }[]>([]);
  const selected = wrap(cursor);
  const prev = useRef(cursor);
  const prevShot = useRef(shot);
  const track = useRef<gsap.core.Timeline | null>(null);
  const needsSnap = useRef(false);

  useLayoutEffect(() => {
    if (prevShot.current === shot && shot >= 0) track.current?.paused(hold);
  }, [hold, shot]);

  useEffect(() => {
    const canvas = gl.domElement;
    canvas.addEventListener("webglcontextlost", onFail);
    const id = requestAnimationFrame(onReady);
    const onPointer = (e: PointerEvent) => {
      if (reduced || e.pointerType === "touch") return;
      pointerTarget.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointerTarget.current.y = (e.clientY / window.innerHeight) * 2 - 1;
      invalidate();
    };
    const onLeave = () => {
      pointerTarget.current.x = 0;
      pointerTarget.current.y = 0;
      invalidate();
    };
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(id);
      canvas.removeEventListener("webglcontextlost", onFail);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("pointerleave", onLeave);
    };
  }, [gl, onFail, onReady, reduced, invalidate]);

  useEffect(
    () => () => {
      models.forEach((m) => m.dispose());
      shadow.dispose();
      stock.dispose();
    },
    [models, shadow, stock],
  );

  useLayoutEffect(() => {
    const p = motion.current;
    const changed = prev.current !== cursor;
    const crossed = prevShot.current !== shot;
    const id = looks[selected].id;
    const hems: Record<string, number> = {
      nuit: -7.05,
      sable: -2.7,
      roselle: -3.89,
      ivoire: -2.37,
      terre: -6.49,
    };
    const low = hems[id];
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
    track.current = tl;
    const routes = crossings.current;
    routes.clear();
    storyTurn.current = null;
    needsSnap.current = reduced;

    if (reduced || !(changed || crossed)) {
      Object.assign(p, values, {
        seconds: walkSeconds,
        turnTime: 0,
        finish: 1,
        breathTime: 0,
      });
      invalidate();
    } else {
      origin.current = roots.current.map((root, i) => {
        models[i].capture();
        return { point: root.position.clone(), angle: root.rotation.y };
      });
      const dir = Math.sign(cursor - prev.current) || 1;
      const before = { ...p };
      p.finish = 0;

      if (changed) {
        p.panDir = dir;
        const from = wrap(prev.current);
        const wingIn = wrap(cursor + dir);
        const wingOut = wrap(prev.current - dir);
        const planSet: [number, WalkMode, number][] = [
          [selected, "enter", mobile ? 0.82 : 1],
          [from, "exit", mobile ? 0.82 : 1],
        ];
        if (wingIn !== selected && wingIn !== from)
          planSet.push([wingIn, "wing", mobile ? 0.62 : 0.72]);
        if (
          wingOut !== selected &&
          wingOut !== from &&
          wingOut !== wingIn
        )
          planSet.push([wingOut, "wing", mobile ? 0.62 : 0.72]);

        for (const [i, mode, len] of planSet) {
          const start = origin.current[i];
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
        tl.to(
          p,
          { seconds: walkSeconds, duration: walkSeconds, ease: "none" },
          0,
        );
        tl.to(
          p,
          { ...values, duration: 1.56, ease: "power2.inOut" },
          0,
        ).to(p, { finish: 1, duration: 0.28, ease: "power2.out" }, 0);
      } else {
        p.seconds = walkSeconds;
        const startYaw = wrapAngle(origin.current[selected]?.angle ?? 0);

        // Model executes authentic heeled pivot-walks during the film while
        // the camera moves smoothly along a unified logarithmic dolly arc.
        const turnPlans: Record<number, { mid: number; to: number; dur: number; radius: number }> = {
          0: { mid: startYaw - 0.88, to: 0.16, dur: 2.08, radius: 0.36 },
          1: { mid: -0.92, to: 0.08, dur: 2.02, radius: 0.26 },
          2: { mid: 0.86, to: -0.02, dur: 1.98, radius: 0.28 },
          3: { mid: -2.05, to: 0.02, dur: 2.24, radius: 0.34 },
          4: { mid: 0.92, to: -0.06, dur: 1.98, radius: 0.28 },
          5: { mid: -2.14, to: poise[selected], dur: 2.38, radius: 0.38 },
        };
        const tp = turnPlans[shot];
        if (tp) {
          storyTurn.current = planTurn(
            models[selected].pose,
            startYaw,
            tp.mid,
            tp.to,
            tp.dur,
            tp.radius,
          );
          p.turnTime = 0;
          tl.to(
            p,
            { turnTime: tp.dur, duration: tp.dur, ease: "none" },
            0,
          );
        }

        const totalTime =
          shot === -1 ? 1.48 : shot === 0 ? 2.2 : shot === 5 ? 2.55 : 4.2;
        const transitionPortion = detail ? 0.48 : 1;
        const between = detail && prevShot.current > 0 && prevShot.current < 5;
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
                mix(before.angle, values.angle, k) +
                arch * arc +
                0.085 * drift;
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
      }
    }
    prev.current = cursor;
    prevShot.current = shot;
    return () => {
      tl.kill();
    };
  }, [cursor, shot, reduced, selected, base, aspect, mobile, spacing, invalidate]);

  useLayoutEffect(() => {
    const p = motion.current;
    const tween = gsap.to(p, {
      turn,
      duration: reduced ? 0 : 0.24,
      ease: "power3.out",
      onUpdate: invalidate,
    });
    return () => {
      tween.kill();
    };
  }, [turn, invalidate, reduced]);

  useLayoutEffect(() => {
    const p = motion.current;
    const tween = gsap.to(p, {
      zoom,
      duration: reduced ? 0 : 0.34,
      ease: "power3.out",
      onUpdate: invalidate,
    });
    return () => {
      tween.kill();
    };
  }, [zoom, invalidate, reduced]);

  useFrame(({ scene }, delta) => {
    const p = motion.current;
    const dt = reduced || hold ? 0 : Math.min(0.1, delta);
    const snap = needsSnap.current;
    needsSnap.current = false;

    const inStory = shot >= 0 && !reduced;
    if (inStory && !hold) {
      p.breathTime += dt;
      invalidate();
    }
    const breath = inStory ? Math.sin(p.breathTime * 1.45) : 0;

    // Smooth pointer parallax for subtle studio depth on desktop.
    const ps = pointerSmooth.current;
    const pt = pointerTarget.current;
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

    // Gentle Steadicam pullback, low-angle dip, anticipatory lead pan, and user zoom.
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

    const activeTurn = storyTurn.current;
    for (let i = 0; i < models.length; i++) {
      const root = roots.current[i];
      const model = models[i];
      const route = crossings.current.get(i);
      const target = mark(
        i,
        route && p.seconds < walkSeconds ? cursor : p.slot,
        p.solo,
        base,
        aspect,
        spacing,
      );
      const fixed = rest(
        model.pose,
        target.angle + p.turn * (1 - target.weight),
      );
      let frame = fixed;
      root.position.copy(target.position);

      if (route && p.seconds < walkSeconds) {
        const { walk, mode, start } = route;
        // Outgoing figure turns slightly ahead of the entrance; incoming covers
        // the final stretch purely through planted high-heel footsteps.
        const sampleTime =
          mode === "exit"
            ? Math.min(walkSeconds, p.seconds * 1.1)
            : p.seconds;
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
      } else if (
        i === selected &&
        activeTurn &&
        p.turnTime < activeTurn.duration
      ) {
        frame = activeTurn.sample(p.turnTime);
        root.position.add(frame.position);
        frame.heading += p.turn;
      } else if (i === selected && activeTurn && shot >= 0) {
        frame = activeTurn.sample(activeTurn.duration);
        root.position.add(frame.position);
        frame.heading += p.turn;
      } else if (p.finish < 1 && origin.current[i]) {
        const initial = origin.current[i];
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

      // Ground contact shadows stay screen-aligned and soften as heels lift.
      const relative = frame.heading - yaw;
      for (let j = 0; j < 4; j++) {
        const plane = shadows.current[i * 4 + j];
        if (!plane) continue;
        plane.rotation.y = -relative;
        if (j >= 2) {
          const shoe = model.contact[j - 2];
          plane.position.set(shoe.x, -10.04, shoe.z);
          plane.material.opacity =
            0.94 * Math.exp(-model.clearance[j - 2] * 2.2);
        }
      }
    }
  });

  return (
    <>
      {shot === 0 && (
        <Title label={looks[selected].name} width={base * aspect * 0.92} />
      )}
      {models.map(({ group }, i) => (
        <group
          key={i}
          ref={(n) => {
            if (n) roots.current[i] = n;
          }}
        >
          <primitive object={group} />
          {[
            [0, 8.2, 1.03, 0.91],
            [0, 4.4, 0.42, 0.78],
            [-0.43, 1.64, 0.2, 0.99],
            [0.5, 1.6, 0.18, 0.84],
          ].map(([x, w, h, opacity], j) => (
            <mesh
              key={j}
              ref={(n) => {
                shadows.current[i * 4 + j] = n as T.Mesh<
                  T.PlaneGeometry,
                  T.MeshBasicMaterial
                > | null;
              }}
              position={[x, -10.04 + (j === 2 ? -0.13 : 0), 0.08]}
              rotation={[0, 0, 0]}
            >
              <planeGeometry args={[w, h]} />
              <meshBasicMaterial
                transparent
                depthWrite={false}
                map={shadow}
                opacity={opacity}
              />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
}

export default function Runway({
  onProgress,
  zoom = 1,
  ...props
}: SceneProps & { onProgress: (n: number) => void; zoom?: number }) {
  const progress = useProgress((s) => s.progress);
  useEffect(() => onProgress(progress), [onProgress, progress]);
  return (
    <Canvas
      dpr={[1, 2]}
      frameloop="demand"
      gl={{
        antialias: true,
        alpha: false,
        toneMapping: T.NeutralToneMapping,
        toneMappingExposure: 1.02,
        powerPreference: "high-performance",
      }}
      camera={{ position: [0, -1.86, 66], fov: 22, near: 0.5, far: 400 }}
    >
      <color attach="background" args={["#fcfbf9"]} />
      <fog attach="fog" args={["#fcfbf9", 70, 160]} />
      <Suspense fallback={null}>
        <Lighting />
        <Cast {...props} zoom={zoom} />
      </Suspense>
    </Canvas>
  );
}
