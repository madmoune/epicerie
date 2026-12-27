export const groups = {
  "Fruits et légumes": [
    "fraises",
    "brocoli",
    "avocats",
    "pommes",
    "oranges",
    "raisins",
    "tomates",
    "pommes de terre",
  ],
  "Viandes et poissons": ["poulet", "boeuf", "porc", "saumon"],
  "Produits laitiers": ["fromage", "beurre", "yogourt", "lait"],
  Boulangerie: ["pain", "croissants"],
  "Garde-manger": ["pâtes", "riz", "café", "huile"],
  Surgelés: ["surgelés", "crème glacée"],
};
export const normalize = (s) =>
  s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replaceAll("œ", "oe");
const storeKey = (name) => normalize(name).replace(/[^a-z0-9]/g, "");
const storeWebsites = [
  ["adonis", "https://groupeadonis.ca/"],
  ["marcheadonis", "https://groupeadonis.ca/"],
  ["avril", "https://www.avril.ca/"],
  ["costco", "https://www.costco.ca/?langId=-25"],
  ["iga", "https://www.iga.ca/fr"],
  ["maxi", "https://www.maxi.ca/fr/homepage"],
  ["metro", "https://www.metro.ca/"],
  ["provigo", "https://www.provigo.ca/fr"],
  ["superc", "https://www.superc.ca/fr"],
  ["walmart", "https://www.walmart.ca/fr"],
  ["tigregeant", "https://www.gianttiger.com/fr"],
  ["gianttiger", "https://www.gianttiger.com/fr"],
  ["loblaws", "https://www.loblaws.ca/"],
  ["realcanadiansuperstore", "https://www.realcanadiansuperstore.ca/"],
  ["wholesaleclub", "https://www.wholesaleclub.ca/"],
  ["ttsupermarket", "https://www.tntsupermarket.com/"],
  ["tntsupermarket", "https://www.tntsupermarket.com/"],
  ["marchett", "https://www.tntsupermarket.com/"],
  ["rachellebery", "https://www.rachellebery.ca/"],
];
export function storeWebsite(name) {
  const key = storeKey(name || "");
  return (
    storeWebsites.find(
      ([prefix]) => key === prefix || key.startsWith(prefix),
    )?.[1] || null
  );
}
const grocers = new Set(
  [
    "Adonis",
    "Marché Adonis",
    "Avril Supermarché Santé",
    "Btrust Supermarket",
    "Club Entrepôt et Wholesale Club",
    "Club Entrepôt",
    "Wholesale Club",
    "Costco",
    "Costco Wholesale",
    "IGA",
    "IGA Extra",
    "Maxi",
    "Maxi & Cie",
    "Metro",
    "Metro Plus",
    "Provigo",
    "Provigo Le Marché",
    "Super C",
    "Walmart",
    "Walmart Supercentre",
    "Tigre Géant",
    "Giant Tiger",
    "Marché Ami",
    "Marché Bonichoix",
    "Marché Richelieu",
    "Les Marchés Tradition",
    "Marchés Tradition",
    "MarchesTAU",
    "Rachelle Béry",
    "Mayrand",
    "Kim Phat",
    "Les aliments M&M",
    "Marché C & T",
    "Val-Mont",
    "La Boîte à Grains",
    "Le Marché Végétarien",
    "Loblaws",
    "Real Canadian Superstore",
    "Farmer's Pick",
    "Green Fresh Supermarket",
    "Grand Marché Col-Fax",
    "L'Inter-Marché International",
    "Marché Newon",
    "Marché PA",
    "Supermarché PA",
    "PA Nature",
    "Marché T&T",
    "T&T Supermarket",
    "Marché 5 Saisons",
    "Marché Axep",
    "Axep",
    "Pasquier",
    "Boucherie 4000",
    "Jardin Mobile",
    "Fruiterie 440",
    "Marché 440",
    "Euromarché",
    "Marché Bonanza",
    "Marché de l'Ouest",
    "Supermarché Mourelatos",
    "Marché alimentaire Métro",
  ].map(storeKey),
);
export const isGrocer = (name) =>
  typeof name === "string" && grocers.has(storeKey(name));

