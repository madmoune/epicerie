import React, { useState, useEffect, useContext, createContext } from "react";
import { Apple, Plus, Search, Check, Trash2, X } from "lucide-react";
import { saveFood, deleteFood, watchFoods } from "./cloud";
import { productLink, searchIngredient } from "./ingredients";
import { foodKey, sameProduct, suggestions } from "./foods";

const Context = createContext(null);
export const useFoods = () => useContext(Context);
export function FoodProvider({ uid, children }) {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setData(null);
    setFailed(false);
    if (uid)
      return watchFoods(
        uid,
        (items) => setData({ uid, items }),
        () => setFailed(true),
      );
  }, [uid]);
  const foods = data?.uid === uid && uid ? data.items : [];
  async function save(id, name, products) {
    name = name.trim();
    if (!foodKey(name)) throw Error("Entre un nom d’aliment.");
    if (foods.some((f) => f.id !== id && foodKey(f.name) === foodKey(name)))
      throw Error("Cet aliment existe déjà. Choisis-le dans la liste.");
    if (products.length > 100)
      throw Error("Limite de 100 produits par aliment.");
    try {
      return await saveFood(uid, id, name, products);
    } catch {
      throw Error(
        "Impossible d’enregistrer cet aliment. Vérifie ta connexion.",
      );
    }
  }
  return (
    <Context.Provider
      value={{ uid, foods, save, ready: !!uid && data?.uid === uid, failed }}
    >
      {children}
    </Context.Provider>
  );
}

export function FoodLibrary({ loginButton, edit }) {
  const { uid, foods, ready, failed } = useFoods();
  const [term, setTerm] = useState("");
  const visible = foods.filter((f) => foodKey(f.name).includes(foodKey(term)));
  if (!uid)
    return (
      <div className="empty">
        <Apple />
        <h2>Mes aliments</h2>
        <p>
          Connecte-toi pour regrouper les produits de différentes épiceries et
          les utiliser dans tes recettes.
        </p>
        {loginButton}
      </div>
    );
  return (
    <>
      <div className="toolbar">
        <h2>
          Mes aliments <sup>{foods.length}</sup>
        </h2>
        <button className="primary" disabled={!ready} onClick={() => edit({})}>
          <Plus />
          Créer un aliment
        </button>
      </div>
      {failed ? (
        <p role="alert">Impossible de charger tes aliments.</p>
      ) : !ready ? (
        <p>Chargement…</p>
      ) : !foods.length ? (
        <div className="empty">
          <Apple />
          <h2>Un aliment, plusieurs épiceries</h2>
          <p>
            Crée « Chou-fleur », puis choisis les produits qui te conviennent.
            Tu peux aussi les ajouter plus tard.
          </p>
        </div>
      ) : (
        <>
          <input
            type="search"
            aria-label="Rechercher un aliment"
            placeholder="Rechercher un aliment…"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
          />
          <div className="grid food-grid">
            {visible.map((f) => (
              <button className="card" key={f.id} onClick={() => edit(f)}>
                <Apple />
                <b>{f.name}</b>
                <small>
                  {f.products.length
                    ? f.products.length +
                      " produit" +
                      (f.products.length > 1 ? "s" : "") +
                      " · " +
                      [...new Set(f.products.map((p) => p.store))].join(", ")
                    : "Aucun produit lié"}
                </small>
              </button>
            ))}
          </div>
          {!visible.length && <p>Aucun aliment trouvé.</p>}
        </>
      )}
    </>
  );
}

export function FromProduct({ item, edit, loginButton, expanded = false }) {
  const { uid, foods, ready, failed } = useFoods();
  const [open, setOpen] = useState(expanded);
  const link = productLink(item, item.query || item.title.slice(0, 100));
  if (!open)
    return (
      <button className="food-trigger" onClick={() => setOpen(true)}>
        <Apple />
        Associer à un aliment
      </button>
    );
  if (!uid)
    return (
      <div className="food-target">
        Connecte-toi pour ajouter ce produit à un aliment ou en créer un.
        {loginButton}
      </div>
    );
  if (!ready) return <p>{failed ? "Aliments indisponibles" : "Chargement…"}</p>;
  return (
    <div className="food-target">
      {foods.length > 0 && (
        <select
          aria-label="Choisir un aliment existant"
          value=""
          onChange={(e) => {
            const food = foods.find((f) => f.id === e.target.value);
            if (food) edit({ ...food, products: [...food.products, link] });
          }}
        >
          <option value="">Ajouter à un aliment existant…</option>
          {foods.map((f) => {
            const linked = f.products.some((p) => sameProduct(p, link));
            return (
              <option key={f.id} value={f.id} disabled={linked}>
                {f.name}
                {linked ? " · déjà lié" : ""}
              </option>
            );
          })}
        </select>
      )}
      <button
        onClick={() =>
          edit({
            name: item.title.split(" · ")[0].slice(0, 100),
            products: [link],
          })
        }
      >
        <Plus />
        Créer un aliment à partir de ce produit
      </button>
    </div>
  );
}

