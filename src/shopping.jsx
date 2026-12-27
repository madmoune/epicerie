import React, { useEffect, useState, useRef } from "react";
import {
  Plus,
  Minus,
  Trash2,
  Check,
  CircleCheck,
  ListPlus,
  ShoppingBasket,
  Search,
  RefreshCw,
  ExternalLink,
  Share2,
  Link,
} from "lucide-react";
import {
  watchList,
  writeItem,
  deleteItem,
  watchSharedList,
  writeSharedItem,
  deleteSharedItem,
} from "./cloud";
import { normalize } from "./deals";
import { useFoods } from "./foods.jsx";
import { foodProducts, suggestFoods } from "./foods.js";
import { productLabel as label, checkItem, canCheck } from "./list-prices";

const key = "panierFrais.guestList";
function guestList() {
  try {
    return JSON.parse(localStorage.getItem(key) || "[]");
  } catch {
    return [];
  }
}
const matches = (item, p) =>
  item.foodId || p.foodId
    ? item.foodId === p.foodId
    : normalize(item.title) === normalize(label(p)) &&
      item.store === (p.store || "");
export function useShopping(uid, fail, shareId = null) {
  const [guest, setGuest] = useState(guestList);
  const [account, setAccount] = useState(null);
  const [shared, setShared] = useState(null);
  const items = shareId
    ? shared?.id === shareId
      ? shared.items
      : []
    : uid
      ? account?.uid === uid
        ? account.items
        : []
      : guest;
  const ready = shareId
    ? shared?.id === shareId
    : !uid || account?.uid === uid;
  const report = () =>
    fail(
      shareId
        ? "Impossible de sauvegarder la liste partagée. Vérifiez votre connexion."
        : "Impossible de sauvegarder la liste. Vérifiez votre connexion ou le stockage du navigateur.",
    );
  useEffect(() => {
    setAccount(null);
    setShared(null);
    if (shareId)
      return watchSharedList(
        shareId,
        setShared,
        () => fail("Cette liste partagée est introuvable ou n’est plus active."),
      );
    if (uid)
      return watchList(
        uid,
        (items) => setAccount({ uid, items }),
        () => fail("Impossible de charger la liste de ce compte."),
      );
  }, [uid, shareId]);
  function update(item, remove = false) {
    if (!ready) return false;
    fail("");
    if (shareId) {
      (remove
        ? deleteSharedItem(shareId, item.id)
        : writeSharedItem(shareId, item)
      ).catch(report);
    } else if (uid) {
      (remove ? deleteItem(uid, item.id) : writeItem(uid, item)).catch(report);
    } else {
      const next = items.filter((i) => i.id !== item.id);
      if (!remove) next.push(item);
      try {
        localStorage.setItem(key, JSON.stringify(next));
        setGuest(next);
      } catch {
        report();
        return false;
      }
    }
    return true;
  }
  async function clearAll() {
    if (!ready) return;
    if (shareId) {
      await Promise.all(items.map((item) => deleteSharedItem(shareId, item.id)));
      return;
    }
    if (uid) {
      await Promise.all(items.map((item) => deleteItem(uid, item.id)));
      return;
    }
    try {
      localStorage.removeItem(key);
      setGuest([]);
    } catch {
      report();
      throw Error("Impossible de vider la liste.");
    }
  }
  function add(p, quantity = 1) {
    const old = items.find((i) => matches(i, p));
    return update({
      id: old?.id || crypto.randomUUID(),
      title: label(p),
      ...(p.foodId && { foodId: p.foodId }),
      ...(p.productId ? { productId: String(p.productId) } : {}),
      ...(p.flyer && p.id ? { flyerId: String(p.id) } : {}),
      ...(p.query ? { searchTerm: p.query.slice(0, 100) } : {}),
      ...(p.note ? { note: p.note.slice(0, 600) } : {}),
      store: p.store || "",
      price: p.price ?? null,
      quantity: Math.min(
        999,
        quantity + (old && !old.checked ? old.quantity : 0),
      ),
      created: Date.now(),
      checked: false,
    });
  }
  const toImport =
    !shareId && uid && ready
      ? guest.filter(
          (g) =>
            !g.checked && !items.some((i) => i.id === g.id || matches(i, g)),
        )
      : [];
  return {
    toImport,
    items,
    ready,
    add,
    update,
    clearAll,
    has: (p) => items.some((i) => !i.checked && matches(i, p)),
    uid,
    shared: Boolean(shareId),
    shareId,
    title: shared?.title,
  };
}

