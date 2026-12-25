"use client";
import dynamic from "next/dynamic";
import {
  Component,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { looks, wrap, type SceneProps } from "./catalog";

const Runway = dynamic(() => import("./Runway"), { ssr: false });
const MIN_ZOOM = 0.78;
const MAX_ZOOM = 1.85;
const clampZoom = (v: number) =>
  Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(v * 100) / 100));

class Boundary extends Component<
  { children: ReactNode; onFail: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

type Props = Omit<SceneProps, "onReady" | "onFail" | "turn"> & {
  rotationReset: number;
  move: (n: number) => void;
  play: () => void;
  onInteract?: () => void;
  ready: boolean;
  setReady: (v: boolean) => void;
};

export function Viewer({
  hold,
  rotationReset,
  cursor,
  shot,
  reduced,
  move,
  play,
  onInteract,
  ready,
  setReady,
}: Props) {
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [progress, setProgress] = useState(0);
  const [turn, setTurn] = useState(0);
  const [zoom, setZoom] = useState(1);
  const drag = useRef<{ start: number; angle: number; moved: boolean } | null>(
    null,
  );
  const pointers = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStart = useRef<{ dist: number; zoom: number } | null>(null);
  const hitRef = useRef<HTMLDivElement>(null);

  const fail = useCallback(() => {
    setWebgl(false);
    setReady(true);
  }, [setReady]);
  const loaded = useCallback(() => setReady(true), [setReady]);

  useEffect(() => {
    try {
      const gl = document.createElement("canvas").getContext("webgl2");
      if (!gl) {
        fail();
        return;
      }
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      setWebgl(true);
    } catch {
      fail();
    }
  }, [fail]);

  useEffect(() => {
    setTurn(0);
    setZoom(1);
  }, [cursor, shot, rotationReset]);

  // Smooth non-passive wheel zoom over the 3D garment hit area.
  useEffect(() => {
    const el = hitRef.current;
    if (!el || !webgl || !ready) return;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 1) return;
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
      setZoom((z) => clampZoom(z * factor));
      onInteract?.();
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [webgl, ready, shot, onInteract]);

  const look = looks[wrap(cursor)];
  const full = shot < 0 || shot === 5;
  const detail = shot > 0 && shot < 5;
  const interactive = ready && webgl && (full || detail);
  const modified = Math.abs(turn) > 0.005 || Math.abs(zoom - 1) > 0.01;
  const angleDeg = Math.round(
    ((((turn * 180) / Math.PI) % 360) + 360) % 360,
  );

  const resetView = () => {
    setTurn(0);
    setZoom(1);
  };

  return (
    <>
      <div className={"scene " + (ready ? "visible-scene" : "")} aria-hidden>
        {webgl === true ? (
          <Boundary onFail={fail}>
            <Runway
              {...{ cursor, shot, reduced, turn, zoom, hold }}
              onFail={fail}
              onReady={loaded}
              onProgress={setProgress}
            />
          </Boundary>
        ) : (
          webgl === false && (
            <div
              className={
                "stills " + (full || shot === 0 ? "" : "closeup frame-" + shot)
              }
            >
              {shot === 0 && <div className="title-card">{look.name}</div>}
              {[-2, -1, 0, 1, 2].map(
                (n) =>
                  (shot < 0 || n === 0) && (
                    <img
                      alt=""
                      key={n}
                      className={"still s" + (n + 2)}
                      src={"/stills/" + looks[wrap(cursor + n)].id + ".webp"}
                    />
                  ),
              )}
            </div>
          )
        )}
      </div>
      <div className={"loading" + (ready ? " loaded" : "")} aria-hidden={ready}>
        <span className="logo">VÉLORNE</span>
        <div
          className="hairline"
          role="progressbar"
          aria-label="Loading collection"
          aria-valuenow={ready ? 100 : Math.round(progress * 0.96)}
        >
          <i
            style={{
              transform: "scaleX(" + (ready ? 1 : progress * 0.0096) + ")",
            }}
          />
        </div>
        <span role="status">Loading collection</span>
      </div>
      {ready &&
        shot === -1 &&
        [-2, -1, 1, 2].map((n) => (
          <button
            key={n}
            className={"target s" + (n + 2)}
            aria-label={"Select " + looks[wrap(cursor + n)].name}
            onClick={() => move(n)}
          />
        ))}
      {interactive && (
        <>
          <div
            ref={hitRef}
            className={
              "model-hit" +
              (detail ? " detail-hit" + (shot % 2 === 0 ? " left" : "") : "")
            }
            role="slider"
            tabIndex={0}
            aria-label={"Rotate " + look.name}
            aria-valuemin={0}
            aria-valuemax={360}
            aria-valuenow={angleDeg}
            onDoubleClick={() => resetView()}
            onKeyDown={(e) => {
              if (
                ["ArrowLeft", "ArrowRight", "Home", "End", "Enter"].includes(
                  e.key,
                )
              ) {
                e.preventDefault();
                e.stopPropagation();
                if (e.key === "Enter" && full) play();
                else if (e.key === "Home" || e.key === "End") resetView();
                else {
                  setTurn(
                    turn + ((e.key === "ArrowLeft" ? -1 : 1) * Math.PI) / 8,
                  );
                  onInteract?.();
                }
              } else if (e.key === "+" || e.key === "=") {
                e.preventDefault();
                e.stopPropagation();
                setZoom((z) => clampZoom(z + 0.15));
                onInteract?.();
              } else if (e.key === "-") {
                e.preventDefault();
                e.stopPropagation();
                setZoom((z) => clampZoom(z - 0.15));
                onInteract?.();
              }
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              pointers.current.set(e.pointerId, {
                x: e.clientX,
                y: e.clientY,
              });
              if (pointers.current.size === 2) {
                const [a, b] = Array.from(pointers.current.values());
                pinchStart.current = {
                  dist: Math.hypot(a.x - b.x, a.y - b.y),
                  zoom,
                };
                drag.current = null;
              } else {
                drag.current = { start: e.clientX, angle: turn, moved: false };
              }
            }}
            onPointerMove={(e) => {
              if (pointers.current.has(e.pointerId)) {
                pointers.current.set(e.pointerId, {
                  x: e.clientX,
                  y: e.clientY,
                });
              }
              if (pointers.current.size === 2 && pinchStart.current) {
                const [a, b] = Array.from(pointers.current.values());
                const dist = Math.hypot(a.x - b.x, a.y - b.y);
                if (pinchStart.current.dist > 10) {
                  setZoom(
                    clampZoom(
                      pinchStart.current.zoom *
                        (dist / pinchStart.current.dist),
                    ),
                  );
                  onInteract?.();
                }
                return;
              }
              const d = drag.current;
              if (!d) return;
              const diff = e.clientX - d.start;
              if (Math.abs(diff) > 4) d.moved = true;
              if (d.moved) {
                setTurn(d.angle + diff * 0.016);
                onInteract?.();
              }
            }}
            onPointerUp={(e) => {
              pointers.current.delete(e.pointerId);
              if (pointers.current.size < 2) pinchStart.current = null;
              if (drag.current && !drag.current.moved && full) play();
              drag.current = null;
            }}
            onPointerCancel={(e) => {
              pointers.current.delete(e.pointerId);
              pinchStart.current = null;
              drag.current = null;
            }}
          />
          <div
            className={"view-controls" + (detail ? " in-detail" : "")}
            role="group"
            aria-label="3D view controls"
          >
            <button
              className="rotate"
              title="Rotate by 90 degrees"
              onClick={() => {
                setTurn(turn + Math.PI / 2);
                onInteract?.();
              }}
              aria-label="Rotate model 90 degrees"
            >
              <svg
                width="26"
                height="18"
                viewBox="0 0 28 18"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.16"
                aria-hidden
              >
                <path d="M17.2 13C23.4 12.5 26 10.7 26 8.7 26 6 20.8 4 14 4S2 6 2 8.7c0 2.2 4 4.1 10.6 4.4M9.4 9.7l3.7 3.4-4.1 2.8" />
              </svg>
              <span>{detail ? "Drag to inspect" : "Drag to rotate"}</span>
            </button>
            <div className="zoom-strip">
              <button
                className="zoom-btn"
                aria-label="Zoom out"
                disabled={zoom <= MIN_ZOOM + 0.01}
                onClick={() => {
                  setZoom((z) => clampZoom(z - 0.18));
                  onInteract?.();
                }}
              >
                <Minus size={13} />
              </button>
              <button
                className="zoom-btn"
                aria-label="Zoom in"
                disabled={zoom >= MAX_ZOOM - 0.01}
                onClick={() => {
                  setZoom((z) => clampZoom(z + 0.18));
                  onInteract?.();
                }}
              >
                <Plus size={13} />
              </button>
              {modified && (
                <button
                  className="zoom-btn reset-btn"
                  aria-label="Reset view"
                  title="Reset view (R)"
                  onClick={resetView}
                >
                  <RotateCcw size={12} />
                </button>
              )}
            </div>
          </div>
        </>
      )}
      {webgl === false && full && <span className="rotate static">Still view</span>}
    </>
  );
}
