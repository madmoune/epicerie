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
      <div className="link-actions">
        <button
          type="button"
          disabled={saving || !row.name.trim()}
          onClick={() => toggle(!open)}
        >
          <Link2 />
          {row.link ? "Changer le produit" : "Lier un produit"}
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
          {r.link && (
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
            change={(link) => change(r.id, { link })}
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
  const rows = ingredientRows(recipe);
  const [quotes, setQuotes] = useState({});
  const [revision, retry] = useState(0);
  const signature = JSON.stringify(rows.map((r) => [r.id, r.link]));
  useEffect(() => {
    const controller = new AbortController();
    const jobs = rows.filter((r) => r.link);
    setQuotes({});
    async function worker() {
      while (jobs.length && !controller.signal.aborted) {
        const row = jobs.shift();
        try {
          const result = await refreshLink(row.link, postal, controller.signal);
          if (!controller.signal.aborted)
            setQuotes((prev) => ({ ...prev, [row.id]: result }));
        } catch {
          if (!controller.signal.aborted)
            setQuotes((prev) => ({ ...prev, [row.id]: { failed: true } }));
        }
      }
    }
    worker();
    worker();
    worker();
    return () => controller.abort();
  }, [signature, postal, revision]);
  const products = rows.map((row) => {
    const q = quotes[row.id];
    return row.link
      ? {
          ...row.link,
          note: lineText(row),
          price: q?.flyer?.price ?? q?.price?.price ?? null,
        }
      : { title: lineText(row) };
  });
  const missing = products.filter((p) => !shopping.has(p));
  const pending = rows.some((r) => r.link && !quotes[r.id]);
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
        {rows.some((r) => r.link) && (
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
      {rows.map((row, index) => {
        const link = row.link,
          q = link && quotes[row.id],
          price = q?.price,
          flyer = q?.flyer;
        const added = shopping.has(products[index]);
        const alternatives = q?.prices?.filter(
          (p) =>
            p.store !== link.store &&
            p.discounted &&
            (!stores.length || stores.includes(p.store)),
        );
        return (
          <div className="ingredient" key={row.id}>
            <b>{lineText(row)}</b>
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
                {alternatives?.map((p) => (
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
              disabled={!shopping.ready || (link && !q)}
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
