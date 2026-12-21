import { normalize } from "./deals.js";

export const foodKey = (name) => normalize(name).replace(/[\s’'-]+/g, "");
export function sameProduct(a, b) {
  if (a.store !== b.store) return false;
  if (a.productId && b.productId) return a.productId === b.productId;
  return (
    normalize(a.title) === normalize(b.title) &&
    normalize(a.unit || "") === normalize(b.unit || "")
  );
}
export function suggestions(items, term) {
  const key = foodKey(term);
  const score = (p) => {
    const name = foodKey(p.title.split(" · ")[0]);
    if (name === key) return 0;
    if (name.startsWith(key)) return 1;
    return 2;
  };
  const result = [];
  for (const p of [...items].sort(
    (a, b) => score(a) - score(b) || a.title.length - b.title.length,
  )) {
    if (!result.some((x) => sameProduct(x, p))) result.push(p);
  }
  return result;
}
export function rankedChoices(choices, stores) {
  const priority = (c) => {
    const available = c.quote?.flyer || c.quote?.price;
    const deal = c.quote?.flyer || c.quote?.price?.discounted;
    return (
      (available ? 4 : 0) +
      (stores.includes(c.link.store) ? 2 : 0) +
      (deal ? 1 : 0)
    );
  };
  return [...choices].sort((a, b) => priority(b) - priority(a));
}
