export type Look = {
  id: string;
  name: string;
  price: number;
  color: string;
  swatch: string;
  fabric: string;
  composition: string;
  cut: string;
  story: [string, string][];
};
export const looks: Look[] = [
  {
    id: "nuit",
    swatch: "#242323",
    fabric: "Silk crêpe",
    name: "The Nuit Gown",
    price: 510,
    color: "Ink black",
    composition: "100% silk crêpe",
    cut: "A high halter neckline and a fitted waist open into a floor-length skirt.",
    story: [
      [
        "A high halter",
        "The collar follows the neck, leaving the shoulders bare.",
      ],
      ["Silk crêpe", "A quiet sheen catches the light across the bodice."],
      [
        "A long line",
        "Shaped through the waist, the skirt falls in a single sweep.",
      ],
      ["To the floor", "Fine folds add volume at the hem."],
    ],
  },
  {
    id: "sable",
    swatch: "#d8bb93",
    fabric: "Silk / viscose",
    name: "The Sable Dress",
    price: 345,
    color: "Champagne",
    composition: "72% silk, 28% viscose",
    cut: "A slim long-sleeve dress with soft gathers and an asymmetric skirt.",
    story: [
      [
        "A close collar",
        "A slim collar frames the neck above long, fitted sleeves.",
      ],
      ["Soft gathers", "Bias folds cross the bodice in champagne silk."],
      [
        "A fine belt",
        "A narrow band fastens with a polished gold-tone buckle.",
      ],
      [
        "An angled hem",
        "The diagonal cut reveals a little more leg on one side.",
      ],
    ],
  },
  {
    id: "roselle",
    swatch: "#a1b6c5",
    fabric: "Silk / cotton",
    name: "The Roselle Set",
    price: 425,
    color: "Porcelain / Mist blue",
    composition: "Silk georgette blouse and cotton sateen skirt",
    cut: "A printed off-shoulder blouse paired with a high-waisted, button-front skirt. Sold together in one size of your choice.",
    story: [
      [
        "Off the shoulder,\nfinished in lace",
        "A scalloped lace edge traces the neckline and gathers each sleeve below the elbow.",
      ],
      [
        "A miniature\nrose print",
        "Delicate sprigs of roses scatter across the ivory silk, following each fold of the blouse.",
      ],
      [
        "A fitted skirt,\nbuttoned in front",
        "Pearl buttons in fine gold-tone settings run down the front of the mist-blue skirt.",
      ],
      [
        "A softly\nfluted hem",
        "Narrow flutes open out below the knee, giving the fitted skirt room to move.",
      ],
    ],
  },
  {
    id: "ivoire",
    swatch: "#f2ead7",
    fabric: "Linen / cotton",
    name: "The Ivoire Mini",
    price: 310,
    color: "Warm ivory",
    composition: "65% linen, 35% cotton",
    cut: "A sleeveless A-line mini with a slim lacquered belt and pearl buttons.",
    story: [
      ["Bare shoulders", "The armholes curve inwards to meet a high neckline."],
      [
        "Linen and cotton",
        "The natural weave gives the ivory bodice a little structure.",
      ],
      [
        "A line of pearl",
        "Gold-rimmed buttons and a black belt mark the waist.",
      ],
      ["A short flare", "The skirt widens slightly from the hip to the thigh."],
    ],
  },
  {
    id: "terre",
    swatch: "#8c442f",
    fabric: "Silk satin",
    name: "The Terre Dress",
    price: 385,
    color: "Burnt umber",
    composition: "100% silk satin",
    cut: "A fluid midi dress with narrow straps, a fine belt and a softly pleated skirt.",
    story: [
      ["Fine straps", "Narrow straps trace the shoulders."],
      [
        "Burnished satin",
        "Deep umber silk picks up a copper glow in the light.",
      ],
      ["A defined waist", "A matching belt sits just above the natural waist."],
      ["A midi length", "The skirt opens into loose waves at mid-calf."],
    ],
  },
];
export const sizes = ["XS", "S", "M", "L", "XL"];
export const pad = (i: number) => String(i).padStart(2, "0");
export const wrap = (i: number) =>
  ((i % looks.length) + looks.length) % looks.length;
export type SceneProps = {
  cursor: number;
  shot: number;
  turn: number;
  reduced: boolean;
  hold: boolean;
  onReady: () => void;
  onFail: () => void;
};
