import { category } from "./deals.js";

const stores = {
  maxi: "Maxi",
  iga: "IGA",
  superc: "Super C",
  metro: "Metro",
  provigo: "Provigo",
  walmart: "Walmart",
};
const cache = new Map();
async function request(params, signal, refresh = false) {
  const key = new URLSearchParams(params).toString();
  const hit = cache.get(key);
  if (!refresh && hit && Date.now() - hit.time < 900000) return hit.data;
  const response = await fetch("https://epiceries.ca/api?" + key, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(9000)]),
  });
  if (response.status === 404 && params.endpoint === "barcode") return null;
  if (!response.ok) throw Error();
  const { ok, data } = await response.json();
  if (!ok || !data) throw Error();
  if (cache.size >= 100) cache.delete(cache.keys().next().value);
  cache.set(key, { data, time: Date.now() });
  return data;
}

const recent = (value, now) => Date.parse(value) >= now - 14 * 86400000;
export function onlineOffer(p, now = Date.now(), includeRegular = false) {
  if (
    !p.id ||
    !p.name ||
    // Categories 65–71 cover household, personal, baby, pet and miscellaneous items.
    !Number.isInteger(p.category) ||
    p.category < 1 ||
    p.category > 64 ||
    (p.discounted !== true && !(includeRegular && p.discounted === false)) ||
    !Object.hasOwn(stores, p.store) ||
    !Number.isFinite(p.price) ||
    p.price <= 0 ||
    !recent(p.updated, now)
  )
    return null;
  const title = [
    p.name,
    p.brand && !p.name.toLowerCase().includes(p.brand.toLowerCase())
      ? p.brand
      : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return {
    id: "ep:" + p.id,
    productId: p.id,
    regular: p.discounted === false,
    title,
    store: stores[p.store],
    price: p.price,
    unit: p.size,
    updated: p.updated,
    group: category(title),
    image: p.image?.startsWith("https://") ? p.image : null,
    ...(typeof p.link === "string" && p.link.startsWith("https://")
      ? { merchantUrl: p.link }
      : {}),
  };
}

export async function barcodeOffer(code, signal) {
  if (!/^\d{8,14}$/.test(code)) throw Error("Code invalide");
  const data = await request({ endpoint: "barcode", code }, signal);
  if (!data) return null;
  const product = data.product;
  const offer = product && onlineOffer(product, Date.now(), true);
  if (offer) return offer;
  if (!data.id) return null;
  const detail = await request({ endpoint: "product", id: data.id }, signal);
  return onlineOffer(detail, Date.now(), true);
}

export async function onlineDeals(
  q,
  signal,
  offset = 0,
  chains = Object.keys(stores),
  includeRegular = false,
) {
  const pages = await Promise.allSettled(
    chains.map(async (store) => {
      const data = await request(
        {
          endpoint: "search",
          ...(includeRegular ? {} : { discounted: true }),
          store,
          limit: 24,
          offset,
          ...(q ? { q } : {}),
        },
        signal,
      );
      if (!Array.isArray(data.results)) throw Error();
      return data;
    }),
  );
  signal.throwIfAborted();
  const next = chains.filter((_, idx) => pages[idx].value?.hasMore);
  const items = new Map();
  for (let j = 0; j < 24; j++)
    for (const page of pages) {
      const row = page.value?.results[j];
      const offer = row && onlineOffer(row, Date.now(), includeRegular);
      if (offer) items.set(offer.id, offer);
    }
  return {
    items: [...items.values()],
    errors: pages.filter((p) => p.status === "rejected").length,
    next,
    offset: offset + 24,
  };
}

export async function regularHistory(id, signal, refresh) {
  const from = (Math.floor(Date.now() / 86400000) - 56) * 86400;
  const { history } = await request(
    { endpoint: "history", id, from },
    signal,
    refresh,
  );
  return history
    .filter(
      (p) => p.discounted === false && Number.isFinite(p.price) && p.price > 0,
    )
    .map((p) => ({ ...p, store: stores[p.store] }))
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
}

export async function searchDiscounts(q, signal, refresh) {
  const data = await request(
    { endpoint: "search", discounted: true, q, limit: 100 },
    signal,
    refresh,
  );
  return data.results.map((p) => onlineOffer(p)).filter(Boolean);
}

export async function productImage(id, signal) {
  const data = await request({ endpoint: "product", id }, signal);
  return data.image?.startsWith("https://") ? data.image : null;
}

export async function comparePrices(id, signal, refresh = false) {
  const data = await request({ endpoint: "product", id }, signal, refresh);
  return data.prices
    .filter(
      (p) =>
        Object.hasOwn(stores, p.store) &&
        recent(p.date, Date.now()) &&
        Number.isFinite(p.price) &&
        p.price > 0,
    )
    .map((p) => ({ ...p, store: stores[p.store] }))
    .sort((a, b) => a.price - b.price);
}
