import React, { useEffect, useState } from "react";
import {
  Link2,
  Unlink,
  Plus,
  Trash2,
  Search,
  Check,
  X,
  RefreshCw,
} from "lucide-react";
import {
  blankRow,
  ingredientQuery,
  ingredientRows,
  lineText,
  productLink,
  refreshLink,
  searchIngredient,
} from "./ingredients";
import { linkIngredient } from "./cloud";
import { useFoods } from "./foods.jsx";
import { rankedChoices, foodKey } from "./foods.js";

const money = (n) => n.toFixed(2).replace(".", ",") + " $";
const date = (s) =>
  new Date(s).toLocaleDateString("fr-CA", {
    day: "numeric",
    month: "short",
    timeZone: "America/Toronto",
  });

function Picker({ row, postal, stores, choose, cancel }) {
  const [term, setTerm] = useState(
    row.link?.query || ingredientQuery(row.name),
  );
  const [request, run] = useState(null);
  const [results, setResults] = useState(null);
  const [limit, more] = useState(8);
  const [all, setAll] = useState(false);
  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    setResults(null);
    more(8);
    searchIngredient(request.term, postal, all ? [] : stores, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setResults(data);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setResults({ items: [], partial: true });
      });
    return () => controller.abort();
  }, [request, postal, stores, all]);
  function search() {
    if (term.trim().length >= 2) run({ term: term.trim() });
  }
  return (
    <div className="picker">
      <div className="row">
        <b>Choisir un produit</b>
        <button type="button" aria-label="Fermer la recherche" onClick={cancel}>
          <X />
        </button>
      </div>
      <div className="lookup">
        <input
          autoFocus
          aria-label="Produit à chercher"
          value={term}
          maxLength={100}
          onChange={(e) => setTerm(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              search();
            }
          }}
        />
        <button
          type="button"
          className="primary"
          disabled={term.trim().length < 2}
          onClick={search}
          aria-label="Chercher les produits"
        >
          <Search />
        </button>
      </div>
      <small>
        Recherche sur Flipp et épiceries.ca
        {stores.length && !all ? " dans tes épiceries" : ""}.
      </small>
      {stores.length > 0 && (
        <button type="button" onClick={() => setAll(!all)}>
          {all ? "Mes épiceries" : "Toutes les épiceries"}
        </button>
      )}
      {request && !results && <p role="status">Recherche en cours…</p>}
      {results?.partial && <p>Certains résultats sont indisponibles.</p>}
      {results && !results.items.length && (
        <p>Aucun produit trouvé. Essaie un nom plus court.</p>
      )}
      {results?.items.slice(0, limit).map((p) => (
        <button
          className="pick-product"
          type="button"
          key={p.id}
          onClick={() => choose(productLink(p, request.term))}
        >
          <span>
            {p.title}
            <small>
              {p.store} · {p.unit} {p.flyer ? "Flipp" : ""}
              {p.productId ? " épiceries.ca" : ""}
            </small>
          </span>
          <span>
            {money(p.price)}
            <small>
              {p.regular
                ? "Prix courant"
                : p.discount
                  ? "−" + p.discount + " %"
                  : "En rabais"}
            </small>
          </span>
        </button>
      ))}
      {results?.items.length > limit && (
        <button type="button" onClick={() => more(limit + 8)}>
          Voir plus de produits
        </button>
      )}
    </div>
  );
}

