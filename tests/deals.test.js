import { test } from "node:test";
import {
  foodKey,
  suggestFoods,
  foodProducts,
  groupFoods,
  favoriteFoods,
  sameProduct,
  suggestions,
  rankedChoices,
} from "../src/foods.js";
test("les favoris proposent les aliments associés et leur parent", () => {
  const item = { productId: "123", store: "Maxi", title: "Cheddar" };
  const other = { ...item, store: "IGA" };
  const foods = [
    { id: "f", name: "Fromage", products: [] },
    { id: "c", name: "Cheddar", parentId: "f", products: [item] },
    { id: "l", name: "Lait", products: [] },
  ];
  const { links, options } = favoriteFoods([item, other], foods);
  assert.deepEqual(
    options.map((f) => f.id),
    ["f", "c"],
  );
  assert.deepEqual(links.get(item), [foods[1]]);
  assert.deepEqual(links.get(other), []);
});
test("les variantes restent sous leur aliment et la recherche garde le contexte", () => {
  const cheese = { id: "1", name: "Fromage" };
  const mozza = { id: "2", name: "Mozzarella", parentId: "1" };
  const cheddar = { id: "3", name: "Cheddar", parentId: "1" };
  const orphan = { id: "4", name: "Lait", parentId: "absent" };
  const foods = [cheddar, cheese, orphan, mozza];
  assert.deepEqual(groupFoods(foods), [
    { food: cheese, children: [cheddar, mozza] },
    { food: orphan, children: [] },
  ]);
  assert.deepEqual(groupFoods(foods, "mozza"), [
    { food: cheese, children: [mozza] },
  ]);
  assert.deepEqual(groupFoods(foods, "FROMAGE"), [
    { food: cheese, children: [cheddar, mozza] },
  ]);
});
test("les ingrédients proposent un aliment quand un mot important correspond", () => {
  const foods = [
    { id: "c", name: "Cheddar", label: "Fromage › Cheddar" },
    { id: "l", name: "Lait", label: "Lait" },
  ];
  assert.deepEqual(
    suggestFoods(foods, "cheddar fort").map((food) => food.id),
    ["c"],
  );
  assert.deepEqual(
    suggestFoods(foods, "lait évaporé").map((food) => food.id),
    ["l"],
  );
});
test("un aliment accepte les références de plusieurs magasins sans doublon", () => {
  const metro = {
    title: "Chou-fleur",
    store: "Metro",
    productId: "x",
    unit: "ch.",
  };
  const maxi = { ...metro, store: "Maxi" };
  assert.equal(foodKey("Chou-fleur"), foodKey("chou fleur"));
  assert.equal(sameProduct(metro, maxi), false);
  assert.equal(sameProduct(metro, { ...metro, productId: "y" }), false);
  const pizza = { title: "Pizza au chou-fleur", store: "IGA" };
  assert.deepEqual(suggestions([pizza, metro, maxi, metro], "Chou-fleur"), [
    metro,
    maxi,
    pizza,
  ]);
});
test("la recette privilégie les produits disponibles, les épiceries favorites et les rabais", () => {
  const first = {
    link: { store: "Metro" },
    quote: { price: { price: 5, discounted: false } },
  };
  const second = { link: { store: "IGA" }, quote: { flyer: { price: 3 } } };
  const missing = { link: { store: "Maxi" }, quote: {} };
  assert.equal(rankedChoices([first, second, missing], [])[0], second);
  assert.equal(
    rankedChoices([first, second, missing], ["Metro", "Maxi"])[0],
    first,
  );
});
import {
  listMatches,
  checkItem,
  canCheck,
  withReference,
} from "../src/list-prices.js";
test("la liste suggère les aliments et regroupe leurs produits sans doublons", () => {
  const product = { store: "Maxi", productId: "123" };
  const parent = { id: "f", name: "Fromage", products: [product] };
  const child = {
    id: "c",
    parentId: "f",
    name: "Cheddar",
    label: "Fromage › Cheddar",
    products: [product],
  };
  const foods = [child, parent];
  assert.deepEqual(suggestFoods(foods, "f"), []);
  assert.deepEqual(suggestFoods(foods, "frôm"), [parent, child]);
  assert.deepEqual(suggestFoods(foods, "chedadr"), [child]);
  assert.deepEqual(suggestFoods(foods, "fromage ched"), [child]);
  assert.deepEqual(foodProducts(foods, "f"), [product]);
  parent.products = [];
  assert.deepEqual(foodProducts(foods, "f"), [product]);
});
test("un article lié affiche seulement les rabais de ses produits", async (t) => {
  const signal = new AbortController().signal;
  const item = { foodId: "f", title: "Fromage" };
  assert.equal(canCheck({ ...item, checked: true }), false);
  assert.equal((await checkItem(item, "", [], signal)).noProducts, true);
  t.mock.method(globalThis, "fetch", async (url) => {
    const date = new Date().toISOString();
    const prices = [
      { store: "maxi", date, price: 5, discounted: false },
      { store: "iga", date, price: 4, discounted: true },
    ];
    return Response.json({
      ok: true,
      items: [],
      data: { prices, history: [] },
    });
  });
  item.products = [{ store: "Maxi", title: "Cheddar", productId: "list-test" }];
  const result = await checkItem(item, "H2X1Y4", [], signal, true);
  assert.deepEqual(
    result.offers.map((p) => p.price),
    [4],
  );
});
test("les entrées manuelles ne déclenchent aucune recherche", async () => {
  const entry = { title: "choufleur", store: "", price: null };
  assert.equal(canCheck(entry), false);
  assert.equal(
    await checkItem(entry, "H2X1Y4", [], new AbortController().signal),
    null,
  );
  assert.deepEqual(
    listMatches(entry, [], [{ title: "Pizza au choufleur", store: "IGA" }], []),
    [],
  );
});
test("le prix barré respecte la date, le format et le magasin", () => {
  const p = {
    productId: "x",
    store: "IGA",
    size: "300g",
    price: 4,
    updated: "2026-12-15",
  };
  const old = { store: "IGA", size: "300g", price: 6, date: "2026-12-02" };
  assert.equal(withReference(p, [old]).old, 6);
  for (const change of [
    { date: "2026-12-18" },
    { size: "400g" },
    { store: "Metro" },
    { price: 3 },
  ]) {
    assert.equal(withReference(p, [{ ...old, ...change }]).old, undefined);
  }
});
test("la liste vérifie le produit et les magasins choisis", () => {
  const entry = { title: "Tomates", store: "IGA", flyerId: "3" };
  const flyer = {
    id: 3,
    flyer: 9,
    store: "IGA",
    title: "Tomates",
    price: 2,
    old: 4,
  };
  assert.equal(listMatches(entry, [], [flyer], [])[0].old, 4);
  assert.deepEqual(
    listMatches(
      entry,
      [],
      [{ ...flyer, id: 4, title: "Sauce aux tomates" }],
      [],
    ),
    [],
  );
  const linked = { title: "Tomates", store: "IGA", productId: "abc" };
  const prices = [
    { store: "IGA", discounted: false, price: 3 },
    { store: "Maxi", discounted: true, price: 1 },
  ];
  assert.equal(listMatches(linked, [], [], prices)[0].store, "Maxi");
  assert.equal(listMatches(linked, ["IGA"], [], prices)[0].regular, true);
});
import { preparationSteps } from "../src/preparation.js";
test("une étape par ligne non vide, sans doubler les numéros", () => {
  assert.deepEqual(
    preparationSteps(
      " 1. Mélanger.\r\n  \r\n2) Cuire.\n1.5 minute de repos.\nServir.\n",
    ),
    ["Mélanger.", "Cuire.", "1.5 minute de repos.", "Servir."],
  );
});
import assert from "node:assert/strict";
import { offers, storeWebsite } from "../src/deals.js";
import {
  ingredientRows,
  ingredientQuery,
  lineText,
  productLink,
} from "../src/ingredients.js";
test("préserve les anciennes lignes et prépare une recherche modifiable", () => {
  const lines = [
    "2 tasses de lait",
    "½ c. à thé de sel",
    "250 g de saumon",
    "2 gousses d’ail, hachées",
    "Poivre au goût",
  ];
  const rows = ingredientRows({ ingredients: lines.join("\r\n") });
  assert.deepEqual(rows.map(lineText), lines);
  assert.deepEqual(lines.map(ingredientQuery), [
    "lait",
    "sel",
    "saumon",
    "ail",
    "Poivre au goût",
  ]);
  assert.deepEqual(ingredientRows({ rows }), rows);
});
test("un lien conserve la référence du produit sans figer son prix", () => {
  const link = productLink(
    {
      title: "Lait",
      unit: "1 L",
      store: "Metro",
      productId: "x",
      image: "https://example.com/lait.jpg",
      price: 5,
      flyer: 24,
    },
    "lait",
  );
  assert.equal(link.flipp, true);
  assert.equal(link.productId, "x");
  assert.equal(link.image, "https://example.com/lait.jpg");
  assert.equal(link.price, undefined);
});
import { barcodeOffer, onlineOffer } from "../src/epiceries.js";