export function category(name) {
  const s = normalize(name);
  const keys = Object.keys(groups);
  if (/surgel|congel|creme glace/.test(s)) return keys[5];
  if (
    /jus|sauce|huile|cafe|beurre d.arach|pates alimentaires|cereales|biscuit|chocolat|chips|conserve|\briz\b/.test(
      s,
    )
  )
    return keys[4];
  if (
    /poulet|porc|boeuf|veau|viande|dinde|poisson|saumon|thon|crevette|jambon|bacon|saucisse|agneau/.test(
      s,
    )
  )
    return keys[1];
  if (/fromage|yogourt|lait\b|beurre|creme|cheddar|mozzarella|brie\b/.test(s))
    return keys[2];
  if (/pain|croissant|bagel|gateau|muffin|brioche/.test(s)) return keys[3];
  if (
    /fruit|legume|fraise|brocoli|avocat|pomme|orange|raisin|tomate|patate|bleuet|clementine|salade|poivron|citron|oignon|carotte|concombre|laitue|banane|poire|framboise/.test(
      s,
    )
  )
    return keys[0];
  return keys[4];
}
export function offers(rows, now = Date.now()) {
  const seen = new Set(),
    result = [];
  for (const r of rows) {
    const {
      name,
      merchant_name: store,
      current_price: price,
      original_price: old,
      valid_to: end,
      valid_from: start,
    } = r;
    if (
      !name ||
      !isGrocer(store) ||
      !(price > 0 && old > price) ||
      !(Date.parse(start) <= now && now < Date.parse(end))
    )
      continue;
    if (r._L1 !== "Food, Beverages & Tobacco" || /tobacco/i.test(r._L2))
      continue;
    const raw = name.split("|")[0].trim();
    if (!raw) continue;
    const title =
      raw[0].toUpperCase() +
      (raw === raw.toUpperCase() ? raw.slice(1).toLowerCase() : raw.slice(1));
    const unit = r.post_price_text || "",
      prefix = r.pre_price_text || "";
    // Avoid mixed 100 g/kg or lb/kg comparisons and ambiguous bundle prices.
    if (
      prefix ||
      /\d\s*\/|unité/i.test(unit) ||
      (/100\s*g|lb|livre/i.test(unit) && price / old < 0.4)
    )
      continue;
    const key = [store, normalize(title), price, unit, prefix].join("|");
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({
      id: r.flyer_item_id,
      flyer: r.flyer_id,
      query: r.searchTerm,
      title,
      store,
      price,
      old,
      end,
      unit,
      prefix,
      image: r.clean_image_url || r.clipping_image_url,
      group: category(title),
      discount: Math.round(100 * (1 - price / old)),
    });
  }
  return result.sort((a, b) => b.discount - a.discount || a.price - b.price);
}
const cache = new Map();
export async function loadDeals(postal, query, signal, refresh = false) {
  const terms = query ? [query] : Object.values(groups).flat();
  let errors = 0;
  const rows = [];
  let index = 0;
  async function worker() {
    while (index < terms.length) {
      signal.throwIfAborted();
      const q = terms[index++];
      const params = new URLSearchParams({
        locale: "fr-ca",
        postal_code: postal,
        q,
      }).toString();
      let data = cache.get(params);
      try {
        if (refresh || !data || Date.now() - data.time > 900000) {
          const res = await fetch(
            "https://backflipp.wishabi.com/flipp/items/search?" + params,
            { signal: AbortSignal.any([signal, AbortSignal.timeout(9000)]) },
          );
          if (!res.ok) throw Error();
          const { items } = await res.json();
          if (!Array.isArray(items)) throw Error();
          data = {
            items: items.map((item) => ({ ...item, searchTerm: q })),
            time: Date.now(),
          };
          if (cache.size >= 80) cache.delete(cache.keys().next().value);
          cache.set(params, data);
        }
        rows.push(...data.items);
      } catch {
        errors++;
      }
    }
  }
  await Promise.all(Array.from({ length: 5 }, worker));
  return { items: offers(rows), errors };
}
