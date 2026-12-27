import React, { useState, useEffect, useContext, createContext } from "react";
import {
  Apple,
  Plus,
  Search,
  Check,
  Trash2,
  X,
  Package,
  ListPlus,
  CircleCheck,
} from "lucide-react";
import { saveFood, deleteFood, watchFoods } from "./cloud";
import { productLink, searchIngredient, lookupLinkImage } from "./ingredients";
import {
  foodKey,
  sameProduct,
  suggestions,
  groupFoods,
  foodsForProduct,
} from "./foods";

const Context = createContext(null);
export const useFoods = () => useContext(Context);
export const FoodProvider = Context.Provider;
export function useFoodDirectory(uid) {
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
  const foods = React.useMemo(() => {
    if (!uid || data?.uid !== uid) return [];
    return groupFoods(data.items).flatMap(({ food, children }) => [
      { ...food, parentId: "", label: food.name },
      ...children.map((child) => ({
        ...child,
        label: food.name + " › " + child.name,
      })),
    ]);
  }, [data, uid]);
  async function save(id, name, products, parentId = "") {
    name = name.trim();
    if (!foodKey(name)) throw Error("Entre un nom d’aliment.");
    if (foods.some((f) => f.id !== id && foodKey(f.name) === foodKey(name)))
      throw Error("Cet aliment existe déjà. Choisis-le dans la liste.");
    if (products.length > 100)
      throw Error("Limite de 100 produits par aliment.");
    if (
      parentId &&
      (parentId === id ||
        foods.some((f) => f.parentId === id) ||
        !foods.some((f) => f.id === parentId && !f.parentId))
    )
      throw Error("Choisis un aliment principal disponible.");
    try {
      return await saveFood(uid, id, name, products, parentId);
    } catch {
      throw Error(
        "Impossible d’enregistrer cet aliment. Vérifie ta connexion.",
      );
    }
  }
  return { uid, foods, save, ready: !!uid && data?.uid === uid, failed };
}

export function ParentSelect({ value, onChange, exclude }) {
  const { foods } = useFoods();
  const options = foods.filter((f) => !f.parentId && f.id !== exclude);
  if (!options.length && !value) return null;
  return (
    <label className="parent-select">
      Aliment principal
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Aucun (aliment indépendant)</option>
        {options.map((f) => (
          <option key={f.id} value={f.id}>
            {f.name}
          </option>
        ))}
      </select>
    </label>
  );
}