export function AddButton({ shopping, product, open, compact = false }) {
  const added = shopping.has(product);
  return (
    <button
      className={compact ? "add-list list-action" : "add-list"}
      disabled={!shopping.ready}
      aria-label={added ? "Ouvrir ma liste" : "Ajouter le produit à ma liste"}
      title={added ? "Dans ma liste" : "Ajouter à la liste"}
      onClick={() => (added ? open() : shopping.add(product))}
    >
      {added ? (
        <>
          <CircleCheck />
          {!compact && "Dans ma liste"}
        </>
      ) : (
        <>
          <ListPlus />
          {!compact && "Ajouter à la liste"}
        </>
      )}
    </button>
  );
}
const money = (n) => n.toFixed(2).replace(".", ",") + " $";
const day = (s) =>
  new Date(s).toLocaleDateString("fr-CA", {
    day: "numeric",
    month: "short",
    timeZone: "America/Toronto",
  });
function PricePair({ offer }) {
  return (
    <span className="price-pair">
      {money(offer.price)}
      {offer.old > offer.price && (
        <del aria-label={"Prix normal " + money(offer.old)}>
          {money(offer.old)}
        </del>
      )}
    </span>
  );
}
function ListOffer({ result, postal }) {
  if (!result) return <small role="status">Vérification des rabais…</small>;
  const first = result.offers[0];
  if (!first)
    return (
      <small>
        {result.noProducts
          ? "Aucun produit associé à cet aliment"
          : result.short
            ? "Nom trop court pour la recherche"
            : result.partial
              ? "Recherche incomplète · Actualise les rabais"
              : "Aucun rabais trouvé"}
      </small>
    );
  return (
    <details className="list-offer">
      <summary>
        <b className={first.regular ? "regular" : "discount"}>
          Rabais trouvés
        </b>{" "}
        <span>
          · {result.offers.length} offre{result.offers.length > 1 ? "s" : ""}
        </span>
      </summary>
      {result.offers.map((p) => (
        <a
          key={p.store + "-" + (p.id || p.productId)}
          target="_blank"
          rel="noreferrer"
          href={
            p.flyer
              ? "https://flipp.com/fr-ca/flyer/" +
                p.flyer +
                "?postal_code=" +
                postal +
                "&item_id=" +
                p.id
              : "https://epiceries.ca/view?i=" + encodeURIComponent(p.productId)
          }
        >
          <span>
            {p.title}{" "}
            {p.unit || (p.size && !p.title.endsWith(p.size) ? p.size : "")}{" "}
            <ExternalLink />
          </span>
          <strong>
            {p.store} · <PricePair offer={p} />{" "}
            {p.regular
              ? "· Prix courant"
              : p.discount
                ? "· −" + p.discount + " %"
                : "· En rabais"}
          </strong>
          <small>
            {p.flyer
              ? "Flipp · Jusqu’au " + day(p.end)
              : "épiceries.ca · Relevé du " + day(p.updated)}
            {p.referenceDate &&
              " · Dernier prix hors rabais du " + day(p.referenceDate)}
          </small>
        </a>
      ))}
      {result.partial && <small>Certains prix sont indisponibles.</small>}
    </details>
  );
}

