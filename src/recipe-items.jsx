import React, { useEffect, useState } from "react";
import {
  Unlink,
  Plus,
  Trash2,
  ListCheck,
  ListPlus,
  RefreshCw,
} from "lucide-react";
import {
  blankRow,
  ingredientQuery,
  ingredientRows,
  lineText,
  refreshLink,
} from "./ingredients";
import { ParentSelect, useFoods } from "./foods.jsx";
import { rankedChoices, foodKey, suggestFoods } from "./foods.js";

const money = (n) => n.toFixed(2).replace(".", ",") + " $";
const date = (s) =>
  new Date(s).toLocaleDateString("fr-CA", {
    day: "numeric",
    month: "short",
    timeZone: "America/Toronto",
  });

function LinkControls({ row, change }) {
  const { foods, ready, save, failed } = useFoods();
  const food = foods.find((f) => f.id === row.link?.foodId);
  const [draft, setDraft] = useState(null);
  const [parentId, setParentId] = useState("");
  const name = draft ?? ingredientQuery(row.name);
  const key = foodKey(name);
  const existing = foods.find((f) => foodKey(f.name) === key);
  const foodSuggestions = suggestFoods(foods, name);
  const legacy = row.link && !row.link.foodId ? row.link : null;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  async function choose(foodId) {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      if (foodId === undefined)
        foodId = await save(null, name, legacy ? [legacy] : [], parentId);
      await change(foodId);
      setDraft(null);
    } catch (e) {
      setError(e.message || "Impossible de lier cet aliment.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <div className="food-target">
        {legacy && (
          <small>
            Ancien produit :{" "}
            {[legacy.title, legacy.unit, legacy.store]
              .filter(Boolean)
              .join(" · ")}
          </small>
        )}
        {failed ? (
          <small>Répertoire indisponible</small>
        ) : (
          <select
            aria-label={"Aliment pour " + (row.name || "cet ingrédient")}
            disabled={!ready || saving}
            value={food?.id || ""}
            onChange={(e) => {
              if (e.target.value) choose(e.target.value);
            }}
          >
            <option value="" disabled hidden>
              {!ready
                ? "Chargement…"
                : row.link?.foodId && !food
                  ? "Aliment indisponible"
                  : "Lier un aliment…"}
            </option>
            {foods.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label} ({f.products.length})
              </option>
            ))}
          </select>
        )}
        {food && (
          <small>
            {food.products.length
              ? [...new Set(food.products.map((p) => p.store))].join(" · ")
              : "Aucun produit lié pour le moment."}
          </small>
        )}
        {ready &&
          !row.link?.foodId &&
          row.name.trim() &&
          (draft === null ? (
            <>
              {foodSuggestions.length > 0 && (
                <div className="food-suggestions">
                  <small>Aliments suggérés</small>
                  {foodSuggestions.slice(0, 4).map((suggestion) => (
                    <button
                      type="button"
                      key={suggestion.id}
                      disabled={saving}
                      onClick={() => choose(suggestion.id)}
                    >
                      Lier « {suggestion.label || suggestion.name} »
                    </button>
                  ))}
                </div>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setParentId("");
                  setDraft(name);
                }}
              >
                <Plus /> Créer un aliment
              </button>
            </>
          ) : (
            <>
              <label className="new-food-name">
                Nom de l’aliment
                <input
                  autoFocus
                  value={draft}
                  maxLength={100}
                  disabled={saving}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => {
                    setDraft(e.target.value);
                    setError("");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      if (key) choose(existing?.id);
                    }
                  }}
                />
              </label>
              {!existing && (
                <ParentSelect value={parentId} onChange={setParentId} />
              )}
              <div className="row">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    setDraft(null);
                    setError("");
                  }}
                >
                  Annuler
                </button>
                <button
                  type="button"
                  disabled={saving || !key}
                  onClick={() => choose(existing?.id)}
                >
                  {existing
                    ? "Lier « " + existing.name + " »"
                    : legacy
                      ? "Créer et lier avec ce produit"
                      : "Créer et lier"}
                </button>
              </div>
            </>
          ))}
        {row.link && (
          <button type="button" disabled={saving} onClick={() => choose(null)}>
            <Unlink />
            {legacy ? "Retirer l’ancien lien" : "Délier l’aliment"}
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {saving && <small>Enregistrement…</small>}
    </>
  );
}