function FoodCard({ food, edit, postal, openProduct, shopping, openList }) {
  const [preview, setPreview] = useState(null);
  const timer = React.useRef();
  const id = React.useId();
  useEffect(() => () => clearTimeout(timer.current), []);

  function schedule(card) {
    if (!food.products.length) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const rect = card.getBoundingClientRect();
      const below = window.innerHeight - rect.bottom;
      const above = below < 280 && rect.top > below;
      const width = Math.min(340, document.documentElement.clientWidth - 24);
      const left = Math.max(
        12,
        Math.min(rect.left, document.documentElement.clientWidth - width - 12),
      );
      setPreview({
        [above ? "bottom" : "top"]: "100%",
        left: left - rect.left,
        width,
        maxHeight: Math.min(320, (above ? rect.top : below) - 12),
      });
    }, 1000);
  }
  function hide() {
    clearTimeout(timer.current);
    setPreview(null);
  }
  const { name, products } = food;
  const listItem = { title: name, foodId: food.id };
  const added = shopping.has(listItem);
  return (
    <div
      className="food-card"
      onPointerEnter={(e) => {
        if (e.pointerType !== "touch") schedule(e.currentTarget);
      }}
      onPointerLeave={hide}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) hide();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") hide();
      }}
    >
      <button
        className="card"
        aria-controls={preview ? id : undefined}
        onFocus={(e) => {
          if (e.currentTarget.matches(":focus-visible"))
            schedule(e.currentTarget.parentElement);
        }}
        onClick={() => {
          hide();
          edit(food);
        }}
      >
        <Apple />
        <b>{name}</b>
        <small>
          {products.length
            ? products.length +
              " produit" +
              (products.length > 1 ? "s" : "") +
              " · " +
              [...new Set(products.map((p) => p.store))].join(", ")
            : "Aucun produit lié"}
        </small>
      </button>
      <button
        className="add-list food-add-list"
        disabled={!shopping.ready}
        aria-label={
          added ? "Ouvrir ma liste" : "Ajouter l’aliment à ma liste"
        }
        title={added ? "Dans ma liste" : "Ajouter l’aliment à ma liste"}
        onClick={() => (added ? openList() : shopping.add(listItem))}
      >
        {added ? <CircleCheck /> : <ListPlus />}
        {added ? "Dans ma liste" : "Ajouter à ma liste"}
      </button>
      {preview && (
        <div
          role="group"
          aria-label={"Produits associés à " + name}
          id={id}
          className="food-preview"
          style={preview}
        >
          <strong>Produits associés à {name}</strong>
          <ul>
            {products.map((product, index) => (
              <li key={JSON.stringify([index, product, postal])}>
                <button
                  type="button"
                  aria-haspopup="dialog"
                  onClick={() => {
                    hide();
                    openProduct(product);
                  }}
                >
                  <ProductPhoto
                    src={product.image}
                    link={product}
                    postal={postal}
                  />
                  <span>
                    {product.title}
                    <small>
                      {[product.store, product.unit]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function FoodLibrary({
  loginButton,
  edit,
  term,
  setTerm,
  postal,
  openProduct,
  shopping,
  openList,
}) {
  const { uid, foods, ready, failed } = useFoods();
  const visible = groupFoods(foods, term);
  const card = (food) => (
    <FoodCard
      key={food.id}
      food={food}
      edit={edit}
      postal={postal}
      openProduct={openProduct}
      shopping={shopping}
      openList={openList}
    />
  );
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
            {visible.map(({ food, children }) => (
              <div key={food.id} className="food-family">
                {card(food)}
                {children.length > 0 && (
                  <div className="food-varieties">{children.map(card)}</div>
                )}
                <button
                  className="add-variety"
                  onClick={() => edit({ parentId: food.id })}
                  aria-label={"Ajouter une variété de " + food.name}
                >
                  <Plus /> Ajouter une variété
                </button>
              </div>
            ))}
          </div>
          {!visible.length && <p>Aucun aliment trouvé.</p>}
        </>
      )}
    </>
  );
}

export function foodFromProduct(item) {
  return {
    name: item.title.split(" · ")[0].slice(0, 100),
    products: [productLink(item, item.query || item.title.slice(0, 100))],
  };
}

export function FromProduct({ item, edit, loginButton, expanded = false }) {
  const { uid, foods, ready, failed } = useFoods();
  const [open, setOpen] = useState(expanded);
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
  const draft = foodFromProduct(item);
  const [link] = draft.products;
  const linkedFoods = foodsForProduct(link, foods);
  return (
    <div className="food-target">
      {linkedFoods.length > 0 && (
        <p className="food-linked" role="status">
          Aliment déjà lié · {linkedFoods.map((food) => food.label).join(" · ")}
        </p>
      )}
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
                {f.label}
                {linked ? " · déjà lié" : ""}
              </option>
            );
          })}
        </select>
      )}
      {!linkedFoods.length && (
        <button onClick={() => edit(draft)}>
          <Plus />
          Créer un aliment à partir de ce produit
        </button>
      )}
    </div>
  );
}

export function ProductPhoto({ src, link, postal }) {
  const ref = React.useRef(null);
  const [image, setImage] = useState(src);
  const [failed, setFailed] = useState(null);
  useEffect(() => {
    if (!link || (src && failed !== src)) return;
    const controller = new AbortController();
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      lookupLinkImage(link, postal, controller.signal)
        .then((url) => {
          if (!controller.signal.aborted) setImage(url);
        })
        .catch(() => {});
    });
    observer.observe(ref.current);
    return () => {
      observer.disconnect();
      controller.abort();
    };
  }, [link, postal, src, failed]);
  return (
    <span ref={ref} className="suggestion-photo" aria-hidden="true">
      {image && failed !== image ? (
        <img
          src={image}
          alt=""
          loading="lazy"
          onError={() => setFailed(image)}
        />
      ) : (
        <Package />
      )}
    </span>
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
                <ProductPhoto key={p.image} src={p.image} />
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
  const { uid, foods, save } = useFoods();
  const [parentId, setParentId] = useState(food.parentId || "");
  const hasChildren = !!food.id && foods.some((f) => f.parentId === food.id);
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
      else await save(food.id, name, products, parentId);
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
          {hasChildren ? (
            <p>
              Déplace les variétés de cet aliment avant de le classer ou de le
              supprimer.
            </p>
          ) : (
            <ParentSelect
              value={parentId}
              onChange={setParentId}
              exclude={food.id}
            />
          )}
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
          {food.id && (
            <button
              className="food-trigger"
              disabled={!suggest && name.trim().length < 2}
              onClick={() => show(!suggest)}
            >
              <Search />
              {suggest ? "Fermer les suggestions" : "Suggérer des produits"}
            </button>
          )}
          {food.id && suggest && (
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
          ) : food.id && !used && !hasChildren ? (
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
            disabled={
              busy || !name.trim() || (confirm && (used || hasChildren))
            }
          >
            {confirm ? "Confirmer la suppression" : "Enregistrer"}
          </button>
        </div>
      </div>
    </div>
  );
}
