import { useMemo } from "react";
import { Heart, Plus, Minus, ArrowRight } from "lucide-react";
import { looks, sizes, wrap } from "./catalog";
import type { Line, Panel } from "./ShoppingPanel";

export function CollectionView({
  panel,
  saved,
  index,
  open,
  move,
  save,
}: {
  panel: "Collection" | "Saved";
  saved: number[];
  index: number;
  open: (p: Panel) => void;
  move: (n: number) => void;
  save: (i: number) => void;
}) {
  const savedSet = useMemo(() => new Set(saved), [saved]);
  return (
    <>
      {panel === "Saved" && !saved.length && (
        <div className="empty">
          <p>Use the heart icon in Collection to save looks here.</p>
          <button
            type="button"
            className="dark"
            onClick={() => open("Collection")}
          >
            Browse collection <ArrowRight />
          </button>
        </div>
      )}
      {looks.map(
        (item, i) =>
          (panel === "Collection" || savedSet.has(i)) && (
            <div className="row" key={item.id}>
              <button
                type="button"
                className="item"
                onClick={() => move(wrap(i - index + 2) - 2)}
              >
                <div className="thumbnail">
                  <img src={"/stills/" + item.id + ".webp"} alt="" />
                </div>
                <div>
                  <span>{item.name}</span>
                  <p>{item.color}</p>${item.price}
                  <small className="fabric">
                    <i style={{ backgroundColor: item.swatch }} />
                    {item.fabric}
                  </small>
                </div>
              </button>
              <button
                type="button"
                aria-pressed={savedSet.has(i)}
                aria-label={"Save " + item.name}
                onClick={() => save(i)}
              >
                <Heart
                  fill={savedSet.has(i) ? "currentColor" : "none"}
                  size={19}
                />
              </button>
            </div>
          ),
      )}
    </>
  );
}

export function ProductDetailsView({
  index,
  saved,
  size,
  save,
  open,
  add,
}: {
  index: number;
  saved: number[];
  size: string;
  save: (i: number) => void;
  open: (p: Panel) => void;
  add: (size: string) => void;
}) {
  const look = looks[index];
  const isSaved = saved.includes(index);
  return (
    <>
      <div className="portrait">
        <img alt={look.name} src={"/stills/" + look.id + ".webp"} />
      </div>
      <div className="flex justify-between items-center">
        <h3>{look.name}</h3>
        <button
          type="button"
          aria-pressed={isSaved}
          aria-label="Save this look"
          onClick={() => save(index)}
        >
          <Heart fill={isSaved ? "currentColor" : "none"} size={21} />
        </button>
      </div>
      <p>
        {look.color} · ${look.price}
      </p>
      <p>{look.cut}</p>
      <p>{look.composition}. Dry clean only.</p>
      <button
        type="button"
        className="underline"
        onClick={() => open("Size guide")}
      >
        Size guide
      </button>
      <button
        type="button"
        className="dark"
        onClick={() => {
          open(null);
          add(size);
        }}
      >
        Add to bag <Plus />
      </button>
    </>
  );
}

export function SizeGuideView({
  open,
  showSizes,
}: {
  open: (p: Panel) => void;
  showSizes: (v: boolean) => void;
}) {
  return (
    <>
      <p>
        Body measurements in centimetres. For two-piece sets, choose the size
        that fits your largest measurement.
      </p>
      <table>
        <thead>
          <tr>
            <th>Size</th>
            <th>Bust</th>
            <th>Waist</th>
            <th>Hip</th>
          </tr>
        </thead>
        <tbody>
          {sizes.map((s, i) => (
            <tr key={s}>
              <td>{s}</td>
              <td>{80 + 5 * i}</td>
              <td>{61 + 5 * i}</td>
              <td>{87 + 5 * i}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <button
        type="button"
        className="dark"
        onClick={() => {
          open(null);
          showSizes(true);
        }}
      >
        Choose size <ArrowRight />
      </button>
    </>
  );
}

export function BagView({
  bag,
  total,
  quantity,
  open,
}: {
  bag: Line[];
  total: number;
  quantity: (i: number, delta: number) => void;
  open: (p: Panel) => void;
}) {
  if (!bag.length) {
    return (
      <div className="empty">
        <p>Your bag is empty.</p>
        <button
          type="button"
          className="dark"
          onClick={() => open("Collection")}
        >
          Browse collection <ArrowRight />
        </button>
      </div>
    );
  }
  return (
    <>
      {bag.map((line, i) => (
        <div className="row" key={line.index + line.size}>
          <div className="item">
            <div className="thumbnail">
              <img src={"/stills/" + looks[line.index].id + ".webp"} alt="" />
            </div>
            <div>
              <span>{looks[line.index].name}</span>
              <p>Size {line.size}</p>
              <div className="qty">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => quantity(i, -1)}
                >
                  <Minus size={14} />
                </button>
                {line.qty}
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => quantity(i, 1)}
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>
          </div>
          <div className="text-right">
            ${line.qty * looks[line.index].price}
            <br />
            <button
              type="button"
              className="underline"
              onClick={() => quantity(i, -line.qty)}
            >
              Remove
            </button>
          </div>
        </div>
      ))}
      <div className="total">
        <span>Subtotal</span> ${total} USD
      </div>
      <button type="button" className="dark" onClick={() => open("Checkout")}>
        Checkout <ArrowRight />
      </button>
      <button type="button" className="underline" onClick={() => open(null)}>
        Continue shopping
      </button>
    </>
  );
}

export function CheckoutView({
  total,
  onSubmitOrder,
  open,
}: {
  total: number;
  onSubmitOrder: () => void;
  open: (p: Panel) => void;
}) {
  return (
    <form action={onSubmitOrder}>
      <p>
        Demo checkout. Enter sample details. This form takes no payment and
        keeps your data in the browser.
      </p>
      <label>
        Email
        <input type="email" required autoComplete="off" />
      </label>
      <label>
        Full name
        <input required autoComplete="off" />
      </label>
      <label>
        Delivery address
        <input required autoComplete="off" />
      </label>
      <label>
        City
        <input required autoComplete="off" />
      </label>
      <label>
        Postal code
        <input required autoComplete="off" />
      </label>
      <div className="total">
        Total <span>${total} USD</span>
      </div>
      <button type="submit" className="dark">
        Place demo order <ArrowRight />
      </button>
      <button
        type="button"
        className="underline"
        onClick={() => open("Shopping bag")}
      >
        Return to bag
      </button>
    </form>
  );
}
