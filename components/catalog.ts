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
    cut: "Floor-length gown with a high halter neckline and fitted waist.",
    story: [
      ["High halter", "Closes at the neck with bare shoulders."],
      ["Silk crêpe", "Low sheen across the bodice."],
      ["Long line", "Fitted through the waist. The skirt falls in one sweep."],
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
    cut: "Slim long-sleeve dress with gathers and an asymmetric skirt.",
    story: [
      ["Close collar", "High, fitted neckline over long sleeves."],
      ["Bias gathers", "Diagonal folds cross the champagne silk bodice."],
      ["Belted waist", "Narrow band with a polished gold-tone buckle."],
      ["Angled hem", "Cuts higher on one side."],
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
    cut: "Printed off-shoulder blouse and high-waisted, button-front skirt. Sold as one set in your chosen size.",
    story: [
      [
        "Off the shoulder,\nfinished in lace",
        "Scalloped lace trims the neckline and gathers each sleeve below the elbow.",
      ],
      [
        "Miniature\nrose print",
        "Small rose sprigs cover the ivory silk across each fold.",
      ],
      [
        "Fitted skirt,\nbuttoned in front",
        "Pearl buttons set in gold-tone metal run down the mist-blue front.",
      ],
      [
        "A fluted hem",
        "Flutes widen below the knee so the skirt moves as you walk.",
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
    cut: "Sleeveless A-line mini with a lacquered belt and pearl buttons.",
    story: [
      ["Bare shoulders", "The armholes curve inwards to meet a high neckline."],
      [
        "Linen and cotton",
        "The linen-cotton weave holds the shape of the bodice.",
      ],
      ["Pearl buttons", "Gold-rimmed buttons and a black belt mark the waist."],
      ["Short flare", "Widens slightly from hip to thigh."],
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
    cut: "Midi dress with narrow straps, matching belt, and pleated skirt.",
    story: [
      ["Thin straps", "Narrow straps over the shoulders."],
      ["Burnished satin", "Deep umber silk with a warm copper sheen."],
      ["Defined waist", "Matching belt sits just above the natural waist."],
      ["Midi hem", "Pleated skirt hangs in loose waves to mid-calf."],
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