export function IngredientEditor({ rows, setRows }) {
  const { foods } = useFoods();
  function append() {
    setRows([...rows, blankRow()]);
    requestAnimationFrame(() =>
      document
        .querySelector(
          "dialog .ingredient:last-of-type .ingredient-fields input",
        )
        ?.focus(),
    );
  }
  function change(id, patch) {
    setRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    );
  }
  return (
    <div className="ingredients">
      <b>Ingrédients</b>
      <small className="ingredient-hint">
        Quantité et unité · Nom de l’ingrédient
      </small>
      {rows.map((r, index) => (
        <div className="ingredient" key={r.id}>
          <div className="ingredient-fields">
            <input
              aria-label={"Quantité " + (index + 1)}
              placeholder="Ex. 250 g"
              value={r.quantity}
              maxLength={100}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  e.currentTarget.nextElementSibling.focus();
                }
              }}
              onChange={(e) => change(r.id, { quantity: e.target.value })}
            />
            <input
              aria-label={"Ingrédient " + (index + 1)}
              required
              pattern=".*\S.*"
              placeholder="Ex. farine"
              value={r.name}
              maxLength={500}
              onChange={(e) =>
                change(r.id, { name: e.target.value, link: null })
              }
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (
                    r.name.trim() &&
                    index === rows.length - 1 &&
                    rows.length < 200
                  )
                    append();
                }
              }}
            />
            {rows.length > 1 && (
              <button
                type="button"
                aria-label={"Retirer l’ingrédient " + (index + 1)}
                onClick={() => setRows(rows.filter((x) => x.id !== r.id))}
              >
                <Trash2 />
              </button>
            )}
          </div>
          <LinkControls
            key={r.name}
            row={r}
            change={(foodId) =>
              change(r.id, {
                link: foodId ? { foodId } : null,
                ...(foodId && !r.name.trim()
                  ? { name: foods.find((f) => f.id === foodId).name }
                  : {}),
              })
            }
          />
        </div>
      ))}
      <button type="button" disabled={rows.length >= 200} onClick={append}>
        <Plus />
        Ajouter un ingrédient
      </button>
    </div>
  );
}

