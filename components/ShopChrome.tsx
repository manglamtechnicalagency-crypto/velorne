import type { RefObject } from "react";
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
import { looks, wrap, pad, sizes, type Look } from "./catalog";
import type { Panel } from "./ShoppingPanel";

const SHORTCUTS = [
  ["← →", "Previous / next look"],
  ["Drag", "Rotate 3D look / detail"],
  ["Scroll", "Zoom in / out"],
  ["Enter", "Explore look"],
  ["Space", "Pause / resume film"],
  ["R", "Reset rotation & zoom"],
  ["C", "Collection"],
  ["B", "Shopping bag"],
  ["Esc", "Close / exit film"],
] as const;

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

type HeaderProps = {
  index: number;
  savedCount: number;
  bagCount: number;
  open: (p: Panel) => void;
  move: (n: number) => void;
};

export function ShopHeader({
  index,
  savedCount,
  bagCount,
  open,
  move,
}: HeaderProps) {
  return (
    <header className="mast">
      <button
        type="button"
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
        type="button"
        onClick={() => move(2 - index)}
        className="logo"
        aria-label="Vélorne home"
      >
        VÉLORNE
      </button>
      <div className="tools">
        <button
          type="button"
          className="help"
          popoverTarget="shortcuts"
          aria-label="Keyboard shortcuts"
        >
          <span>?</span>
        </button>
        <div id="shortcuts" popover="auto">
          <p>Keyboard shortcuts</p>
          {SHORTCUTS.map(([key, label]) => (
            <div key={key}>
              <kbd>{key}</kbd>
              {label}
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => open("Saved")}
          className="nav saved"
          aria-label={"Saved looks (" + savedCount + ")"}
        >
          <Heart size={20} fill={savedCount ? "currentColor" : "none"} />
          {savedCount > 0 && (
            <b aria-hidden className="badge">
              {savedCount}
            </b>
          )}
        </button>
        <button
          type="button"
          className="nav"
          onClick={() => open("Shopping bag")}
          aria-label={"Shopping bag (" + bagCount + ")"}
        >
          <ShoppingBag size={19} />
          <span>Bag ({bagCount})</span>
          <b className="mobile-count">{bagCount || ""}</b>
        </button>
      </div>
    </header>
  );
}

function Pager({
  index,
  shot,
  story,
  move,
  step,
  play,
  pause,
  setShot,
}: {
  index: number;
  shot: number;
  story: boolean;
  move: (n: number) => void;
  step: (dir: number) => void;
  play: () => void;
  pause: (v: boolean) => void;
  setShot: (s: number) => void;
}) {
  return (
    <div className="pager">
      <button
        type="button"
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
                type="button"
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
                type="button"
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
        type="button"
        aria-label={story ? "Next detail" : "Next look"}
        onClick={() => (story ? (shot === 5 ? play() : step(1)) : move(1))}
      >
        <Arrow right />
      </button>
    </div>
  );
}

function BuyControls({
  look,
  sizing,
  size,
  pending,
  sizeMenu,
  sizeButton,
  open,
  showSizes,
  askSize,
  setSize,
  add,
}: {
  look: Look;
  sizing: boolean;
  size: string;
  pending: boolean;
  sizeMenu: RefObject<HTMLDivElement | null>;
  sizeButton: RefObject<HTMLButtonElement | null>;
  open: (p: Panel) => void;
  showSizes: (v: boolean) => void;
  askSize: (v: boolean) => void;
  setSize: (s: string) => void;
  add: (chosen: string) => void;
}) {
  return (
    <div className="buy">
      <button
        type="button"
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
          if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) {
            showSizes(false);
            askSize(false);
          }
        }}
      >
        <button
          type="button"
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
                type="button"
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
              type="button"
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
      <button type="button" className="dark" onClick={() => add(size)}>
        Add to bag <Plus size={17} />
      </button>
    </div>
  );
}

function TourActions({
  shot,
  story,
  ready,
  paused,
  setShot,
  play,
  pause,
}: {
  shot: number;
  story: boolean;
  ready: boolean;
  paused: boolean;
  setShot: (s: number) => void;
  play: () => void;
  pause: (v: boolean) => void;
}) {
  const label =
    shot === 5 ? "Replay" : !story ? "Explore look" : paused ? "Resume" : "Pause";
  return (
    <div className="actions">
      {story && (
        <button
          type="button"
          aria-label="Back to lineup"
          onClick={() => setShot(-1)}
        >
          <X size={20} />
        </button>
      )}
      <button
        type="button"
        className="tour"
        disabled={!ready}
        onClick={() => (shot === -1 || shot === 5 ? play() : pause(!paused))}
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
        {label}
      </button>
    </div>
  );
}

type FooterProps = {
  index: number;
  look: Look;
  shot: number;
  story: boolean;
  ready: boolean;
  paused: boolean;
  sizing: boolean;
  size: string;
  pending: boolean;
  sizeMenu: RefObject<HTMLDivElement | null>;
  sizeButton: RefObject<HTMLButtonElement | null>;
  move: (n: number) => void;
  step: (dir: number) => void;
  play: () => void;
  pause: (v: boolean) => void;
  setShot: (s: number) => void;
  open: (p: Panel) => void;
  showSizes: (v: boolean) => void;
  askSize: (v: boolean) => void;
  setSize: (s: string) => void;
  add: (chosen: string) => void;
};

export function ShopFooter(props: FooterProps) {
  return (
    <footer>
      <Pager
        index={props.index}
        shot={props.shot}
        story={props.story}
        move={props.move}
        step={props.step}
        play={props.play}
        pause={props.pause}
        setShot={props.setShot}
      />
      <BuyControls
        look={props.look}
        sizing={props.sizing}
        size={props.size}
        pending={props.pending}
        sizeMenu={props.sizeMenu}
        sizeButton={props.sizeButton}
        open={props.open}
        showSizes={props.showSizes}
        askSize={props.askSize}
        setSize={props.setSize}
        add={props.add}
      />
      <TourActions
        shot={props.shot}
        story={props.story}
        ready={props.ready}
        paused={props.paused}
        setShot={props.setShot}
        play={props.play}
        pause={props.pause}
      />
    </footer>
  );
}
