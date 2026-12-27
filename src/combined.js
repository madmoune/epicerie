import { normalize } from "./deals.js";

function signature(item) {
  const unit = normalize(item.unit || "");
  const rate =
    unit
      .match(/(?:\/|par |le )\s*(100\s*g|lb|kg|livre)\b/)?.[1]
      ?.replace("livre", "lb")
      .replaceAll(" ", "") || "";
  const formats = new Set();
  const size = /(\d+(?:[.,]\d+)?)\s*(kg|g|ml|l|lb|oz|un)\b/g;
  function record(_, number, measure) {
    const n = Number(number.replace(",", "."));
    formats.add(
      measure === "kg"
        ? n * 1000 + "g"
        : measure === "l"
          ? n * 1000 + "ml"
          : n + measure,
    );
    return " ";
  }
  if (!rate) unit.replace(size, record);
  const words = normalize(item.title)
    .replace(size, record)
    .split(/[^a-z0-9%]+/)
    .filter(
      (w) =>
        w &&
        ![
          "de",
          "du",
          "des",
          "le",
          "la",
          "les",
          "au",
          "aux",
          "a",
          "en",
          "d",
          "sac",
          "surgeles",
          "surgele",
        ].includes(w),
    )
    .map((w) => (w.length > 4 ? w.replace(/s$/, "") : w))
    .sort();
  return {
    key: JSON.stringify([
      normalize(item.store),
      Math.round(item.price * 100),
      rate,
      words,
    ]),
    size: [...formats].sort().join("|"),
    words: words.length,
  };
}

export function mergeDeals(flyers, online) {
  const groups = new Map();
  for (const item of [...flyers, ...online]) {
    const sig = signature(item);
    if (!groups.has(sig.key)) groups.set(sig.key, { local: [], web: [] });
    groups.get(sig.key)[item.flyer ? "local" : "web"].push({ item, ...sig });
  }
  const pairs = new Map(),
    used = new Set();
  for (const { local, web } of groups.values()) {
    for (const f of local) {
      if (f.item.productId) continue;
      const matches = web.filter((w) => w.size === f.size);
      const exact =
        matches.length === 1 &&
        local.filter((l) => l.size === f.size).length === 1;
      const w = exact
        ? matches[0]
        : local.length === 1 && web.length === 1
          ? web[0]
          : null;
      if (!w || (w.size && f.size && w.size !== f.size)) continue;
      if ((!w.size || !f.size) && f.words < 2) continue;
      pairs.set(f.item.id, {
        ...f.item,
        productId: w.item.productId,
        updated: w.item.updated,
        image: f.item.image || w.item.image,
        unit: f.item.unit || w.item.unit,
        ...(w.item.merchantUrl && { merchantUrl: w.item.merchantUrl }),
      });
      used.add(w.item.id);
    }
  }
  return [
    ...flyers.map((f) => pairs.get(f.id) || f),
    ...online.filter((w) => !used.has(w.id)),
  ];
}

export function rankDeals(items, sort) {
  if (sort === "Sélection") {
    const local = items
      .filter((i) => !i.productId || i.flyer)
      .sort((a, b) => b.discount - a.discount);
    const web = items.filter((i) => i.productId && !i.flyer);
    const list = [];
    for (let n = 0; n < Math.max(local.length, web.length); n++) {
      if (local[n]) list.push(local[n]);
      if (web[n]) list.push(web[n]);
    }
    return list;
  }
  return [...items].sort((a, b) => {
    if (sort === "Prix croissant") return a.price - b.price;
    if (sort === "Fin imminente")
      return (Date.parse(a.end) || Infinity) - (Date.parse(b.end) || Infinity);
    if (sort === "Plus récents")
      return (Date.parse(b.updated) || 0) - (Date.parse(a.updated) || 0);
    return (b.discount ?? -1) - (a.discount ?? -1);
  });
}
