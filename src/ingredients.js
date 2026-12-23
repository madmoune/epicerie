import { normalize, loadDeals } from "./deals.js";
import { comparePrices, onlineDeals, productImage } from "./epiceries.js";
import { mergeDeals } from "./combined.js";

// Keep the original line intact. Only the editable search suggestion drops measurements.
export function ingredientQuery(line) {
  return line
    .replace(/^[•*–—-]\s*/, "")
    .replace(/\([^)]*\)/g, " ")
    .replace(/^[\d\s.,/¼½¾⅓⅔⅛⅜⅝⅞-]+/u, "")
    .replace(
      /^(?:c\.?\s*à\s*(?:soupe|thé|café)|cuillères?\s+à\s+(?:soupe|thé|café)|tasses?|kg|g|grammes?|ml|litres?|l|lb|livres?|oz|onces?|gousses?|pincées?|bo[iî]tes?|sachets?|branches?|bouquets?|tranches?)\.?\s+/i,
      "",
    )
    .replace(/^(?:de\s+(?:la\s+|l['’])?|du\s+|des\s+|d['’])/i, "")
    .split(/[,;]/)[0]
    .trim()
    .slice(0, 100);
}
export function ingredientRows(recipe) {
  if (Array.isArray(recipe.rows)) return recipe.rows;
  return (recipe.ingredients || "")
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((line, i) => {
      const name = ingredientQuery(line);
      const index = name ? line.indexOf(name) : -1;
      const separate = index > 0 && line.endsWith(name);
      return {
        id: "old-" + i,
        quantity: separate ? line.slice(0, index).trim() : "",
        name: separate ? name : line,
        link: null,
      };
    });
}
export const lineText = (row) =>
  [row.quantity, row.name].filter(Boolean).join(" ");
export const blankRow = () => ({
  id: crypto.randomUUID(),
  quantity: "",
  name: "",
  link: null,
});

export function productLink(item, query) {
  return {
    title: item.title,
    unit: item.unit || "",
    store: item.store,
    query,
    productId: item.productId || null,
    ...(item.image?.startsWith("https://") && { image: item.image }),
    flipp: !!item.flyer,
  };
}
export async function searchIngredient(query, postal, stores, signal) {
  const [local, web] = await Promise.allSettled([
    loadDeals(postal, query, signal),
    onlineDeals(query, signal, 0, undefined, true),
  ]);
  signal.throwIfAborted();
  const all = mergeDeals(local.value?.items || [], web.value?.items || []);
  const items = all.filter((p) => !stores.length || stores.includes(p.store));
  const score = (p) =>
    (normalize(p.title).startsWith(normalize(query)) ? 2 : 0) +
    (p.regular ? 0 : 1);
  items.sort((a, b) => score(b) - score(a) || a.price - b.price);
  return {
    items,
    partial: !!(
      local.value?.errors ||
      web.value?.errors ||
      !local.value ||
      !web.value
    ),
    hidden: items.length < all.length,
  };
}
function matchingFlyer(items, link) {
  return items?.find(
    (p) =>
      p.store === link.store &&
      normalize(p.title) === normalize(link.title) &&
      (!p.unit || p.unit === link.unit),
  );
}
export async function lookupLinkImage(link, postal, signal) {
  if (link.productId) {
    const image = await productImage(link.productId, signal).catch(() => null);
    if (image) return image;
  }
  if (!link.flipp || !link.query || signal.aborted) return null;
  const data = await loadDeals(postal, link.query, signal);
  return matchingFlyer(data.items, link)?.image;
}
export async function refreshLink(link, postal, signal) {
  const [flipp, web] = await Promise.allSettled([
    link.flipp ? loadDeals(postal, link.query, signal) : null,
    link.productId ? comparePrices(link.productId, signal) : null,
  ]);
  signal.throwIfAborted();
  const flyer = matchingFlyer(flipp.value?.items, link);
  const prices =
    web.value?.filter((p) => p.discounted === true || p.discounted === false) ||
    [];
  const price = prices.find((p) => p.store === link.store);
  return {
    flyer,
    price,
    prices,
    failed: !!(
      flipp.value?.errors ||
      flipp.status === "rejected" ||
      web.status === "rejected"
    ),
  };
}