export function RecipeItems({ recipe, postal, stores, shopping, openList }) {
  const { foods, ready, failed } = useFoods();
  const [selections, select] = useState({});
  const rows = ingredientRows(recipe).map((row) => {
    const food = foods.find((f) => f.id === row.link?.foodId);
    const links = food?.products || [];
    return {
      ...row,
      food,
      choices: links.map((link) => ({
        link,
        key: JSON.stringify([row.id, link]),
      })),
    };
  });
  const [quotes, setQuotes] = useState({});
  const [revision, retry] = useState(0);
  const signature = JSON.stringify(
    rows.flatMap((r) => r.choices.map((c) => c.key)),
  );
  useEffect(() => {
    const controller = new AbortController();
    const jobs = rows.flatMap((r) => r.choices);
    setQuotes({});
    async function worker() {
      while (jobs.length && !controller.signal.aborted) {
        const row = jobs.shift();
        try {
          const result = await refreshLink(row.link, postal, controller.signal);
          if (!controller.signal.aborted)
            setQuotes((prev) => ({ ...prev, [row.key]: result }));
        } catch {
          if (!controller.signal.aborted)
            setQuotes((prev) => ({ ...prev, [row.key]: { failed: true } }));
        }
      }
    }
    worker();
    worker();
    worker();
    return () => controller.abort();
  }, [signature, postal, revision]);
  const resolved = rows.map((row) => {
    const choices = rankedChoices(
      row.choices.map((c) => ({ ...c, quote: quotes[c.key] })),
      stores,
    );
    const selected =
      choices.find((c) => c.key === selections[row.id]) || choices[0];
    return {
      ...row,
      choices,
      selected,
      loading:
        (!ready && !failed && !!row.link?.foodId) ||
        choices.some((c) => !c.quote),
    };
  });
  const products = resolved.map((row) => {
    const q = row.selected?.quote;
    return row.selected
      ? {
          ...row.selected.link,
          note: lineText(row),
          price: q?.flyer?.price ?? q?.price?.price ?? null,
        }
      : { title: lineText(row) };
  });
  const missing = products.filter((p) => !shopping.has(p));
  const pending = resolved.some((r) => r.loading);
  function addMissing() {
    const seen = new Set();
    for (const p of missing) {
      const key = JSON.stringify([p.title, p.unit, p.store]);
      if (!seen.has(key)) shopping.add(p);
      seen.add(key);
    }
  }
  return (
    <div className="ingredients recipe-ingredients">
      {rows.some((r) => r.choices.length) && (
        <button
          type="button"
          disabled={pending}
          onClick={() => retry(revision + 1)}
        >
          <RefreshCw />
          Vérifier les prix
        </button>
      )}
      {resolved.map((row, index) => {
        const link = row.selected?.link,
          q = row.selected?.quote,
          price = q?.price,
          flyer = q?.flyer;
        const added = shopping.has(products[index]);
        return (
          <div className="ingredient" key={row.id}>
            <b>{lineText(row)}</b>
            {(row.food && row.choices.length > 0 || link) && (
              <details className="recipe-deals">
                <summary>
                  {row.food && row.choices.length > 0
                    ? "Produits et rabais"
                    : "Voir le rabais"}
                </summary>
                {row.food && row.choices.length > 0 && (
                  <div className="food-options">
                    <small>
                      {row.food.name} · Choisis un produit pour la liste
                    </small>
                    {row.choices.map((c) => {
                      const price = c.quote?.flyer || c.quote?.price;
                      const discount = c.quote?.flyer || price?.discounted;
                      return (
                        <button
                          type="button"
                          key={c.key}
                          aria-pressed={c.key === row.selected.key}
                          onClick={() =>
                            select((prev) => ({ ...prev, [row.id]: c.key }))
                          }
                        >
                          <span>
                            {c.link.store} · {c.link.title}
                            <small>{c.link.unit}</small>
                          </span>
                          <span>
                            {price
                              ? money(price.price)
                              : c.quote
                                ? "Prix inconnu"
                                : "…"}
                            {discount && <small>En rabais</small>}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
                {link && (
                  <>
                    <small>
                      {[link.title, link.unit, link.store]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                    {!q ? (
                      <small>Vérification du prix…</small>
                    ) : flyer ? (
                      <a
                        className="deal-link"
                        target="_blank"
                        rel="noreferrer"
                        href={
                          "https://flipp.com/fr-ca/flyer/" +
                          flyer.flyer +
                          "?postal_code=" +
                          postal +
                          "&item_id=" +
                          flyer.id
                        }
                      >
                        −{flyer.discount} % · {money(flyer.price)} jusqu’au{" "}
                        {date(flyer.end)}
                      </a>
                    ) : price ? (
                      <a
                        className="deal-link"
                        target="_blank"
                        rel="noreferrer"
                        href={
                          "https://epiceries.ca/view?i=" +
                          encodeURIComponent(link.productId)
                        }
                      >
                        {price.discounted ? "En rabais" : "Prix courant"} ·{" "}
                        {money(price.price)} · {date(price.date)}
                      </a>
                    ) : (
                      <small>
                        {q.failed
                          ? "Prix indisponible"
                          : "Aucun prix récent trouvé"}
                      </small>
                    )}
                  </>
                )}
              </details>
            )}
            <button
              type="button"
              className="item-add"
              aria-label={added ? "Voir ma liste" : "Ajouter à la liste"}
              title={added ? "Voir ma liste" : "Ajouter à la liste"}
              disabled={!shopping.ready}
              onClick={() =>
                added ? openList() : shopping.add(products[index])
              }
            >
              {added ? (
                <ListCheck aria-hidden="true" />
              ) : (
                <ListPlus aria-hidden="true" />
              )}
            </button>
          </div>
        );
      })}
      <button
        className="primary"
        disabled={!shopping.ready}
        onClick={missing.length ? addMissing : openList}
      >
        {missing.length
          ? "Ajouter tous les ingrédients à la liste"
          : "Voir ma liste"}
      </button>
    </div>
  );
}
