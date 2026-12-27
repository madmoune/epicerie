import React, { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  ShoppingBasket,
  ScanBarcode,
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
import { groups, loadDeals, normalize, isGrocer, storeWebsite } from "./deals";
import { onlineDeals, comparePrices } from "./epiceries";
import { useShopping, ShoppingList, AddButton } from "./shopping";
import { IngredientEditor, RecipeItems } from "./recipe-items";
import { Scanner } from "./scanner";
import { readView, useRememberView, restoreScroll } from "./navigation";
import { ingredientRows, blankRow, lineText, refreshLink } from "./ingredients";
import { preparationSteps } from "./preparation";
import { subscribeProfile } from "./profile";
import { ListChecks } from "lucide-react";
import {
  FoodProvider,
  useFoodDirectory,
  FoodEditor,
  FromProduct,
  foodFromProduct,
  FoodLibrary,
  ProductPhoto,
} from "./foods.jsx";
import { mergeDeals, rankDeals } from "./combined";
import { favoriteFoods, foodsForProduct } from "./foods.js";
import {
  auth,
  login,
  logout,
  watch,
  save,
  remove,
  watchProfile,
  saveProfile,
  createSharedList,
} from "./cloud";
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
const tabs = ["Épicerie", "Mes recettes", "Favoris", "Ma liste", "Aliments"];
function readSharedListId() {
  try {
    const id = new URL(window.location.href).searchParams.get("liste");
    return id && /^[A-Za-z0-9_-]{10,128}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}
function sharedListUrl(id) {
  const url = new URL(window.location.href);
  url.searchParams.set("liste", id);
  return url.toString();
}
function Modal({ close, children, initialTop }) {
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
    return restoreScroll(
      ref.current,
      ref.current.firstElementChild,
      initialTop,
    );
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
function StoreFilter({ options, value, set, label }) {
  const all = options[0];
  const selectedLabel =
    value.length === 0
      ? all
      : value.length === 1
        ? value[0]
        : `${value.length} épiceries`;
  const toggle = (name) =>
    set(
      value.includes(name)
        ? value.filter((store) => store !== name)
        : [...value, name],
    );
  return (
    <details className="filter store-filter">
      <summary aria-label={label}>
        <Store />
        <span>{selectedLabel}</span>
        <ChevronDown />
      </summary>
      <div className="store-menu" role="group" aria-label={label}>
        <label>
          <input
            type="checkbox"
            checked={value.length === 0}
            onChange={() => set([])}
          />
          {all}
        </label>
        {options.slice(1).map((name) => (
          <label key={name}>
            <input
              type="checkbox"
              checked={value.includes(name)}
              onChange={() => toggle(name)}
            />
            {name}
          </label>
        ))}
      </div>
    </details>
  );
}
const keepFavorite = (f) =>
  (!f.flyer && f.productId) || Date.parse(f.end) > Date.now();
const sameOffer = (a, b) =>
  a.id === b.id ||
  (a.productId &&
    a.productId === b.productId &&
    a.store === b.store &&
    a.price === b.price);
const readFavorites = (value) => {
  try {
    const parsed = typeof value === "string" ? JSON.parse(value) : value;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed
      : {};
  } catch {
    return {};
  }
};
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
function Product({ item: i, detail = false, linked, postal }) {
  const [broken, setBroken] = useState(null);
  const CategoryIcon = icons[categories.indexOf(i.group)] || ShoppingBasket;
  const merchantUrl = i.merchantUrl || storeWebsite(i.store);
  return (
    <>
      <div className="photo">
        <span className={i.regular ? "badge regular" : "badge"}>
          {i.regular
            ? "Prix courant"
            : i.discount == null
              ? "En rabais"
              : "−" + i.discount + " %"}
        </span>
        {linked ? (
          <ProductPhoto src={i.image} link={linked} postal={postal} />
        ) : i.image && broken !== i.image ? (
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
        {detail && merchantUrl && (
          <a
            className="merchant-link"
            target="_blank"
            rel="noreferrer"
            href={merchantUrl}
          >
            <ExternalLink />
            {i.merchantUrl
              ? "Voir le produit chez " + i.store
              : "Visiter le site de " + i.store}
          </a>
        )}
        <h3>{i.title}</h3>
        <div className="price">
          <strong>
            {i.prefix}
            {money(i.price)}
          </strong>
          {i.old && <del>{money(i.old)}</del>} <small>{i.unit}</small>
        </div>
        <div className="origin">
          {i.flyer
            ? i.productId
              ? "Flipp + épiceries.ca"
              : "Flipp"
            : "épiceries.ca"}
        </div>
        <div className="expiry">
          <CalendarDays />
          {!i.flyer
            ? "Mis à jour le " + date(i.updated)
            : "Jusqu’au " + date(i.end)}
        </div>
      </div>
    </>
  );
}
function recipeTags(recipe) {
  return Array.isArray(recipe.tags)
    ? recipe.tags.filter((tag) => typeof tag === "string" && tag.trim())
    : [];
}

function RecipeTags({ recipe }) {
  const tags = recipeTags(recipe);
  return tags.length ? (
    <div className="recipe-tags">
      {tags.map((tag) => (
        <span key={tag}>{tag}</span>
      ))}
    </div>
  ) : null;
}

function RecipeForm({ recipe: r, recipes, submit, busy }) {
  const [tags, setTags] = useState(() => recipeTags(r));
  const [draftTag, setDraftTag] = useState("");
  const known = new Map(
    recipes.flatMap(recipeTags).map((tag) => [normalize(tag), tag]),
  );
  const selected = new Set(tags.map(normalize));
  const term = draftTag.trim().replace(/\s+/g, " ");
  const suggested = [...known.values()]
    .filter(
      (tag) =>
        !selected.has(normalize(tag)) &&
        normalize(tag).includes(normalize(term)),
    )
    .sort((a, b) => a.localeCompare(b, "fr-CA"));
  function withTag(tag) {
    const key = normalize(tag);
    return !tag || selected.has(key) || tags.length >= 30
      ? tags
      : [...tags, known.get(key) || tag];
  }
  function addTag(tag) {
    setTags(withTag(tag));
    setDraftTag("");
  }
  const [rows, setRows] = useState(() =>
    r.id ? ingredientRows(r) : [blankRow()],
  );
  const ingredients = rows.map(lineText).join("\n");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const finalTags = withTag(term);
        if (ingredients.length <= 10000)
          submit({
            ...Object.fromEntries(new FormData(e.currentTarget)),
            ...(finalTags.length && { tags: finalTags }),
            ingredients,
            rows,
          });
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
      <div className="tag-editor">
        <label htmlFor="recipe-tag">Tags</label>
        {tags.length > 0 && (
          <div className="recipe-tags">
            {tags.map((tag) => (
              <button
                key={tag}
                type="button"
                aria-label={"Retirer le tag " + tag}
                onClick={() => setTags(tags.filter((value) => value !== tag))}
              >
                {tag} <X aria-hidden="true" />
              </button>
            ))}
          </div>
        )}
        {tags.length < 30 ? (
          <>
            <div className="tag-input">
              <input
                id="recipe-tag"
                placeholder="Chercher ou créer un tag"
                maxLength={40}
                value={draftTag}
                onChange={(e) => setDraftTag(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    addTag(term);
                  }
                }}
              />
              <button
                type="button"
                disabled={!term}
                onClick={() => addTag(term)}
              >
                <Plus aria-hidden="true" /> Ajouter
              </button>
            </div>
            {suggested.length > 0 && (
              <div
                className="recipe-tags tag-suggestions"
                role="group"
                aria-label="Tags existants"
              >
                {suggested.map((tag) => (
                  <button type="button" key={tag} onClick={() => addTag(tag)}>
                    {tag}
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          <small>Limite de 30 tags par recette.</small>
        )}
      </div>
      <IngredientEditor rows={rows} setRows={setRows} />
      {ingredients.length > 10000 && (
        <p role="alert">Limite de 10 000 caractères pour les ingrédients.</p>
      )}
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
  const [initial] = useState(readView);
  const [sharedId, setSharedId] = useState(readSharedListId);
  const firstAuth = useRef(true);
  const restoreDetails = useRef(true);
  const [pending, setPending] = useState(false);
  const activeRequest = useRef(null);
  const [tab, page] = useState(() => (sharedId ? 3 : (initial.tab ?? 0))),
    [modal, show] = useState(null),
    [user, setUser] = useState(null),
    [profileUid, setProfileUid] = useState(null),
    [recipes, setRecipes] = useState([]),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const shopping = useShopping(user?.uid, fail, sharedId);
  const directory = useFoodDirectory(user?.uid);
  const [foodFilter, setFoodFilter] = useState(initial.foodFilter || "");
  const [mode, setMode] = useState(initial.mode ?? "Rabais");
  const includeRegular = mode !== "Rabais";
  const [postal, setPostal] = useState(localStorage.postal || cities.Montréal),
    [query, search] = useState(initial.query ?? ""),
    [draft, type] = useState(initial.draft ?? ""),
    [data, setData] = useState(null),
    [reload, retry] = useState(0);
  const [favorites, like] = useState(() => readFavorites(localStorage.favs));
  const [group, choose] = useState(initial.group ?? "Tout"),
    [selectedStores, setSelectedStores] = useState(initial.stores ?? []),
    [sort, order] = useState(initial.sort ?? "Sélection"),
    [limit, more] = useState(initial.limit ?? 24);
  useRememberView({
    tab,
    foodFilter,
    mode,
    query,
    draft,
    group,
    sort,
    limit,
    stores: user ? [] : selectedStores,
    uid: user?.uid,
    item: modal?.linked ? undefined : modal?.item,
    linked: modal?.linked,
    scanned: modal?.scanned,
    recipeId: modal?.recipe?.id,
    recipeTab: modal?.recipeTab,
  });
  useEffect(() => {
    const categories = document.querySelector(".categories");
    if (categories) categories.scrollLeft = initial.categoriesLeft || 0;
    return restoreScroll(
      document.scrollingElement,
      document.getElementById("root"),
      initial.top,
    );
  }, []);
  useEffect(
    () =>
      auth.onAuthStateChanged((u) => {
        const restoring = firstAuth.current;
        firstAuth.current = false;
        if (!restoring || initial.uid !== u?.uid) setFoodFilter("");
        setUser(u);
        setProfileUid(null);
        if (!restoring || u || initial.uid) setSelectedStores([]);
        setRecipes([]);
        if (restoring && initial.uid === u?.uid && restoreDetails.current) {
          if (initial.recipeId && u) {
            show(
              (current) =>
                current ?? {
                  recipe: { id: initial.recipeId },
                  recipeTab: initial.recipeTab,
                  initialTop: initial.dialogTop,
                },
            );
          } else if (initial.linked) {
            show(
              (current) =>
                current ?? {
                  linked: initial.linked,
                  initialTop: initial.dialogTop,
                },
            );
          } else if (initial.item) {
            show(
              (current) =>
                current ?? {
                  item: initial.item,
                  scanned: initial.scanned,
                  initialTop: initial.dialogTop,
                },
            );
          }
          return;
        }
        if (restoring && initial.uid !== u?.uid && [1, 4].includes(initial.tab))
          type("");
        show((current) =>
          current?.scanner || (u && (current?.scanned || current?.linkItem))
            ? current
            : null,
        );
        fail("");
      }),
    [],
  );
  const profileReady = !user || profileUid === user.uid;
  const linked = modal?.linked;
  useEffect(() => {
    if (!linked || !profileReady) return;
    const controller = new AbortController();
    refreshLink(linked, postal, controller.signal)
      .then(({ flyer, price }) => {
        if (controller.signal.aborted) return;
        const offer =
          flyer ||
          (price && {
            id: "ep:" + linked.productId,
            price: price.price,
            regular: !price.discounted,
            updated: price.date,
          });
        show((current) =>
          current?.linked !== linked
            ? current
            : {
                ...current,
                item: offer
                  ? { ...linked, ...offer, image: offer.image || linked.image }
                  : null,
              },
        );
      })
      .catch(() => {
        if (!controller.signal.aborted)
          show((current) =>
            current?.linked === linked ? { ...current, item: null } : current,
          );
      });
    return () => controller.abort();
  }, [linked, postal, profileReady]);
  const [profileError, setProfileError] = useState(null);
  const [profileTry, tryProfile] = useState(0);
  useEffect(() => {
    setProfileError(null);
    if (!user) {
      setProfileUid(null);
      return;
    }
    setProfileUid(null);
    const timeout = setTimeout(() => setProfileUid(user.uid), 4500);
    const stop = subscribeProfile(
      user,
      watchProfile,
      (profile) => {
        clearTimeout(timeout);
        setProfileError(null);
        const localFavorites = readFavorites(localStorage.favs);
        const hasAccountFavorites = typeof profile?.favorites === "string";
        const accountFavorites = hasAccountFavorites
          ? readFavorites(profile.favorites)
          : localFavorites;
        localStorage.favs = JSON.stringify(accountFavorites);
        like(accountFavorites);
        const saved = profile?.postal;
        const nextPostal = saved || localStorage.postal || cities.Montréal;
        const savedStores = Array.isArray(profile?.stores)
          ? [
              ...new Set(
                profile.stores.filter((store) => typeof store === "string"),
              ),
            ]
          : [];
        if (saved) {
          localStorage.postal = saved;
          setPostal(saved);
        } else setPostal(nextPostal);
        setSelectedStores(savedStores);
        if (
          !profile ||
          !saved ||
          !Array.isArray(profile.stores) ||
          !hasAccountFavorites
        )
          saveProfile(user.uid, {
            postal: nextPostal,
            stores: savedStores,
            favorites: JSON.stringify(accountFavorites),
          }).catch(() =>
            fail("Impossible de sauvegarder vos préférences de compte."),
          );
        setProfileUid(user.uid);
      },
      (code) => {
        clearTimeout(timeout);
        setProfileUid(user.uid);
        setProfileError(code);
      },
    );
    return () => {
      clearTimeout(timeout);
      stop();
    };
  }, [user, profileTry]);
  useEffect(() => {
    if (user)
      return watch(user.uid, setRecipes, () =>
        fail("Impossible de charger vos recettes. Réessayez plus tard."),
      );
  }, [user]);
  useEffect(() => {
    if (tab !== 0 || !profileReady) return;
    const refresh = () => {
      activeRequest.current?.abort();
      const controller = (activeRequest.current = new AbortController());
      setPending(false);
      setData(null);
      const { signal } = controller;
      function receive(source, request) {
        request
          .catch(() => ({ items: [], errors: 1 }))
          .then((result) => {
            if (!signal.aborted)
              setData((previous) => ({ ...previous, [source]: result }));
          });
      }
      receive("flipp", loadDeals(postal, query, signal));
      receive(
        "web",
        query.length === 1
          ? Promise.resolve({ items: [] })
          : onlineDeals(query, signal, 0, undefined, includeRegular),
      );
    };
    refresh();
    const timer = setInterval(refresh, 900000);
    return () => {
      clearInterval(timer);
      activeRequest.current?.abort();
    };
  }, [postal, query, reload, tab, includeRegular, profileReady]);
  async function nextOffers() {
    const { signal } = activeRequest.current;
    setPending(true);
    try {
      const page = await onlineDeals(
        query,
        signal,
        data.web.offset,
        data.web.next,
        includeRegular,
      );
      if (signal.aborted) return;
      setData((previous) => {
        const unique = new Map(
          [...previous.web.items, ...page.items].map((item) => [item.id, item]),
        );
        return {
          ...previous,
          web: {
            ...page,
            items: [...unique.values()],
            errors: (previous.web.errors || 0) + page.errors,
          },
        };
      });
      more((count) => count + 24);
    } catch {
      if (!signal.aborted)
        setData((previous) => ({
          ...previous,
          web: { ...previous.web, errors: 1 },
        }));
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
    more(24);
  };
  const navigate = (n) => {
    restoreDetails.current = false;
    setFoodFilter("");
    setMode("Rabais");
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
    if (user)
      saveProfile(user.uid, { postal: p }).catch(() =>
        fail("Impossible de sauvegarder votre code postal."),
      );
    navigate(0);
  };
  const selectStores = (next) => {
    const unique = [...new Set(next)];
    setSelectedStores(unique);
    more(24);
    if (user)
      saveProfile(user.uid, { postal, stores: unique }).catch(() =>
        fail("Impossible de sauvegarder vos préférences."),
      );
  };
  async function action(fn, keepOpen = false) {
    wait(true);
    fail("");
    try {
      await fn();
      if (!keepOpen) show(null);
    } catch (e) {
      if (e.code !== "auth/popup-closed-by-user")
        fail(
          "Opération impossible. Vérifiez votre connexion et les fenêtres autorisées, puis réessayez.",
        );
    } finally {
      wait(false);
    }
  }
  async function createShareLink() {
    if (!user) throw Error("Connexion requise");
    const id = await createSharedList(user.uid, shopping.items);
    const link = sharedListUrl(id);
    history.replaceState(null, "", link);
    setSharedId(id);
    page(3);
    reset();
    return link;
  }
  function leaveSharedList() {
    const url = new URL(window.location.href);
    url.searchParams.delete("liste");
    history.replaceState(null, "", url);
    setSharedId(null);
    page(3);
    reset();
    fail("");
  }
  const saved = (favorites[postal] || []).filter(keepFavorite);
  const fav = mergeDeals(
    saved.filter((f) => f.flyer),
    saved.filter((f) => !f.flyer),
  );
  function toggle(i) {
    const updated = {
      ...favorites,
      [postal]: fav.some((f) => keepFavorite(f) && sameOffer(f, i))
        ? fav.filter((f) => !sameOffer(f, i))
        : [i, ...fav].filter(keepFavorite),
    };
    try {
      localStorage.favs = JSON.stringify(updated);
      like(updated);
      if (user)
        saveProfile(user.uid, { favorites: JSON.stringify(updated) }).catch(() =>
          fail("Impossible de sauvegarder vos favoris.")
        );
    } catch {
      fail("Stockage local plein. Retirez quelques favoris.");
    }
  }
  const items =
    tab === 2
      ? fav.filter((f) => isGrocer(f.store) && keepFavorite(f))
      : mergeDeals(data?.flipp?.items || [], data?.web?.items || []).filter(
          (i) =>
            mode === "Tous les prix" ||
            (mode === "Prix courant" ? i.regular : !i.regular),
        );
  const stores = [
    "Toutes les épiceries",
    ...new Set(
      items.map((i) => i.store).sort((a, b) => a.localeCompare(b, "fr")),
    ),
  ];
  const { links, options } = favoriteFoods(
    tab === 2 ? items : [],
    directory.foods,
  );
  const activeFood =
    directory.ready &&
    !directory.failed &&
    (foodFilter === "unlinked" ||
      options.some((food) => food.id === foodFilter))
      ? foodFilter
      : "";
  function matchesFood(item) {
    if (tab !== 2 || !activeFood) return true;
    const linkedFoods = links.get(item);
    return activeFood === "unlinked"
      ? !linkedFoods.length
      : linkedFoods.some(
          (food) => food.id === activeFood || food.parentId === activeFood,
        );
  }
  const filtered = items.filter(
    (i) =>
      matchesFood(i) &&
      (group === "Tout" || group === i.group) &&
      (!selectedStores.length || selectedStores.includes(i.store)),
  );
  const sorts = [
    "Sélection",
    "Prix croissant",
    "Plus gros rabais",
    "Fin imminente",
    "Plus récents",
  ];
  const list = rankDeals(filtered, sort);
  if (query && sort === "Sélection") {
    const term = normalize(query);
    const relevance = (i) => (normalize(i.title).startsWith(term) ? 1 : 0);
    list.sort((a, b) => relevance(b) - relevance(a));
  }
  const loading = tab === 0 && (!data?.flipp || !data?.web);
  const errors = [
    data?.flipp?.errors ? "Flipp" : null,
    data?.web?.errors ? "épiceries.ca" : null,
  ].filter(Boolean);
  const i = modal?.item,
    r =
      modal?.recipe?.id && !modal.edit
        ? recipes.find((x) => x.id === modal.recipe.id)
        : modal?.recipe;
  const loginButton = (
    <button
      className="primary"
      disabled={busy}
      onClick={() => action(login, modal?.scanned || !!modal?.linkItem)}
    >
      <UserRound />
      Connexion
    </button>
  );
  const warning = error && <p role="alert">{error}</p>;
  const editFood = (food) =>
    show({ food, returnTo: modal?.scanned ? modal : null });
  const likedItem = i && fav.some((f) => sameOffer(f, i));
  return (
    <FoodProvider value={directory}>
      <header>
        <div className="wrap bar">
          <button className="logo" onClick={() => navigate(0)}>
            <ShoppingBasket />
            Épices &amp; Riz
          </button>
          <nav>
            {[Tag, BookOpen, Heart, ListChecks, Apple].map((Icon, n) => (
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
        {profileError && user && (
          <p role="alert">
            Profil non synchronisé ({profileError}). Le code postal de cet
            appareil est utilisé.{" "}
            <button onClick={() => tryProfile((n) => n + 1)}>Réessayer</button>
          </p>
        )}
        {!modal && warning}
        {tab === 0 && (
          <div className="hero">
            <img src="./panier.png" alt="" />
            <div>
              <h1>
                {includeRegular
                  ? "Les prix d’épicerie"
                  : "Les rabais de la semaine"}
              </h1>
              <p>Recherchez un produit, en rabais ou à prix courant.</p>
              <form
                className="search"
                onSubmit={(e) => {
                  e.preventDefault();
                  reset();
                  setMode(draft.trim() ? "Tous les prix" : "Rabais");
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
                <button
                  type="button"
                  className="scan-button"
                  title="Scanner un code-barres"
                  aria-label="Scanner un code-barres"
                  onClick={() => show({ scanner: true })}
                >
                  <ScanBarcode />
                </button>
                <button className="primary" aria-label="Rechercher">
                  <ArrowRight />
                </button>
              </form>
            </div>
          </div>
        )}
        {tab === 4 ? (
          <FoodLibrary
            openProduct={(linked) => show({ linked })}
            openList={() => navigate(3)}
            postal={postal}
            loginButton={loginButton}
            edit={editFood}
            term={draft}
            setTerm={type}
            shopping={shopping}
          />
        ) : tab === 3 ? (
          <ShoppingList
            key={user?.uid || "guest"}
            shopping={shopping}
            postal={postal}
            stores={selectedStores}
            clearList={() => show({ clearList: true })}
            onShare={user ? createShareLink : undefined}
            shareUrl={sharedId ? sharedListUrl(sharedId) : ""}
            onLeaveShare={leaveSharedList}
            loginButton={loginButton}
            find={() => {
              navigate(0);
              setMode("Tous les prix");
              requestAnimationFrame(() =>
                document.querySelector(".search input")?.focus(),
              );
            }}
          />
        ) : tab === 1 ? (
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
                  placeholder="Rechercher une recette, un ingrédient ou un tag…"
                  aria-label="Rechercher une recette"
                  value={draft}
                  onChange={(e) => type(e.target.value)}
                />
                <div className="grid recipes">
                  {recipes
                    .filter((r) =>
                      normalize(
                        [r.title, r.ingredients, ...recipeTags(r)].join(" "),
                      ).includes(normalize(draft)),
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
                        <RecipeTags recipe={r} />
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
                className="price-modes"
                role="group"
                aria-label="Type de prix"
              >
                {["Rabais", "Tous les prix", "Prix courant"].map((value) => (
                  <button
                    key={value}
                    aria-pressed={mode === value}
                    onClick={() => {
                      setMode(value);
                      reset();
                      order("Sélection");
                    }}
                  >
                    {value}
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
                    : includeRegular
                      ? "Produits"
                      : "Meilleurs rabais"}
                {(tab === 2 || data) && <sup>{list.length}</sup>}
              </h2>
              <div className="filters">
                {tab === 2 && directory.ready && !directory.failed && (
                  <label className="filter favorite-filter">
                    <Apple />
                    <span>
                      {activeFood === "unlinked"
                        ? "Sans aliment lié"
                        : options.find((food) => food.id === activeFood)
                            ?.label || "Tous les aliments"}
                    </span>
                    <ChevronDown />
                    <select
                      aria-label="Filtrer par aliment"
                      value={activeFood}
                      onChange={(event) => {
                        setFoodFilter(event.target.value);
                        more(24);
                      }}
                    >
                      <option value="">Tous les aliments</option>
                      <option value="unlinked">Sans aliment lié</option>
                      {options.map((food) => (
                        <option key={food.id} value={food.id}>
                          {food.label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <StoreFilter
                  label="Épicerie"
                  options={stores}
                  value={selectedStores}
                  set={selectStores}
                />
                <Filter
                  label="Trier"
                  icon={ArrowDownUp}
                  options={sorts}
                  value={sort}
                  set={order}
                />
              </div>
            </div>
            {tab === 0 && (
              <p className="source-note" aria-live="polite">
                Flipp · {format(postal)} &nbsp; / &nbsp; épiceries.ca · Québec
                {loading && " · Chargement en cours…"}
                {query.length === 1 &&
                  " · Deux caractères minimum pour épiceries.ca."}
              </p>
            )}
            {tab === 0 && errors.length > 0 && (
              <p>
                Résultats incomplets pour {errors.join(" et ")}.{" "}
                <button onClick={() => retry(reload + 1)}>Réessayer</button>
              </p>
            )}
            {loading && !list.length ? (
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
                    : data?.web?.next?.length && tab === 0
                      ? "Aucun résultat dans la sélection chargée"
                      : "Aucun produit trouvé"}
                </h2>
                {query ? (
                  <AddButton
                    shopping={shopping}
                    product={{ title: query }}
                    open={() => navigate(3)}
                  />
                ) : (
                  <button className="primary" onClick={() => navigate(0)}>
                    Voir tous les rabais
                  </button>
                )}
              </div>
            ) : (
              <div className="grid">
                {list.slice(0, limit).map((item) => {
                  const linkedFoods =
                    links.get(item) ?? foodsForProduct(item, directory.foods);
                  const liked = fav.some(
                    (f) => keepFavorite(f) && sameOffer(f, item),
                  );
                  return (
                    <article key={item.id} className="card">
                      <button
                        className="product"
                        onClick={() => show({ item })}
                      >
                        <Product item={item} />
                      </button>
                      <div className="card-actions">
                        <button
                          className="round heart"
                          aria-label={
                            liked
                              ? "Retirer des favoris"
                              : "Ajouter aux favoris"
                          }
                          aria-pressed={liked}
                          onClick={() => toggle(item)}
                        >
                          <Heart fill={liked ? "currentColor" : "none"} />
                        </button>
                        <AddButton
                          shopping={shopping}
                          product={item}
                          open={() => navigate(3)}
                          compact
                        />
                      </div>
                      <div className="product-food-actions">
                        {tab === 0 && linkedFoods.length === 0 && (
                          <button
                            className="link-favorite"
                            aria-label="Créer un aliment"
                            title="Créer un aliment"
                            onClick={() =>
                              directory.ready
                                ? editFood(foodFromProduct(item))
                                : show({ linkItem: item })
                            }
                          >
                            <Plus aria-hidden="true" />
                            <span className="full-label">Créer un aliment</span>
                            <span className="short-label">Créer</span>
                          </button>
                        )}
                        <button
                          className={
                            linkedFoods.length
                              ? "link-favorite linked-food"
                              : "link-favorite"
                          }
                          title="Lier à un aliment"
                          onClick={() => show({ linkItem: item })}
                        >
                          <Apple aria-hidden="true" />
                          <span>
                            {linkedFoods.length ? (
                              `Aliment lié · ${linkedFoods
                                .map((food) => food.label)
                                .join(" · ")}`
                            ) : (
                              <>
                                <span className="full-label">
                                  Lier à un aliment
                                </span>
                                <span className="short-label">Lier</span>
                              </>
                            )}
                          </span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
            {list.length > limit && (
              <button className="primary more" onClick={() => more(limit + 24)}>
                Voir plus de produits
              </button>
            )}
            {tab === 0 &&
              data?.web?.next?.length > 0 &&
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
      {modal && (!modal.recipe || r) && (
        <Modal
          initialTop={modal.initialTop}
          key={modal.food ? "food" : modal.clearList ? "clear-list" : "details"}
          close={close}
        >
          {modal.scanner && (
            <Scanner found={(item) => show({ item, scanned: true })} />
          )}
          {modal.linkItem && (
            <>
              <h2>Lier à un aliment</h2>
              <b>{modal.linkItem.title}</b>
              <div className="store favorite-store">
                {[modal.linkItem.store, modal.linkItem.unit]
                  .filter(Boolean)
                  .join(" · ")}
              </div>
              <FromProduct
                item={modal.linkItem}
                edit={editFood}
                loginButton={loginButton}
                expanded
              />
            </>
          )}
          {modal.food && (
            <FoodEditor
              food={modal.food}
              postal={postal}
              stores={selectedStores}
              close={modal.returnTo ? () => show(modal.returnTo) : close}
              recipes={recipes}
            />
          )}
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
              <p>Code postal enregistré : {format(postal)}</p>
              <button onClick={() => action(logout)}>
                <LogOut />
                Se déconnecter
              </button>
            </>
          )}
          {modal.clearList && (
            <>
              <h2>Vider la liste ?</h2>
              <p>
                Les {shopping.items.length} articles seront retirés de cette
                liste.
              </p>
              <div className="row">
                <button onClick={close}>Annuler</button>
                <button
                  className="danger"
                  disabled={busy}
                  onClick={() => action(shopping.clearAll)}
                >
                  Vider la liste
                </button>
              </div>
            </>
          )}
          {linked && !i && (
            <div className="linked-product">
              <ProductPhoto src={linked.image} link={linked} postal={postal} />
              <h3>{linked.title}</h3>
              <div className="store">
                {[linked.store, linked.unit].filter(Boolean).join(" · ")}
              </div>
              <p role="status">
                {i === null
                  ? "Aucun prix récent disponible pour cette épicerie."
                  : "Vérification du prix…"}
              </p>
              {i === null && linked.productId && (
                <Comparison id={linked.productId} />
              )}
            </div>
          )}
          {i && (
            <>
              <div className={linked ? "linked-product" : undefined}>
                <Product item={i} detail linked={linked} postal={postal} />
              </div>
              <button
                className="favorite-action"
                aria-pressed={likedItem}
                onClick={() => toggle(i)}
              >
                <Heart fill={likedItem ? "currentColor" : "none"} />
                {likedItem ? "Retirer des favoris" : "Ajouter aux favoris"}
              </button>
              <FromProduct
                item={i}
                edit={editFood}
                loginButton={loginButton}
                expanded={modal.scanned || tab === 0}
              />
              {modal.scanned && (
                <button
                  className="scan-again"
                  onClick={() => show({ scanner: true })}
                >
                  <ScanBarcode /> Scanner un autre produit
                </button>
              )}
              <AddButton
                shopping={shopping}
                product={i}
                open={() => navigate(3)}
              />
              {i.flyer && (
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
              {i.productId && <Comparison id={i.productId} />}
            </>
          )}
          {r &&
            (modal.edit ? (
              <RecipeForm
                recipe={r}
                recipes={recipes}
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
                <RecipeTags recipe={r} />
                <RecipeTabs
                  key={r.id}
                  steps={r.steps}
                  active={modal.recipeTab ?? 0}
                  setActive={(recipeTab) => show({ ...modal, recipeTab })}
                >
                  <RecipeItems
                    recipe={r}
                    postal={postal}
                    stores={selectedStores}
                    shopping={shopping}
                    openList={() => navigate(3)}
                  />
                </RecipeTabs>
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
    </FoodProvider>
  );
}
function RecipeTabs({ steps, children, active, setActive }) {
  const labels = ["Ingrédients", "Préparation"];
  function move(event) {
    const next = {
      ArrowLeft: 1 - active,
      ArrowRight: 1 - active,
      Home: 0,
      End: 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setActive(next);
    event.currentTarget.children[next].focus();
  }
  return (
    <>
      <div
        className="recipe-tabs"
        role="tablist"
        aria-label="Recette"
        onKeyDown={move}
      >
        {labels.map((label, index) => (
          <button
            key={label}
            role="tab"
            id={`recipe-tab-${index}`}
            aria-controls={`recipe-panel-${index}`}
            aria-selected={active === index}
            tabIndex={active === index ? 0 : -1}
            onClick={() => setActive(index)}
          >
            {label}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id="recipe-panel-0"
        aria-labelledby="recipe-tab-0"
        hidden={active !== 0}
        tabIndex={0}
      >
        {children}
      </div>
      <div
        role="tabpanel"
        id="recipe-panel-1"
        aria-labelledby="recipe-tab-1"
        hidden={active !== 1}
        tabIndex={0}
      >
        <ol className="preparation">
          {preparationSteps(steps).map((step, index) => (
            <li key={index}>{step}</li>
          ))}
        </ol>
      </div>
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
