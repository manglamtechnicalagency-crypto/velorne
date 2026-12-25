"use client";
import { useEffect, useState, useRef } from "react";
import {
  ChevronDown,
  ChevronRight,
  Heart,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShoppingBag,
  X,
} from "lucide-react";
import { looks, wrap, pad, sizes } from "../components/catalog";
import {
  ShoppingPanel,
  type Panel,
  type Line,
} from "../components/ShoppingPanel";
import { Viewer } from "../components/Viewer";

function useStore<T>(key: string, initial: T) {
  const [value, setValue] = useState(initial);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    try {
      const data = localStorage.getItem(key);
      if (data) setValue(JSON.parse(data));
    } catch {}
    setLoaded(true);
  }, [key]);
  useEffect(() => {
    if (loaded)
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {}
  }, [key, loaded, value]);
  return [value, setValue] as const;
}
function Arrow({ right = false }: { right?: boolean }) {
  return (
    <svg
      width="34"
      height="16"
      viewBox="0 0 34 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      style={{ transform: right ? "rotate(180deg)" : "" }}
      aria-hidden
    >
      <path d="M1 8h32M8 1 1 8l7 7" />
    </svg>
  );
}
export default function Home() {
  const [rotationReset, resetRotation] = useState(0);
  const [ready, setReady] = useState(false);
  const [cursor, setCursor] = useState(2);
  const [shot, setShot] = useState(-1);
  const [paused, pause] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [panel, open] = useState<Panel>(null);
  const [sizing, showSizes] = useState(false);
  const [size, setSize] = useState("");
  const [pending, askSize] = useState(false);
  const [bag, setBag] = useStore<Line[]>("velorne.bag", []);
  const [saved, setSaved] = useStore<number[]>("velorne.saved", []);

  const sizeMenu = useRef<HTMLDivElement>(null);
  const sizeButton = useRef<HTMLButtonElement>(null);
  const index = wrap(cursor),
    look = looks[index];
  const detail = shot > 0 && shot < 5,
    story = shot >= 0;
  const count = bag.reduce((a, l) => a + l.qty, 0);
  function move(n: number) {
    setShot(-1);
    setCursor((c) => c + n);
    setSize("");
    open(null);
    showSizes(false);
    askSize(false);
  }
  function play() {
    setShot(reduced ? 1 : 0);
    pause(reduced);
    showSizes(false);
  }
  function step(dir: number) {
    pause(true);
    setShot((s) => (s <= 1 && dir < 0 ? -1 : Math.min(5, s + dir)));
  }
  function save(i: number) {
    setSaved((items) =>
      items.includes(i) ? items.filter((j) => j !== i) : [...items, i],
    );
  }
  function add(chosen: string) {
    if (!chosen) {
      askSize(true);
      showSizes(true);
      sizeButton.current?.focus();
      return;
    }
    setBag((items) =>
      items.some((l) => l.index === index && l.size === chosen)
        ? items.map((l) =>
            l.index === index && l.size === chosen
              ? { ...l, qty: l.qty + 1 }
              : l,
          )
        : [...items, { index, size: chosen, qty: 1 }],
    );
    open("Shopping bag");
    showSizes(false);
    askSize(false);
  }
  useEffect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => {
      setReduced(query.matches);
      if (query.matches) pause(true);
    };
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);
  useEffect(() => {
    if (!ready || paused || panel || sizing || shot < 0 || shot === 5) return;
    const timer = setTimeout(
      () => setShot((s) => Math.min(5, s + 1)),
      shot === 0 ? 2250 : 4250,
    );
    return () => clearTimeout(timer);
  }, [ready, shot, paused, panel, sizing]);
  useEffect(() => {
    if (!panel && sizing) sizeButton.current?.focus({ preventScroll: true });
  }, [panel, sizing]);
  useEffect(() => {
    const closeSizes = () => {
      showSizes(false);
      askSize(false);
    };
    const outside = (e: PointerEvent) => {
      if (!sizeMenu.current?.contains(e.target as Node)) closeSizes();
    };
    const keys = (e: KeyboardEvent) => {
      if (
        panel ||
        !ready ||
        e.defaultPrevented ||
        e.isComposing ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.repeat
      )
        return;
      const target = e.target as HTMLElement;
      if (target.closest("input,textarea,select,[contenteditable],dialog"))
        return;
      const help = document.getElementById("shortcuts");
      if (help?.matches(":popover-open")) return;
      if (e.key === "Escape") {
        if (sizing) {
          closeSizes();
          sizeButton.current?.focus();
        } else setShot(-1);
        return;
      }
      if (sizing) return;
      const key = e.key.toLowerCase();
      const nativeAction = target.closest("button:focus-visible,a");
      if (key === "arrowleft" || key === "arrowright") {
        if (target.closest('[role="slider"]')) return;
        move(key === "arrowleft" ? -1 : 1);
      } else if (key === "r") resetRotation((n) => n + 1);
      else if (key === "c") open("Collection");
      else if (key === "b") open("Shopping bag");
      else if (key === "enter" && !story && !nativeAction) play();
      else if (key === " " && story && shot < 5 && !nativeAction)
        pause((p) => !p);
      else return;
      e.preventDefault();
    };
    window.addEventListener("pointerdown", outside);
    window.addEventListener("keydown", keys);
    return () => {
      window.removeEventListener("pointerdown", outside);
      window.removeEventListener("keydown", keys);
    };
  }, [panel, sizing, story, shot, reduced, ready]);

  return (
    <main className={"shop " + (detail ? "detail" : "")}>
      <Viewer
        {...{
          rotationReset,
          cursor,
          shot,
          reduced,
          hold: paused || !!panel || sizing,
          move,
          play,
          ready,
          setReady,
        }}
        onInteract={() => {
          if (story && shot < 5) pause(true);
        }}
      />
      <header className="mast">
        <button
          onClick={() => open("Collection")}
          aria-label="Collection"
          className="nav"
        >
          <svg
            width="21"
            height="17"
            viewBox="0 0 21 17"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.3"
            aria-hidden
          >
            <path d="M0 5h21M0 12h21" />
          </svg>
          <span>Collection</span>
        </button>
        <button
          onClick={() => move(2 - index)}
          className="logo"
          aria-label="Vélorne home"
        >
          VÉLORNE
        </button>
        <div className="tools">
          <button
            className="help"
            popoverTarget="shortcuts"
            aria-label="Keyboard shortcuts"
          >
            <span>?</span>
          </button>
          <div id="shortcuts" popover="auto">
            <p>Keyboard shortcuts</p>
            {[
              ["← →", "Previous / next look"],
              ["Drag", "Rotate 3D look / detail"],
              ["Scroll", "Zoom in / out"],
              ["Enter", "Explore look"],
              ["Space", "Pause / resume film"],
              ["R", "Reset rotation & zoom"],
              ["C", "Collection"],
              ["B", "Shopping bag"],
              ["Esc", "Close / exit film"],
            ].map(([key, label]) => (
              <div key={key}>
                <kbd>{key}</kbd>
                {label}
              </div>
            ))}
          </div>
          <button
            onClick={() => open("Saved")}
            className="nav saved"
            aria-label={"Saved looks (" + saved.length + ")"}
          >
            <Heart size={20} fill={saved.length ? "currentColor" : "none"} />
            {saved.length > 0 && (
              <b aria-hidden className="badge">
                {saved.length}
              </b>
            )}
          </button>
          <button
            className="nav"
            onClick={() => open("Shopping bag")}
            aria-label={"Shopping bag (" + count + ")"}
          >
            <ShoppingBag size={19} />
            <span>Bag ({count})</span>
            <b className="mobile-count">{count || ""}</b>
          </button>
        </div>
      </header>

      {detail && (
        <article
          className={"chapter " + (shot % 2 ? "" : "right")}
          key={shot}
          aria-live="polite"
        >
          <p className="tag">Detail &nbsp; {pad(shot)} / 04</p>
          <h1>{look.story[shot - 1][0]}</h1>
          <p>{look.story[shot - 1][1]}</p>
          <p className="spec">
            {look.color} · {look.fabric}
          </p>
        </article>
      )}
      <footer>
        <div className="pager">
          <button
            aria-label={story ? "Previous detail" : "Previous look"}
            onClick={() => (story ? step(-1) : move(-1))}
          >
            <Arrow />
          </button>
          <div className="indicator">
            <div className="digits" aria-live="polite">
              <span>
                {story ? pad(Math.min(4, Math.max(1, shot))) : pad(index + 1)}
              </span>
              <i /> {story ? "04" : "05"}
            </div>
            {!story ? (
              <div className="ticks" role="group" aria-label="Jump to look">
                {looks.map((item, i) => (
                  <button
                    key={item.id}
                    aria-label={"Go to " + item.name}
                    aria-current={i === index ? "true" : undefined}
                    onClick={() => {
                      if (i !== index) move(wrap(i - index + 2) - 2);
                    }}
                  >
                    <i />
                  </button>
                ))}
              </div>
            ) : (
              <div
                className="ticks story-ticks"
                role="group"
                aria-label="Jump to detail"
              >
                {[1, 2, 3, 4].map((n) => (
                  <button
                    key={n}
                    aria-label={"Detail " + pad(n)}
                    aria-current={shot === n ? "true" : undefined}
                    onClick={() => {
                      pause(true);
                      setShot(n);
                    }}
                  >
                    <i />
                  </button>
                ))}
              </div>
            )}
          </div>
          <button
            aria-label={story ? "Next detail" : "Next look"}
            onClick={() => (story ? (shot === 5 ? play() : step(1)) : move(1))}
          >
            <Arrow right />
          </button>
        </div>
        <div className="buy">
          <button
            aria-label="Product details"
            className="product"
            onClick={() => open("Product details")}
            key={look.id}
          >
            <span>{look.name}</span>
            <span className="price">
              ${look.price}
              <ChevronRight aria-hidden size={14} />
            </span>
          </button>
          <div
            className="sizing"
            ref={sizeMenu}
            onBlur={(e) => {
              if (
                e.relatedTarget &&
                !e.currentTarget.contains(e.relatedTarget)
              ) {
                showSizes(false);
                askSize(false);
              }
            }}
          >
            <button
              className="size-button"
              aria-expanded={sizing}
              aria-label={size ? "Size " + size : "Select size"}
              ref={sizeButton}
              onClick={() => {
                showSizes(!sizing);
                askSize(false);
              }}
            >
              {size || "Size"}
              <ChevronDown size={14} />
            </button>
            {sizing && (
              <div className="sizes" role="group" aria-label="Available sizes">
                <p role="status">
                  {pending ? "Choose a size to add" : "Select a size"}
                </p>
                {sizes.map((s) => (
                  <button
                    key={s}
                    className={size === s ? "chosen" : ""}
                    onClick={() => {
                      setSize(s);
                      showSizes(false);
                      if (pending) add(s);
                      else sizeButton.current?.focus();
                    }}
                  >
                    {s}
                  </button>
                ))}
                <button
                  className="guide"
                  onClick={() => {
                    showSizes(false);
                    askSize(false);
                    open("Size guide");
                  }}
                >
                  Size guide
                </button>
              </div>
            )}
          </div>
          <button className="dark" onClick={() => add(size)}>
            Add to bag <Plus size={17} />
          </button>
        </div>
        <div className="actions">
          {story && (
            <button aria-label="Back to lineup" onClick={() => setShot(-1)}>
              <X size={20} />
            </button>
          )}
          <button
            className="tour"
            disabled={!ready}
            onClick={() =>
              shot === -1 || shot === 5 ? play() : pause(!paused)
            }
          >
            <i>
              {shot === 5 ? (
                <RotateCcw size={15} />
              ) : !story || paused ? (
                <Play size={13} fill="currentColor" />
              ) : (
                <Pause size={13} fill="currentColor" />
              )}
            </i>
            {shot === 5
              ? "Replay"
              : !story
                ? "Explore look"
                : paused
                  ? "Resume"
                  : "Pause"}
          </button>
        </div>
      </footer>
      <ShoppingPanel
        {...{
          panel,
          open,
          move,
          saved,
          save,
          index,
          size,
          add,
          showSizes,
          bag,
          setBag,
        }}
      />
    </main>
  );
}
