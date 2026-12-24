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
import { looks, wrap, type SceneProps } from "./catalog";

const Runway = dynamic(() => import("./Runway"), { ssr: false });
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
  ready,
  setReady,
}: Props) {
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [progress, setProgress] = useState(0);
  const [turn, setTurn] = useState(0);
  const drag = useRef<{ start: number; angle: number; moved: boolean } | null>(
    null,
  );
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
  }, [cursor, shot, rotationReset]);
  const look = looks[wrap(cursor)];
  const full = shot < 0 || shot === 5;
  return (
    <>
      <div className={"scene " + (ready ? "visible-scene" : "")} aria-hidden>
        {webgl === true ? (
          <Boundary onFail={fail}>
            <Runway
              {...{ cursor, shot, reduced, turn, hold }}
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
      {ready && full && webgl && (
        <>
          <div
            className="model-hit"
            role="slider"
            tabIndex={0}
            aria-label={"Rotate " + look.name}
            aria-valuemin={0}
            aria-valuemax={360}
            aria-valuenow={Math.round(
              ((((turn * 180) / Math.PI) % 360) + 360) % 360,
            )}
            onKeyDown={(e) => {
              if (
                ["ArrowLeft", "ArrowRight", "Home", "End", "Enter"].includes(
                  e.key,
                )
              ) {
                e.preventDefault();
                e.stopPropagation();
                if (e.key === "Enter") play();
                else if (e.key === "Home" || e.key === "End") setTurn(0);
                else
                  setTurn(
                    turn + ((e.key === "ArrowLeft" ? -1 : 1) * Math.PI) / 8,
                  );
              }
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { start: e.clientX, angle: turn, moved: false };
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d) return;
              const diff = e.clientX - d.start;
              if (Math.abs(diff) > 4) d.moved = true;
              if (d.moved) setTurn(d.angle + diff * 0.016);
            }}
            onPointerUp={() => {
              if (drag.current && !drag.current.moved) play();
              drag.current = null;
            }}
            onPointerCancel={() => (drag.current = null)}
          />
          <button
            className="rotate"
            title="Rotate by 90 degrees"
            onClick={() => setTurn(turn + Math.PI / 2)}
            aria-label="Rotate model 90 degrees"
          >
            <svg
              width="26"
              height="18"
              viewBox="0 0 28 18"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.16"
            >
              <path d="M17.2 13C23.4 12.5 26 10.7 26 8.7 26 6 20.8 4 14 4S2 6 2 8.7c0 2.2 4 4.1 10.6 4.4M9.4 9.7l3.7 3.4-4.1 2.8" />
            </svg>
            Drag to rotate
          </button>
        </>
      )}
      {webgl === false && full && <span className="rotate">Still view</span>}
    </>
  );
}
