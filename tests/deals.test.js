import { test } from "node:test";
import assert from "node:assert/strict";
import { offers } from "../src/deals.js";
import { onlineOffer } from "../src/epiceries.js";
test("épiceries.ca distingue le prix relevé d’un prix régulier et d’une échéance", () => {
  const p = {
    id: "ab",
    name: "Saumon",
    price: 5.97,
    discounted: true,
    store: "superc",
    size: "300 g",
    updated: "2026-12-18T02:06:13Z",
  };
  const today = Date.parse("2026-12-21");
  const offer = onlineOffer(p, today);
  assert.equal(offer.store, "Super C");
  assert.equal(offer.id, "ep:ab");
  assert.equal(offer.unit, "300 g");
  assert.equal(offer.end, undefined);
  assert.equal(offer.discount, undefined);
  for (const change of [
    { price: 0 },
    { discounted: false },
    { updated: "?" },
    { updated: "2026-06-05" },
    { store: "?" },
  ])
    assert.equal(onlineOffer({ ...p, ...change }, today), null);
});
const row = {
  name: "SAUMON | SALMON",
  merchant_name: "Marché",
  current_price: 5,
  original_price: 10,
  valid_from: "2026-01-01",
  valid_to: "2026-01-08",
};
const now = Date.parse("2026-01-03");
test("classe les offres actives sans doublons", () => {
  const results = offers(
    [row, row, { ...row, merchant_name: "Épicerie", current_price: 4 }],
    now,
  );
  assert.deepEqual(
    results.map((r) => r.discount),
    [60, 50],
  );
  assert.equal(results[0].title, "Saumon");
  assert.equal(results[0].group, "Viandes et poissons");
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
  ])
    assert.equal(offers([{ ...row, ...change }], now).length, 0);
});
