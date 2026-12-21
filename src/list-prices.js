import { loadDeals, normalize } from "./deals.js";
import { comparePrices, searchDiscounts, regularHistory } from "./epiceries.js";
import { ingredientQuery } from "./ingredients.js";

export const productLabel = (p) =>
  [p.title, p.unit].filter(Boolean).join(" · ").slice(0, 500);
// Manual entries and unlinked recipe lines have no merchant.
export function canCheck(item) {
  return !item.checked && Boolean(item.store);
}
function listQuery(item) {
  return (
    item.searchTerm ||
    ingredientQuery(item.title.split(" · ")[0])
      .split(/\s+/)
      .slice(0, 3)
      .join(" ")
  );
}

export function listMatches(item, stores, flyers, web) {
  if (!canCheck(item)) return [];
  const sameLabel = (p) => normalize(productLabel(p)) === normalize(item.title);
  const matches = flyers.filter(
    (f) =>
      f.store === item.store &&
      ((item.flyerId && String(f.id) === item.flyerId) || sameLabel(f)),
  );
  for (const p of web) {
    if (!item.productId) {
      if (p.store === item.store && sameLabel(p)) matches.push(p);
      continue;
    }
    if (typeof p.discounted !== "boolean") continue;
    if (
      p.store !== item.store &&
      (!p.discounted || (stores.length && !stores.includes(p.store)))
    )
      continue;
    matches.push({
      ...p,
      title: item.title,
      productId: item.productId,
      regular: !p.discounted,
      updated: p.date,
    });
  }
  const priority = (p) =>
    (!p.regular ? 4 : 0) + (p.store === item.store ? 2 : 0) + (p.flyer ? 1 : 0);
  return matches.sort((a, b) => priority(b) - priority(a) || a.price - b.price);
}

export function withReference(p, history) {
  if (p.regular || p.old || !p.productId) return p;
  const old = history.find(
    (h) =>
      h.store === p.store &&
      (h.size || "") === (p.size || p.unit || "") &&
      Date.parse(h.date) < Date.parse(p.updated),
  );
  return old?.price > p.price
    ? { ...p, old: old.price, referenceDate: old.date }
    : p;
}

export async function checkItem(item, postal, stores, signal, refresh) {
  if (!canCheck(item)) return null;
  const q = listQuery(item);
  if (q.length < 2 && !item.productId) return { offers: [], short: true };
  const [local, web] = await Promise.allSettled([
    q.length >= 2 ? loadDeals(postal, q, signal, refresh) : { items: [] },
    item.productId
      ? comparePrices(item.productId, signal, refresh)
      : searchDiscounts(q, signal, refresh),
  ]);
  signal.throwIfAborted();
  const offers = listMatches(
    item,
    stores,
    local.value?.items || [],
    web.value || [],
  ).slice(0, 5);
  const histories = new Map();
  for (const p of offers) {
    if (p.productId && !p.regular && !histories.has(p.productId))
      histories.set(
        p.productId,
        regularHistory(p.productId, signal, refresh).catch(() => []),
      );
  }
  const priced = await Promise.all(
    offers.map(async (p) =>
      withReference(p, (await histories.get(p.productId)) || []),
    ),
  );
  signal.throwIfAborted();
  return {
    offers: priced,
    partial: !!(
      local.value?.errors ||
      local.status === "rejected" ||
      web.status === "rejected"
    ),
  };
}