function Suggestions({ name, products, toggle, postal, stores }) {
  const [term, setTerm] = useState(name);
  const [query, search] = useState(name);
  const [results, setResults] = useState(null);
  const [store, select] = useState("");
  const [limit, more] = useState(10);
  useEffect(() => {
    const controller = new AbortController();
    setResults(null);
    select("");
    more(10);
    const q = query.replace(/^chou[\s-]*fleur(s?)$/i, "chou-fleur$1");
    searchIngredient(q, postal, [], controller.signal)
      .then((data) => {
        if (!controller.signal.aborted)
          setResults({ ...data, items: suggestions(data.items, q) });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setResults({ items: [], partial: true });
      });
    return () => controller.abort();
  }, [query, postal]);
  const options = [...new Set(results?.items.map((p) => p.store))].sort(
    (a, b) =>
      Number(stores.includes(b)) - Number(stores.includes(a)) ||
      a.localeCompare(b, "fr"),
  );
  const items = results?.items.filter((p) => !store || store === p.store) || [];
  return (
    <div className="picker">
      <form
        className="lookup"
        onSubmit={(e) => {
          e.preventDefault();
          if (term.trim().length >= 2) search(term.trim());
        }}
      >
        <input
          aria-label="Rechercher des produits à associer"
          value={term}
          maxLength={100}
          onChange={(e) => setTerm(e.target.value)}
        />
        <button
          className="primary"
          aria-label="Rechercher"
          disabled={term.trim().length < 2}
        >
          <Search />
        </button>
      </form>
      {results?.partial && (
        <small>Certains résultats sont indisponibles.</small>
      )}
      {!results ? (
        <p>Recherche sur Flipp et épiceries.ca…</p>
      ) : !items.length ? (
        <p>Aucun résultat. Essaie un autre mot.</p>
      ) : (
        <>
          <select
            aria-label="Filtrer les suggestions par épicerie"
            value={store}
            onChange={(e) => {
              select(e.target.value);
              more(10);
            }}
          >
            <option value="">Toutes les épiceries</option>
            {options.map((s) => (
              <option value={s} key={s}>
                {s}
                {stores.includes(s) ? " ★" : ""}
              </option>
            ))}
          </select>
          {items.slice(0, limit).map((p) => {
            const link = productLink(p, query),
              selected = products.some((x) => sameProduct(x, link));
            return (
              <button
                className="pick-product"
                key={p.id}
                aria-pressed={selected}
                onClick={() => toggle(link)}
              >
                <span>
                  {p.title}
                  <small>
                    {[
                      p.store,
                      p.unit,
                      p.price.toFixed(2).replace(".", ",") + " $",
                      p.regular ? "Prix courant" : "En rabais",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                </span>
                {selected ? <Check /> : <Plus />}
              </button>
            );
          })}
          {limit < items.length && (
            <button onClick={() => more(limit + 10)}>
              Voir plus de produits
            </button>
          )}
        </>
      )}
    </div>
  );
}

export function FoodEditor({ food, postal, stores, close, recipes }) {
  const { uid, save } = useFoods();
  const [name, rename] = useState(food.name || "");
  const [products, setProducts] = useState(food.products || []);
  const [suggest, show] = useState(false);
  const [confirm, ask] = useState(false);
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const used = recipes.some((r) =>
    r.rows?.some((row) => row.link?.foodId === food.id),
  );
  function toggle(link) {
    setProducts((prev) =>
      prev.some((p) => sameProduct(p, link))
        ? prev.filter((p) => !sameProduct(p, link))
        : [...prev, link],
    );
  }
  async function commit() {
    wait(true);
    fail("");
    try {
      if (confirm) await deleteFood(uid, food.id);
      else await save(food.id, name, products);
      close();
    } catch (e) {
      fail(confirm ? "Suppression impossible." : e.message);
      wait(false);
    }
  }
  return (
    <div className="food-editor">
      <h2>
        {confirm
          ? "Supprimer cet aliment ?"
          : food.id
            ? "Modifier l’aliment"
            : "Créer un aliment"}
      </h2>
      {confirm ? (
        <p>« {food.name} » et ses associations seront supprimés.</p>
      ) : (
        <>
          <label>
            Nom de l’aliment
            <input
              autoFocus
              maxLength={100}
              placeholder="Ex. Chou-fleur"
              value={name}
              onChange={(e) => rename(e.target.value)}
            />
          </label>
          <b>Produits liés ({products.length})</b>
          {!products.length && (
            <p>Tu peux enregistrer cet aliment sans produit.</p>
          )}
          {products.map((p, k) => (
            <div className="food-link" key={k}>
              <span>
                {p.title}
                <small>{[p.store, p.unit].filter(Boolean).join(" · ")}</small>
              </span>
              <button
                aria-label={"Délier " + p.title + " chez " + p.store}
                onClick={() => toggle(p)}
              >
                <X />
              </button>
            </div>
          ))}
          <button
            className="food-trigger"
            disabled={!suggest && name.trim().length < 2}
            onClick={() => show(!suggest)}
          >
            <Search />
            {suggest ? "Fermer les suggestions" : "Suggérer des produits"}
          </button>
          {suggest && (
            <Suggestions
              name={name.trim()}
              products={products}
              toggle={toggle}
              postal={postal}
              stores={stores}
            />
          )}
        </>
      )}
      <div className="food-actions">
        {error && <p role="alert">{error}</p>}
        {food.id && used && !confirm && (
          <small>
            Utilisé dans tes recettes. Délie cet aliment avant de le supprimer.
          </small>
        )}
        <div className="row">
          {confirm ? (
            <button onClick={() => ask(false)}>Annuler</button>
          ) : food.id && !used ? (
            <button className="danger" onClick={() => ask(true)}>
              <Trash2 />
              Supprimer
            </button>
          ) : (
            <button onClick={close}>Annuler</button>
          )}
          <button
            className="primary"
            onClick={commit}
            disabled={busy || !name.trim()}
          >
            {confirm ? "Confirmer la suppression" : "Enregistrer"}
          </button>
        </div>
      </div>
    </div>
  );
}
