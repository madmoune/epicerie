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
import { groups, loadDeals, normalize } from "./deals";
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
function Product({ item: i, detail = false }) {
  return (
    <>
      <div className="photo">
        <span className="badge">−{i.discount} %</span>
        {i.image ? (
          <img
            loading={detail ? "eager" : "lazy"}
            src={i.image}
            alt=""
            onError={(e) => (e.target.hidden = true)}
          />
        ) : (
          <ShoppingBasket />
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
          <del>{money(i.old)}</del> <small>{i.unit}</small>
        </div>
        <div className="expiry">
          <CalendarDays />
          Jusqu’au {date(i.end)}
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
    const controller = new AbortController();
    const refresh = () => {
      setData(null);
      loadDeals(postal, query, controller.signal)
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
      controller.abort();
    };
  }, [postal, query, reload, tab]);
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
        : [i, ...fav].filter((f) => Date.parse(f.end) > Date.now()),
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
      ? fav.filter((f) => Date.parse(f.end) > Date.now())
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
  list.sort((a, b) =>
    sort === "Prix croissant"
      ? a.price - b.price
      : sort === "Fin imminente"
        ? Date.parse(a.end) - Date.parse(b.end)
        : b.discount - a.discount,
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
              <p>Comparez les spéciaux des épiceries près de chez vous.</p>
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
                  Rabais encore valides, enregistrés sur cet appareil pour{" "}
                  {format(postal)}.
                </p>
              </>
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
                  options={[
                    "Plus gros rabais",
                    "Prix croissant",
                    "Fin imminente",
                  ]}
                  value={sort}
                  set={order}
                />
              </div>
            </div>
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
            <footer>
              Source des prix et images ·{" "}
              <a href="https://flipp.com/fr-ca">Flipp</a> · Sélection de
              circulaires pour {format(postal)}. Vérifiez les formats et
              conditions en magasin.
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