test("le scan conserve le zéro initial et accepte un produit à prix courant", async (t) => {
  const signal = new AbortController().signal;
  t.mock.method(globalThis, "fetch", async (url) => {
    const params = new URL(url).searchParams;
    assert.equal(params.get("endpoint"), "barcode");
    if (params.get("code") === "00000000")
      return new Response(null, { status: 404 });
    assert.equal(params.get("code"), "060556450414");
    const product = {
      id: "salade",
      name: "Laitue",
      store: "metro",
      category: 1,
      discounted: false,
      price: 2.99,
      updated: new Date().toISOString(),
    };
    return Response.json({ ok: true, data: { product } });
  });
  const item = await barcodeOffer("060556450414", signal);
  assert.equal(item.productId, "salade");
  assert.equal(item.regular, true);
  assert.equal(await barcodeOffer("00000000", signal), null);
  await assert.rejects(barcodeOffer("abc", signal));
});
import { mergeDeals, rankDeals } from "../src/combined.js";
const local = {
  id: 1,
  flyer: 22,
  store: "Super C",
  title: "Saumon coho fumé Nanuk",
  price: 7.99,
  discount: 30,
};
const web = {
  id: "ep:abc",
  productId: "abc",
  store: "Super C",
  title: "Saumon coho fumé surgelé · Nanuk",
  unit: "140g",
  price: 7.99,
};
test("fusionne les offres concordantes et conserve les deux fiches", () => {
  const result = mergeDeals([local], [web]);
  assert.equal(result.length, 1);
  assert.equal(result[0].productId, "abc");
  assert.equal(result[0].flyer, 22);
  assert.equal(result[0].discount, 30);
  assert.equal(result[0].unit, "140g");
  assert.equal(
    mergeDeals([{ ...local, title: local.title + " 0,14 kg" }], [web]).length,
    1,
  );
});
test("préserve les formats, marques, magasins, prix et variantes ambiguës", () => {
  for (const change of [
    { price: 9 },
    { store: "IGA" },
    { title: "Saumon coho fumé Grizzly" },
    { unit: "/lb" },
    { unit: "250 g" },
  ])
    assert.equal(
      mergeDeals([{ ...local, unit: "140 g", ...change }], [web]).length,
      2,
    );
  assert.equal(
    mergeDeals(
      [local],
      [web, { ...web, id: "ep:z", productId: "z", unit: "250g" }],
    ).length,
    3,
  );
});
test("alterne les sources et trie les prix ensemble", () => {
  const low = { ...local, id: 2, price: 3, discount: 10 };
  assert.deepEqual(rankDeals([local, low, web], "Sélection"), [
    local,
    web,
    low,
  ]);
  assert.equal(rankDeals([web, local, low], "Prix croissant")[0], low);
});
test("épiceries.ca distingue le prix relevé d’un prix régulier et d’une échéance", () => {
  const p = {
    id: "ab",
    name: "Saumon",
    price: 5.97,
    discounted: true,
    store: "superc",
    category: 22,
    size: "300 g",
    updated: "2026-12-18T02:06:13Z",
    link: "https://www.superc.ca/epicerie-en-ligne/produit/saumon",
  };
  const today = Date.parse("2026-12-21");
  const offer = onlineOffer(p, today);
  const regular = onlineOffer({ ...p, discounted: false }, today, true);
  assert.equal(regular.regular, true);
  assert.equal(regular.discount, undefined);
  assert.equal(onlineOffer({ ...p, discounted: undefined }, today, true), null);
  assert.equal(offer.store, "Super C");
  assert.equal(offer.id, "ep:ab");
  assert.equal(offer.unit, "300 g");
  assert.equal(
    offer.merchantUrl,
    "https://www.superc.ca/epicerie-en-ligne/produit/saumon",
  );
  assert.equal(offer.end, undefined);
  assert.equal(offer.discount, undefined);
  for (const change of [
    { price: 0 },
    { discounted: false },
    { updated: "?" },
    { updated: "2026-06-05" },
    { store: "?" },
    { category: 65 },
    { category: 71 },
  ])
    assert.equal(onlineOffer({ ...p, ...change }, today), null);
});
const row = {
  name: "SAUMON | SALMON",
  merchant_name: "Metro",
  _L1: "Food, Beverages & Tobacco",
  _L2: "Food Items",
  current_price: 5,
  original_price: 10,
  valid_from: "2026-01-01",
  valid_to: "2026-01-08",
};
const now = Date.parse("2026-01-03");
test("classe les offres actives sans doublons", () => {
  const results = offers(
    [row, row, { ...row, merchant_name: "IGA", current_price: 4 }],
    now,
  );
  assert.deepEqual(
    results.map((r) => r.discount),
    [60, 50],
  );
  assert.equal(results[0].title, "Saumon");
  assert.equal(results[0].group, "Viandes et poissons");
});
test("associe les principales chaînes à leur site officiel", () => {
  assert.equal(storeWebsite("IGA Extra"), "https://www.iga.ca/fr");
  assert.equal(storeWebsite("Metro Plus"), "https://www.metro.ca/");
  assert.equal(storeWebsite("Commerce inconnu"), null);
});
test("réserve les circulaires aux commerces alimentaires", () => {
  const stores = [
    "Home Hardware",
    "Bureau en gros",
    "Princess Auto",
    "Jean Coutu",
    "Familiprix Extra",
    "Brunet",
    "Métro Plus",
    "Walmart",
    "Costco",
    "Marché C & T",
  ];
  assert.deepEqual(
    offers(
      stores.map((merchant_name) => ({ ...row, merchant_name })),
      now,
    ).map((i) => i.store),
    stores.slice(6),
  );
});
test("exclut offres expirées, futures, lots et comparaisons suspectes", () => {
  for (const change of [
    { valid_from: "2026-01-04" },
    { valid_to: "2026-01-03" },
    { pre_price_text: "2/" },
    { current_price: 1, post_price_text: "le 100 g" },
    { original_price: null },
    { current_price: 0 },
    { _L1: "Other" },
    { _L1: undefined },
    { _L2: "Tobacco Products" },
  ])
    assert.equal(offers([{ ...row, ...change }], now).length, 0);
});
