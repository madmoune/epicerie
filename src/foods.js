import { normalize } from "./deals.js";

export const foodKey = (name) => normalize(name).replace(/[\s’'-]+/g, "");

function closeSpelling(a, b) {
  if (a.length < 4 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length)
    return (
      a.slice(i + Number(a.length > b.length)) ===
      b.slice(i + Number(b.length > a.length))
    );
  return (
    a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] &&
      a[i + 1] === b[i] &&
      a.slice(i + 2) === b.slice(i + 2))
  );
}

function foodTokens(name) {
  return normalize(name)
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 1);
}

function tokenMatches(query, token) {
  return (
    token === query ||
    token.startsWith(query) ||
    query.startsWith(token) ||
    closeSpelling(query, token)
  );
}

export function suggestFoods(foods, text) {
  const query = foodKey(text);
  if (query.length < 2) return [];
  const ranked = foods
    .map((food) => {
      const name = foodKey(food.name);
      const score =
        name === query
          ? 0
          : name.startsWith(query)
            ? 1
            : name.includes(query)
              ? 2
              : foodKey(food.label || food.name)
                    .replaceAll("›", "")
                    .includes(query)
                ? 3
                : closeSpelling(query, name)
                  ? 4
                  : 5;
      return { food, score };
    })
    .filter(({ score }) => score < 5);
  if (ranked.length) {
    return ranked
      .sort((a, b) => a.score - b.score)
      .slice(0, 6)
      .map(({ food }) => food);
  }
  const queryTokens = foodTokens(text);
  return foods
    .map((food) => {
      const labelTokens = foodTokens(food.label || food.name);
      const nameTokens = foodTokens(food.name);
      const matched = queryTokens.filter((queryToken) =>
        labelTokens.some((token) => tokenMatches(queryToken, token)),
      ).length;
      const direct = queryTokens.filter((queryToken) =>
        nameTokens.some((token) => tokenMatches(queryToken, token)),
      ).length;
      return { food, matched, direct };
    })
    .filter(({ matched }) => matched > 0)
    .sort(
      (a, b) =>
        b.matched - a.matched ||
        b.direct - a.direct ||
        a.food.name.length - b.food.name.length,
    )
    .slice(0, 6)
    .map(({ food }) => food);
}

export function foodProducts(foods, id) {
  const products = [];
  for (const food of foods) {
    if (food.id !== id && food.parentId !== id) continue;
    for (const product of food.products) {
      if (!products.some((p) => sameProduct(p, product)))
        products.push(product);
    }
  }
  return products;
}

export function groupFoods(foods, term = "") {
  const groups = new Map(
    foods.map((food) => [food.id, { food, children: [] }]),
  );
  const roots = [];
  for (const group of groups.values()) {
    const parent = groups.get(group.food.parentId);
    if (parent && !parent.food.parentId) parent.children.push(group.food);
    else roots.push(group);
  }
  const query = foodKey(term);
  if (!query) return roots;
  const matches = (food) => foodKey(food.name).includes(query);
  return roots.flatMap((group) => {
    if (matches(group.food)) return [group];
    const children = group.children.filter(matches);
    return children.length ? [{ ...group, children }] : [];
  });
}
export function sameProduct(a, b) {
  if (a.store !== b.store) return false;
  if (a.productId && b.productId) return a.productId === b.productId;
  return (
    normalize(a.title) === normalize(b.title) &&
    normalize(a.unit || "") === normalize(b.unit || "")
  );
}
export function foodsForProduct(item, foods) {
  return foods.filter((food) =>
    food.products.some((product) => sameProduct(product, item)),
  );
}

export function favoriteFoods(items, foods) {
  const links = new Map();
  const ids = new Set();
  for (const item of items) {
    const matches = foodsForProduct(item, foods);
    links.set(item, matches);
    for (const food of matches) {
      ids.add(food.id);
      if (food.parentId) ids.add(food.parentId);
    }
  }
  return { links, options: foods.filter((food) => ids.has(food.id)) };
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