export function ShoppingList({
  shopping,
  find,
  postal,
  stores,
  clearList,
  onShare,
  shareUrl,
  onLeaveShare,
  loginButton,
}) {
  const { items, add, update, ready, uid, shared } = shopping;
  const [name, setName] = useState("");
  const { foods, ready: foodsReady, failed } = useFoods();
  const [foodId, selectFood] = useState("");
  const selected = foods.find((f) => f.id === foodId);
  const suggestions = selected ? [] : suggestFoods(foods, name);
  const products = React.useMemo(() => {
    const byId = new Map();
    for (const item of items) {
      if (item.foodId && !item.checked)
        byId.set(item.foodId, foodProducts(foods, item.foodId));
    }
    return byId;
  }, [items, foods]);
  const [qty, setQty] = useState("1");
  const [pendingChecks, setPendingChecks] = useState(() => new Set());
  const checkTimers = useRef(new Map());
  const remaining = items.filter(
    (i) => !i.checked || pendingChecks.has(i.id),
  ).length;
  const tracked = items.filter(canCheck);
  const [quotes, setQuotes] = useState({});
  const [revision, refresh] = useState(0);
  const lastRefresh = useRef(0);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [shareLink, setShareLink] = useState(shareUrl || "");
  const [shareError, setShareError] = useState("");
  useEffect(() => {
    if (shareUrl) setShareLink(shareUrl);
  }, [shareUrl]);
  useEffect(() => {
    const timers = checkTimers.current;
    return () => {
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
    };
  }, []);
  function toggleChecked(item, done) {
    const existingTimer = checkTimers.current.get(item.id);
    if (!done && pendingChecks.has(item.id)) {
      clearTimeout(existingTimer);
      checkTimers.current.delete(item.id);
      setPendingChecks((current) => {
        const next = new Set(current);
        next.delete(item.id);
        return next;
      });
      update({ ...item, checked: false });
      return;
    }
    update({ ...item, checked: !done });
    if (done) return;
    setPendingChecks((current) => new Set(current).add(item.id));
    const timer = setTimeout(() => {
      checkTimers.current.delete(item.id);
      setPendingChecks((current) => {
        const next = new Set(current);
        next.delete(item.id);
        return next;
      });
    }, 750);
    checkTimers.current.set(item.id, timer);
  }
  useEffect(() => {
    if (!tracked.length) return;
    const timer = setInterval(() => refresh((n) => n + 1), 900000);
    return () => clearInterval(timer);
  }, [tracked.length]);
  const keys = JSON.stringify(
    tracked
      .map((i) => [
        i.id,
        i.title,
        i.store,
        i.productId,
        i.searchTerm,
        i.flyerId,
        i.foodId,
        products.get(i.foodId),
      ])
      .sort(),
  );
  useEffect(() => {
    const controller = new AbortController();
    const force = lastRefresh.current !== revision;
    lastRefresh.current = revision;
    const jobs = JSON.parse(keys);
    setQuotes({});
    async function worker() {
      while (jobs.length && !controller.signal.aborted) {
        const [
          id,
          title,
          store,
          productId,
          searchTerm,
          flyerId,
          foodId,
          products,
        ] = jobs.shift();
        try {
          const quote = await checkItem(
            { title, store, productId, searchTerm, flyerId, foodId, products },
            postal,
            stores,
            controller.signal,
            force,
          );
          if (!controller.signal.aborted)
            setQuotes((prev) => ({ ...prev, [id]: quote }));
        } catch {
          if (!controller.signal.aborted)
            setQuotes((prev) => ({
              ...prev,
              [id]: { offers: [], partial: true },
            }));
        }
      }
    }
    worker();
    worker();
    worker();
    return () => controller.abort();
  }, [keys, postal, stores, revision]);
  async function copyShareLink() {
    setShareBusy(true);
    setShareError("");
    let link = "";
    try {
      link = shareUrl || (await onShare?.());
      if (!link) throw Error("Lien indisponible");
      setShareLink(link);
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(link);
      } else {
        const input = document.createElement("textarea");
        input.value = link;
        input.setAttribute("readonly", "");
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.append(input);
        try {
          input.select();
          if (!document.execCommand("copy")) throw Error("Copie impossible");
        } finally {
          input.remove();
        }
      }
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2500);
    } catch {
      setShareError(
        link
          ? "Le lien est prêt. Copie-le depuis le champ ci-dessous."
          : "Impossible de créer le lien. Vérifie ta connexion et réessaie.",
      );
    } finally {
      setShareBusy(false);
    }
  }
  return (
    <section className="shopping">
      <h1>Ma liste d’épicerie</h1>
      <p>
        {shared
          ? "Cette liste est synchronisée en temps réel avec les personnes qui ont le lien."
          : uid
          ? "Liste privée synchronisée avec ton compte Google."
          : "Liste enregistrée dans ce navigateur. Chaque compte Google a sa propre liste."}
      </p>
      <div className="shopping-share" role="region" aria-label="Partage de la liste">
        {shared ? (
          <>
            <div className="shopping-share-info">
              <Share2 />
              <span>
                <b>Liste partagée</b>
                <small>
                  Toute personne qui a ce lien peut ajouter, cocher et retirer
                  des articles.
                </small>
              </span>
            </div>
            <div className="shopping-share-actions">
              <button disabled={!ready || shareBusy} onClick={copyShareLink}>
                <Link />
                {shareBusy
                  ? "Préparation…"
                  : shareCopied
                    ? "Lien copié"
                    : "Copier le lien"}
              </button>
              <button type="button" onClick={onLeaveShare}>
                Quitter
              </button>
            </div>
            {shareLink && (
              <input
                className="shopping-share-link"
                aria-label="Lien de partage"
                readOnly
                value={shareLink}
                onFocus={(e) => e.currentTarget.select()}
              />
            )}
          </>
        ) : onShare ? (
          <button
            disabled={!ready || !items.length || shareBusy}
            onClick={copyShareLink}
            title={items.length ? undefined : "Ajoute au moins un article"}
          >
            <Share2 />
            {shareBusy ? "Création du lien…" : "Partager cette liste"}
          </button>
        ) : (
          <div className="shopping-share-login">
            <span>Connecte-toi pour créer un lien de partage.</span>
            {loginButton}
          </div>
        )}
        {shareError && <small role="alert">{shareError}</small>}
      </div>
      {shopping.toImport.length > 0 && (
        <button onClick={() => shopping.toImport.forEach((i) => update(i))}>
          <Plus />
          Copier les articles de ce navigateur ({shopping.toImport.length})
        </button>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (
            name.trim() &&
            add(
              { title: selected?.name || name.trim(), foodId: selected?.id },
              Number(qty),
            )
          ) {
            setName("");
            selectFood("");
            setQty("1");
            e.currentTarget.elements.article.focus();
          }
        }}
      >
        <label>
          Article
          <input
            name="article"
            value={name}
            autoComplete="off"
            onChange={(e) => {
              setName(e.target.value);
              selectFood("");
            }}
            required
            maxLength={250}
            placeholder="Ex. bananes, café moulu…"
          />
        </label>
        <label>
          Qté
          <input
            type="number"
            min="1"
            max="999"
            required
            value={qty}
            onChange={(e) => setQty(e.target.value)}
          />
        </label>
        <button className="primary" disabled={!ready || !name.trim()}>
          <Plus />
          Ajouter
        </button>
      </form>
      {(selected || suggestions.length > 0) && (
        <div
          className="shopping-foods"
          role="group"
          aria-label="Aliments suggérés"
        >
          {selected ? (
            <button
              type="button"
              onClick={() => selectFood("")}
              aria-label={"Retirer le lien avec " + selected.label}
            >
              <Check /> {selected.label} <span aria-hidden="true">×</span>
            </button>
          ) : (
            <>
              <small>Choisis un aliment pour voir ses rabais</small>
              {suggestions.map((food) => (
                <button
                  type="button"
                  key={food.id}
                  onClick={() => {
                    setName(food.name);
                    selectFood(food.id);
                  }}
                >
                  {food.label}
                </button>
              ))}
            </>
          )}
        </div>
      )}
      <div className="toolbar">
        <h2>
          À acheter <sup>{remaining}</sup>
        </h2>
        <div className="shopping-actions">
          <button onClick={find}>
            <Search />
            Chercher un produit
          </button>
          {items.length > 0 && (
            <button className="danger" disabled={!ready} onClick={clearList}>
              <Trash2 />
              Vider la liste
            </button>
          )}
        </div>
      </div>
      {tracked.length > 0 && (
        <div className="price-check">
          <small>
            Flipp · {postal} et épiceries.ca · Québec. Touche un prix pour
            vérifier l’offre.
          </small>
          <button onClick={() => refresh((n) => n + 1)}>
            <RefreshCw />
            Actualiser les rabais
          </button>
        </div>
      )}
      {!ready ? (
        <p>Chargement de la liste…</p>
      ) : !items.length ? (
        <div className="empty">
          <ShoppingBasket />
          <p>
            Écris un article ci-dessus ou ajoute un produit depuis les
            résultats.
          </p>
        </div>
      ) : null}
      {[false, true].map((done) => (
        <React.Fragment key={String(done)}>
          {done && items.length > remaining && (
            <h2>
              Achetés <sup>{items.length - remaining}</sup>
            </h2>
          )}
          {items
            .filter((i) =>
              done
                ? i.checked && !pendingChecks.has(i.id)
                : !i.checked || pendingChecks.has(i.id),
            )
            .sort((a, b) => b.created - a.created)
            .map((i) => (
              <div
                className={
                  "shopping-row" + (pendingChecks.has(i.id) ? " checking" : "")
                }
                key={i.id}
              >
                <div className="item-details">
                  <label>
                    <input
                      type="checkbox"
                      checked={i.checked}
                      onChange={() => toggleChecked(i, done)}
                    />
                    <span>
                      {(i.foodId &&
                        foods.find((f) => f.id === i.foodId)?.label) ||
                        i.title}
                      {i.note && <small>Recette · {i.note}</small>}
                      {i.price == null && i.store && <small>{i.store}</small>}
                      {i.price != null && (
                        <small>
                          {i.store} · {i.price.toFixed(2).replace(".", ",")} $ à
                          l’ajout
                        </small>
                      )}
                    </span>
                  </label>
                  {canCheck(i) &&
                    (i.foodId && (!foodsReady || failed) ? (
                      <small>
                        {failed
                          ? "Aliments indisponibles"
                          : "Chargement des aliments…"}
                      </small>
                    ) : (
                      <ListOffer result={quotes[i.id]} postal={postal} />
                    ))}
                </div>
                <div className="counter">
                  <button
                    aria-label={"Diminuer la quantité de " + i.title}
                    disabled={i.quantity <= 1}
                    onClick={() => update({ ...i, quantity: i.quantity - 1 })}
                  >
                    <Minus />
                  </button>
                  {i.quantity}
                  <button
                    aria-label={"Augmenter la quantité de " + i.title}
                    disabled={i.quantity >= 999}
                    onClick={() => update({ ...i, quantity: i.quantity + 1 })}
                  >
                    <Plus />
                  </button>
                </div>
                <button
                  aria-label={"Retirer " + i.title}
                  onClick={() => update(i, true)}
                >
                  <Trash2 />
                </button>
              </div>
            ))}
        </React.Fragment>
      ))}
    </section>
  );
}