function LinkControls({ row, postal, stores, change }) {
  const { foods, ready, save, failed } = useFoods();
  const food = foods.find((f) => f.id === row.link?.foodId);
  const name = ingredientQuery(row.name);
  const existing = foods.find((f) => foodKey(f.name) === foodKey(name));
  const [open, toggle] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  async function choose(link) {
    if (saving) return;
    setSaving(true);
    setError(false);
    try {
      await change(link);
      toggle(false);
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <div className="food-target">
        {failed ? (
          <small>Répertoire indisponible</small>
        ) : (
          <select
            aria-label={"Aliment pour " + (row.name || "cet ingrédient")}
            disabled={!ready || saving}
            value={food?.id || ""}
            onChange={(e) => {
              if (e.target.value) choose({ foodId: e.target.value });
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
                {f.name} ({f.products.length})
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
        {ready && !row.link?.foodId && name && (
          <button
            type="button"
            disabled={saving}
            onClick={async () => {
              if (existing) return choose({ foodId: existing.id });
              setSaving(true);
              setError(false);
              try {
                const foodId = await save(
                  null,
                  name,
                  row.link ? [row.link] : [],
                );
                await change({ foodId });
                toggle(false);
              } catch {
                setError(true);
              } finally {
                setSaving(false);
              }
            }}
          >
            {existing ? "Lier" : "Créer et lier"} « {existing?.name || name} »
            {row.link && !existing ? " avec ce produit" : ""}
          </button>
        )}
      </div>
      <div className="link-actions">
        <button
          type="button"
          disabled={saving || !row.name.trim()}
          onClick={() => toggle(!open)}
        >
          <Link2 />
          {row.link?.foodId
            ? "Remplacer par un produit"
            : row.link
              ? "Changer le produit"
              : "Lier un produit"}
        </button>
        {row.link && (
          <button type="button" disabled={saving} onClick={() => choose(null)}>
            <Unlink />
            Délier
          </button>
        )}
      </div>
      {error && (
        <p role="alert">
          Lien non enregistré. Vérifie ta connexion puis réessaie.
        </p>
      )}
      {saving ? (
        <small>Enregistrement…</small>
      ) : (
        open && (
          <Picker
            row={row}
            postal={postal}
            stores={stores}
            choose={choose}
            cancel={() => toggle(false)}
          />
        )
      )}
    </>
  );
}

export function IngredientEditor({ rows, setRows, postal, stores }) {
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
          {r.link && !r.link.foodId && (
            <small>
              {[r.link.title, r.link.unit, r.link.store]
                .filter(Boolean)
                .join(" · ")}
            </small>
          )}
          <LinkControls
            row={r}
            postal={postal}
            stores={stores}
            change={(link) =>
              change(r.id, {
                link,
                ...(link?.foodId && !r.name.trim()
                  ? { name: foods.find((f) => f.id === link.foodId).name }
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
    const links = row.link?.foodId
      ? food?.products || []
      : row.link
        ? [row.link]
        : [];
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
    <div className="ingredients">
      <div className="row">
        <h3>Ingrédients</h3>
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
      </div>
      {resolved.map((row, index) => {
        const link = row.selected?.link,
          q = row.selected?.quote,
          price = q?.price,
          flyer = q?.flyer;
        const added = shopping.has(products[index]);
        const alternatives =
          !row.food &&
          q?.prices?.filter(
            (p) =>
              p.store !== link.store &&
              p.discounted &&
              (!stores.length || stores.includes(p.store)),
          );
        return (
          <div className="ingredient" key={row.id}>
            <b>{lineText(row)}</b>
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
                {alternatives &&
                  alternatives.map((p) => (
                    <small key={p.store}>
                      En rabais chez {p.store} · {money(p.price)} {p.size}
                    </small>
                  ))}
              </>
            )}
            <LinkControls
              row={row}
              postal={postal}
              stores={stores}
              change={(link) =>
                linkIngredient(shopping.uid, recipe.id, row, link)
              }
            />
            <button
              type="button"
              className="item-add"
              disabled={!shopping.ready || row.loading}
              onClick={() =>
                added ? openList() : shopping.add(products[index])
              }
            >
              {added ? (
                <>
                  <Check />
                  Dans ma liste
                </>
              ) : (
                <>
                  <Plus />
                  Ajouter à la liste
                </>
              )}
            </button>
          </div>
        );
      })}
      <button
        className="primary"
        disabled={pending || !shopping.ready}
        onClick={missing.length ? addMissing : openList}
      >
        {missing.length ? "Ajouter les ingrédients manquants" : "Voir ma liste"}
      </button>
    </div>
  );
}
