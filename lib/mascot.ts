export const expressions = ["happy", "joyful", "chill"] as const;
export type Expression = (typeof expressions)[number];
export const accessories = {
  glasses: { name: "Round glasses", cost: 20, slot: "face" },
  beanie: { name: "Beanie", cost: 30, slot: "head" },
  star: { name: "Star clip", cost: 50, slot: "head" },
  headphones: { name: "Headphones", cost: 80, slot: "head" },
  crown: { name: "Crown", cost: 150, slot: "head" },
} as const;
export type Accessory = keyof typeof accessories;
export type MascotConfig = {
  expression: Expression;
  equipped: Accessory[];
  visible: boolean;
  publicAvatar: boolean;
};
export type MascotState = MascotConfig & { points: number; owned: Accessory[] };
export const defaultMascot: MascotConfig = {
  expression: "happy",
  equipped: [],
  visible: true,
  publicAvatar: false,
};

const decorations: Record<Accessory, string> = {
  glasses:
    '<g fill="none" stroke="#172e64" stroke-width="3"><circle cx="43" cy="53" r="13"/><circle cx="77" cy="53" r="13"/><path d="M56 52q4-5 8 0"/></g>',
  beanie:
    '<g fill="#f5b92c"><circle cx="60" cy="11" r="6"/><path d="M34 34a26 26 0 0 1 52 0z"/><rect x="31" y="31" width="58" height="10" rx="5"/></g>',
  star: '<path d="m85 22 4 8 9 1-6 7 1 9-8-4-8 4 1-9-6-7 9-1z" fill="#fff" stroke="#adc3df" stroke-width="1.5"/>',
  headphones:
    '<g fill="#172e64"><path d="M13 57a47 47 0 0 1 94 0h-7a40 40 0 0 0-80 0z"/><rect x="10" y="50" width="13" height="27" rx="6"/><rect x="97" y="50" width="13" height="27" rx="6"/></g>',
  crown: '<path d="m36 17 13 9 11-16 11 16 13-9-7 24H43z" fill="#f5b92c"/>',
};
export function mascotImage(
  config: Pick<MascotConfig, "expression" | "equipped">,
  background = true
) {
  const eyes =
    config.expression === "joyful"
      ? '<path d="M34 55q9-14 18 0m16 0q9-14 18 0" fill="none" stroke="#17191b" stroke-width="4" stroke-linecap="round"/>'
      : '<g fill="#17191b"><ellipse cx="43" cy="53" rx="9" ry="11"/><ellipse cx="77" cy="53" rx="9" ry="11"/></g><g fill="white"><circle cx="46" cy="49" r="3"/><circle cx="80" cy="49" r="3"/></g>';
  const mouth = config.expression === "chill" ? "M55 67h10" : "M51 66q9 10 18 0";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">${background ? '<circle cx="60" cy="60" r="59" fill="#e5f1fc"/>' : ""}<path d="M60 19a42 42 0 0 1 27 74q-3 3-4 9-1 6-8 6h-3q-6 0-8-8h-8q-3 8-9 8h-3q-7 0-8-6-1-6-4-9A42 42 0 0 1 60 19Z" fill="#6299f4"/>${eyes}<path d="${mouth}" fill="none" stroke="#17191b" stroke-width="3.5" stroke-linecap="round"/>${config.equipped.map((a) => decorations[a] || "").join("")}</svg>`;
  return "data:image/svg+xml," + encodeURIComponent(svg);
}
