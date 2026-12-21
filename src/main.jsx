import React, { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  ShoppingBasket,
  Tag,
  BookOpen,
  Heart,
  MapPin,
  ChevronDown,
  UserRound,
  Search,
  LayoutGrid,
  Apple,
  Beef,
  Milk,
  Croissant,
  Package,
  Snowflake,
  Store,
  ArrowDownUp,
  X,
  ExternalLink,
  CalendarDays,
  Plus,
  ChefHat,
  ArrowRight,
  Clock,
  Users,
  LogOut,
} from "lucide-react";
import { groups, loadDeals, normalize, isGrocer } from "./deals";
import { onlineDeals, comparePrices } from "./epiceries";
import { auth, login, logout, watch, save, remove } from "./cloud";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/fraunces";
import "./style.css";

const money = (n) => n.toFixed(2).replace(".", ",") + " $";
const date = (s) =>
  new Date(Date.parse(s) - 1).toLocaleDateString("fr-CA", {
    day: "numeric",
    month: "short",
    timeZone: "America/Toronto",
  });
const format = (p) => p.slice(0, 3) + " " + p.slice(3);
const categories = ["Tout", ...Object.keys(groups)];
const icons = [LayoutGrid, Apple, Beef, Milk, Croissant, Package, Snowflake];
const cities = {
  Montréal: "H2X1Y4",
  Québec: "G1R4P5",
  Laval: "H7N1H8",
  Gatineau: "J8X3Y9",
  Sherbrooke: "J1H5H9",
  "Trois-Rivières": "G9A5H3",
};
const city = (p) =>
  Object.keys(cities).find((c) => cities[c] === p) || format(p);
const tabs = ["Rabais", "Mes recettes", "Favoris"];
function Modal({ close, children }) {
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <section>
        <button className="round close" aria-label="Fermer" onClick={close}>
          <X />
        </button>
        {children}
      </section>
    </dialog>
  );
}
function Filter({ icon: Icon, value, options, set, label }) {
  return (
    <label className="filter">
      <Icon />
      {value}
      <ChevronDown />
      <select
        aria-label={label}
        value={value}
        onChange={(e) => set(e.target.value)}
      >
        {options.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
    </label>
  );
}
const keepFavorite = (f) => f.productId || Date.parse(f.end) > Date.now();
function Comparison({ id }) {
  const [prices, setPrices] = useState(null);
  useEffect(() => {
    const c = new AbortController();
    comparePrices(id, c.signal)
      .then((p) => {
        if (!c.signal.aborted) setPrices(p);
      })
      .catch(() => {
        if (!c.signal.aborted) setPrices([]);
      });
    return () => c.abort();
  }, [id]);
  return (
    <>
      <h3>Prix relevés par épiceries.ca</h3>
      {!prices ? (
        <p>Chargement des prix…</p>
      ) : !prices.length ? (
        <p>Comparaison indisponible pour le moment.</p>
      ) : (
        prices.map((p) => (
          <div className="comparison" key={p.store}>
            <span>
              {p.store} · {p.size} · {date(p.date)}
            </span>
            <b>
              {money(p.price)}
              {Number.isFinite(p.unitPrice?.value) && (
                <small>
                  {" "}
                  · {money(p.unitPrice.value)}/{p.unitPrice.unit}
                </small>
              )}
            </b>
          </div>
        ))
      )}
      <p>
        Relevés des 14 derniers jours au Québec. Vérifiez le format et le prix
        de votre succursale.
      </p>
      <a
        className="primary"
        target="_blank"
        rel="noreferrer"
        href={"https://epiceries.ca/view?i=" + encodeURIComponent(id)}
      >
        Voir l’historique sur épiceries.ca <ExternalLink />
      </a>
    </>
  );
}
function Product({ item: i, detail = false }) {
  const [broken, setBroken] = useState(null);
  const CategoryIcon = icons[categories.indexOf(i.group)] || ShoppingBasket;
  return (
    <>
      <div className="photo">
        <span className="badge">
          {i.productId ? "En rabais" : "−" + i.discount + " %"}
        </span>
        {i.image && broken !== i.image ? (
          <img
            loading={detail ? "eager" : "lazy"}
            src={i.image}
            alt=""
            onError={() => setBroken(i.image)}
          />
        ) : (
          <div className="missing-photo">
            <CategoryIcon />
            {i.group}
          </div>
        )}
      </div>
      <div className="info">
        <div className="store">
          <Store />
          {i.store}
        </div>
        <h3>{i.title}</h3>
        <div className="price">
          <strong>
            {i.prefix}
            {money(i.price)}
          </strong>
          {i.old && <del>{money(i.old)}</del>} <small>{i.unit}</small>
        </div>
        <div className="expiry">
          <CalendarDays />
          {i.productId
            ? "épiceries.ca · Mis à jour le " + date(i.updated)
            : "Jusqu’au " + date(i.end)}
        </div>
      </div>
    </>
  );
}
function RecipeForm({ recipe: r, submit, busy }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit(Object.fromEntries(new FormData(e.currentTarget)));
      }}
    >
      <h2>{r.id ? "Modifier la recette" : "Nouvelle recette"}</h2>
      <label>
        Nom de la recette
        <input
          name="title"
          required
          pattern=".*\S.*"
          defaultValue={r.title}
          maxLength={120}
        />
      </label>
      <div className="row">
        <label>
          Durée
          <input
            name="time"
            placeholder="30 min"
            defaultValue={r.time}
            maxLength={30}
          />
        </label>
        <label>
          Portions
          <input
            name="servings"
            placeholder="4"
            defaultValue={r.servings}
            maxLength={30}
          />
        </label>
      </div>
      <label>
        Ingrédients
        <textarea
          required
          rows="5"
          name="ingredients"
          placeholder="Un ingrédient par ligne"
          defaultValue={r.ingredients}
          maxLength={10000}
        />
      </label>
      <label>
        Préparation
        <textarea
          rows="6"
          required
          name="steps"
          defaultValue={r.steps}
          maxLength={30000}
        />
      </label>
      <button className="primary" disabled={busy}>
        Enregistrer
      </button>
    </form>
  );
}
function App() {
  const [online, setOnline] = useState(false);
  const [pending, setPending] = useState(false);
  const activeRequest = useRef(null);
  const [tab, page] = useState(0),
    [modal, show] = useState(null),
    [user, setUser] = useState(null),
    [recipes, setRecipes] = useState([]),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const [postal, setPostal] = useState(localStorage.postal || cities.Montréal),
    [query, search] = useState(""),
    [draft, type] = useState(""),
    [data, setData] = useState(null),
    [reload, retry] = useState(0);
  const [favorites, like] = useState(() =>
    JSON.parse(localStorage.favs || "{}"),
  );
  const [group, choose] = useState("Tout"),
    [store, filter] = useState("Toutes les épiceries"),
    [sort, order] = useState("Plus gros rabais"),
    [limit, more] = useState(24);
  useEffect(
    () =>
      auth.onAuthStateChanged((u) => {
        setUser(u);
        setRecipes([]);
        show(null);
        fail("");
      }),
    [],
  );
  useEffect(() => {
    if (user)
      return watch(user.uid, setRecipes, () =>
        fail("Impossible de charger vos recettes. Réessayez plus tard."),
      );
  }, [user]);
  useEffect(() => {
    if (tab !== 0) return;
    const refresh = () => {
      activeRequest.current?.abort();
      const controller = (activeRequest.current = new AbortController());
      setPending(false);
      setData(null);
      if (online && query.length === 1) {
        setData({ items: [], errors: 0 });
        return;
      }
      (online
        ? onlineDeals(query, controller.signal)
        : loadDeals(postal, query, controller.signal)
      )
        .then((d) => {
          if (!controller.signal.aborted) setData(d);
        })
        .catch(() => {
          if (!controller.signal.aborted) setData({ errors: 1, items: [] });
        });
    };
    refresh();
    const timer = setInterval(refresh, 900000);
    return () => {
      clearInterval(timer);
      activeRequest.current?.abort();
    };
  }, [postal, query, reload, tab, online]);
  async function nextOffers() {
    const { signal } = activeRequest.current;
    setPending(true);
    try {
      const page = await onlineDeals(query, signal, data.offset, data.next);
      if (signal.aborted) return;
      const unique = new Map(
        [...data.items, ...page.items].map((item) => [item.id, item]),
      );
      setData({
        ...page,
        items: [...unique.values()],
        errors: data.errors + page.errors,
      });
      more(limit + 24);
    } finally {
      if (!signal.aborted) setPending(false);
    }
  }
  const close = () => {
    if (!busy) {
      show(null);
      fail("");
    }
  };
  const reset = () => {
    choose("Tout");
    filter("Toutes les épiceries");
    more(24);
  };
  const navigate = (n) => {
    page(n);
    reset();
    search("");
    type("");
    fail("");
    show(null);
  };
  const locate = (p) => {
    localStorage.postal = p;
    setPostal(p);
    navigate(0);
  };
  async function action(fn) {
    wait(true);
    fail("");
    try {
      await fn();
      show(null);
    } catch (e) {
      if (e.code !== "auth/popup-closed-by-user")
        fail(
          "Opération impossible. Vérifiez votre connexion et les fenêtres autorisées, puis réessayez.",
        );
    } finally {
      wait(false);
    }
  }
  const fav = favorites[postal] || [];
  function toggle(i) {
    const updated = {
      ...favorites,
      [postal]: fav.some((f) => f.id === i.id)
        ? fav.filter((f) => f.id !== i.id)
        : [i, ...fav].filter(keepFavorite),
    };
    try {
      localStorage.favs = JSON.stringify(updated);
      like(updated);
    } catch {
      fail("Stockage local plein. Retirez quelques favoris.");
    }
  }
  const items =
    tab === 2
      ? fav.filter((f) => isGrocer(f.store) && keepFavorite(f))
      : data?.items || [];
  const stores = [
    "Toutes les épiceries",
    ...new Set(
      items.map((i) => i.store).sort((a, b) => a.localeCompare(b, "fr")),
    ),
  ];
  const list = items.filter(
    (i) =>
      (group === "Tout" || group === i.group) &&
      (store === stores[0] || store === i.store),
  );
  const sorts =
    online && tab === 0
      ? ["Sélection", "Prix croissant", "Plus récents"]
      : ["Plus gros rabais", "Prix croissant", "Fin imminente"];
  const currentSort = sorts.includes(sort) ? sort : sorts[0];
  list.sort((a, b) =>
    currentSort === "Prix croissant"
      ? a.price - b.price
      : currentSort === "Fin imminente"
        ? (Date.parse(a.end) || Infinity) - (Date.parse(b.end) || Infinity)
        : currentSort === "Plus récents"
          ? Date.parse(b.updated) - Date.parse(a.updated)
          : (b.discount ?? -1) - (a.discount ?? -1),
  );
  const i = modal?.item,
    r = modal?.recipe;
  const loginButton = (
    <button className="primary" disabled={busy} onClick={() => action(login)}>
      <UserRound />
      Connexion
    </button>
  );
  const warning = error && <p role="alert">{error}</p>;
  return (
    <>
      <header>
        <div className="wrap bar">
          <button className="logo" onClick={() => navigate(0)}>
            <ShoppingBasket />
            Panier frais
          </button>
          <nav>
            {[Tag, BookOpen, Heart].map((Icon, n) => (
              <button
                key={n}
                aria-current={tab === n ? "page" : undefined}
                onClick={() => navigate(n)}
              >
                <Icon />
                {tabs[n]}
              </button>
            ))}
          </nav>
          <div className="account">
            <button onClick={() => show({ place: true })}>
              <MapPin />
              {city(postal)}
              <ChevronDown />
            </button>
            {user ? (
              <button
                className="primary"
                onClick={() => show({ account: true })}
              >
                <UserRound />
                Mon compte
              </button>
            ) : (
              loginButton
            )}
          </div>
        </div>
      </header>
      <main className="wrap">
        {!modal && warning}
        {tab === 0 && (
          <div className="hero">
            <img src="./panier.png" alt="" />
            <div>
              <h1>Les rabais de la semaine</h1>
              <p>
                {online
                  ? "Comparez les prix en ligne de six épiceries au Québec."
                  : "Comparez les spéciaux des épiceries près de chez vous."}
              </p>
              <form
                className="search"
                onSubmit={(e) => {
                  e.preventDefault();
                  reset();
                  search(draft.trim());
                }}
              >
                <Search />
                <input
                  aria-label="Rechercher un produit"
                  placeholder="Rechercher un produit…"
                  value={draft}
                  maxLength={100}
                  onChange={(e) => type(e.target.value)}
                />
                {(draft || query) && (
                  <button
                    type="button"
                    aria-label="Effacer"
                    onClick={() => navigate(0)}
                  >
                    <X />
                  </button>
                )}
                <button className="primary" aria-label="Rechercher">
                  <ArrowRight />
                </button>
              </form>
            </div>
          </div>
        )}
        {tab === 1 ? (
          <>
            <div className="toolbar">
              <h2>Mes recettes</h2>
              {user && (
                <button
                  className="primary"
                  onClick={() => show({ edit: true, recipe: {} })}
                >
                  <Plus />
                  Ajouter une recette
                </button>
              )}
            </div>
            {!user ? (
              <div className="empty">
                <ChefHat />
                <h2>Votre carnet de recettes</h2>
                <p>
                  Connectez-vous avec Google pour sauvegarder vos recettes et
                  les retrouver sur tous vos appareils.
                </p>
                {loginButton}
              </div>
            ) : (
              <>
                <input
                  placeholder="Rechercher une recette ou un ingrédient…"
                  aria-label="Rechercher une recette"
                  value={draft}
                  onChange={(e) => type(e.target.value)}
                />
                <div className="grid recipes">
                  {recipes
                    .filter((r) =>
                      normalize(r.title + " " + r.ingredients).includes(
                        normalize(draft),
                      ),
                    )
                    .map((r) => (
                      <button
                        className="card"
                        key={r.id}
                        onClick={() => show({ recipe: r })}
                      >
                        <BookOpen />
                        <h3>{r.title}</h3>
                        <Meta r={r} />
                      </button>
                    ))}
                </div>
                {!recipes.length && (
                  <p>Ajoutez votre première recette pour commencer.</p>
                )}
              </>
            )}
          </>
        ) : (
          <>
            {tab === 2 && (
              <>
                <h1>Mes favoris</h1>
                <p>
                  Sélection enregistrée sur cet appareil pour {format(postal)}.
                  Les prix d’épiceries.ca sont ceux sauvegardés à l’ajout.
                  Ouvrez la fiche pour les actualiser.
                </p>
              </>
            )}
            {tab === 0 && (
              <div
                className="sources"
                role="group"
                aria-label="Source des rabais"
              >
                {[
                  "Flipp · Circulaires locales",
                  "épiceries.ca · Prix en ligne",
                ].map((label, n) => (
                  <button
                    key={label}
                    aria-pressed={online === Boolean(n)}
                    onClick={() => {
                      setOnline(Boolean(n));
                      reset();
                      order(n ? "Sélection" : "Plus gros rabais");
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            <div className="categories">
              {categories.map((c, k) => {
                const Icon = icons[k];
                return (
                  <button
                    key={c}
                    aria-pressed={group === c}
                    onClick={() => {
                      choose(c);
                      more(24);
                    }}
                  >
                    <Icon />
                    {c}
                  </button>
                );
              })}
            </div>
            <div className="toolbar">
              <h2>
                {tab === 2
                  ? "Favoris"
                  : query
                    ? "« " + query + " »"
                    : online
                      ? "Rabais en ligne"
                      : "Meilleurs rabais"}
                {(tab === 2 || data) && <sup>{list.length}</sup>}
              </h2>
              <div className="filters">
                <Filter
                  label="Épicerie"
                  icon={Store}
                  options={stores}
                  value={store}
                  set={(v) => {
                    filter(v);
                    more(24);
                  }}
                />
                <Filter
                  label="Trier"
                  icon={ArrowDownUp}
                  options={sorts}
                  value={currentSort}
                  set={order}
                />
              </div>
            </div>
            {tab === 0 && online && (
              <p className="source-note">
                Prix au Québec, sans filtre par code postal. Le tri et les
                filtres s’appliquent aux produits chargés.
              </p>
            )}
            {tab === 0 && !!data?.errors && (
              <p>
                Certains résultats sont indisponibles.{" "}
                <button onClick={() => retry(reload + 1)}>Réessayer</button>
              </p>
            )}
            {tab === 0 && !data ? (
              <div className="grid" aria-label="Chargement des rabais">
                {[1, 2, 3, 4].map((n) => (
                  <div className="skeleton" key={n} />
                ))}
              </div>
            ) : !list.length ? (
              <div className="empty">
                <Heart />
                <h2>
                  {tab === 2 && !items.length
                    ? "Aucun favori actif"
                    : online && tab === 0 && query.length === 1
                      ? "Entrez au moins deux caractères"
                      : data?.next?.length && tab === 0
                        ? "Aucun résultat dans la sélection chargée"
                        : "Aucun rabais trouvé"}
                </h2>
                <button className="primary" onClick={() => navigate(0)}>
                  Voir tous les rabais
                </button>
              </div>
            ) : (
              <div className="grid">
                {list.slice(0, limit).map((item) => {
                  const liked = fav.some((f) => f.id === item.id);
                  return (
                    <article key={item.id} className="card">
                      <button
                        className="product"
                        onClick={() => show({ item })}
                      >
                        <Product item={item} />
                      </button>
                      <button
                        className="round heart"
                        aria-label={
                          liked ? "Retirer des favoris" : "Ajouter aux favoris"
                        }
                        aria-pressed={liked}
                        onClick={() => toggle(item)}
                      >
                        <Heart fill={liked ? "currentColor" : "none"} />
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
            {list.length > limit && (
              <button className="primary more" onClick={() => more(limit + 24)}>
                Voir plus de rabais
              </button>
            )}
            {tab === 0 &&
              online &&
              data?.next?.length > 0 &&
              list.length <= limit && (
                <button
                  className="primary more"
                  disabled={pending}
                  onClick={nextOffers}
                >
                  {pending ? "Chargement…" : "Charger plus de produits"}
                </button>
              )}
            <footer>
              Source des prix et images ·{" "}
              <a href="https://flipp.com/fr-ca">Flipp</a> (circulaires pour{" "}
              {format(postal)}) et{" "}
              <a href="https://epiceries.ca/">épiceries.ca</a> (prix en ligne au
              Québec). Vérifiez les formats et conditions en magasin.
            </footer>
          </>
        )}
      </main>
      {modal && (
        <Modal close={close}>
          {modal.place && (
            <>
              <h2>Votre secteur</h2>
              <p>
                Choisissez une ville ou entrez votre code postal au Québec.
                Celui-ci sera transmis à Flipp pour trouver les circulaires
                locales.
              </p>
              <div className="cities">
                {Object.entries(cities).map(([c, p]) => (
                  <button key={p} onClick={() => locate(p)}>
                    {c}
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  locate(
                    e.target.postal.value.toUpperCase().replaceAll(" ", ""),
                  );
                }}
              >
                <label>
                  Code postal
                  <input
                    name="postal"
                    required
                    autoComplete="postal-code"
                    defaultValue={format(postal)}
                    pattern="[GHJghj][0-9][ABCEGHJKLMNPRSTVWXYZabceghjklmnprstvwxyz] ?[0-9][ABCEGHJKLMNPRSTVWXYZabceghjklmnprstvwxyz][0-9]"
                    title="Code postal du Québec, ex. H2X 1Y4"
                  />
                </label>
                <button className="primary">Appliquer</button>
              </form>
            </>
          )}
          {modal.account && (
            <>
              <h2>Mon compte</h2>
              <p>{user?.email}</p>
              <button onClick={() => action(logout)}>
                <LogOut />
                Se déconnecter
              </button>
            </>
          )}
          {i && (
            <>
              <Product item={i} detail />
              {i.productId ? (
                <Comparison id={i.productId} />
              ) : (
                <>
                  <p>
                    Économie annoncée de {money(i.old - i.price)}. Vérifiez les
                    conditions et le format dans la circulaire.
                  </p>
                  <a
                    className="primary"
                    target="_blank"
                    rel="noreferrer"
                    href={
                      "https://flipp.com/fr-ca/flyer/" +
                      i.flyer +
                      "?postal_code=" +
                      postal +
                      "&item_id=" +
                      i.id
                    }
                  >
                    Voir la circulaire <ExternalLink />
                  </a>
                </>
              )}
            </>
          )}
          {r &&
            (modal.edit ? (
              <RecipeForm
                recipe={r}
                busy={busy}
                submit={(fields) => action(() => save(user.uid, r.id, fields))}
              />
            ) : modal.confirm ? (
              <>
                <h2>Supprimer « {r.title} » ?</h2>
                <div className="row">
                  <button onClick={() => show({ recipe: r })}>Annuler</button>
                  <button
                    disabled={busy}
                    className="danger"
                    onClick={() => action(() => remove(user.uid, r.id))}
                  >
                    Supprimer définitivement
                  </button>
                </div>
              </>
            ) : (
              <>
                <h2>{r.title}</h2>
                <Meta r={r} />
                <h3>Ingrédients</h3>
                <p className="lines">{r.ingredients}</p>
                <h3>Préparation</h3>
                <p className="lines">{r.steps}</p>
                <div className="row">
                  <button
                    className="primary"
                    onClick={() => show({ recipe: r, edit: true })}
                  >
                    Modifier
                  </button>
                  <button
                    className="danger"
                    onClick={() => show({ recipe: r, confirm: true })}
                  >
                    Supprimer
                  </button>
                </div>
              </>
            ))}
          {warning}
        </Modal>
      )}
    </>
  );
}
function Meta({ r }) {
  return (
    <div className="meta">
      {r.time && (
        <>
          <Clock />
          {r.time}
        </>
      )}
      {r.servings && (
        <>
          <Users />
          {r.servings} portions
        </>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
